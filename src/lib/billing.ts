import { eq } from "drizzle-orm";
import { PLANS } from "./catalog";
import { env, razorpayReady } from "./env";
import { getDb, getSqlite } from "./db";
import { payments, users } from "./db/schema";
import { hmacSha256Hex, randomId, safeEqual, sha256Hex } from "./crypto";
import { ApiError } from "./errors";
import { mapUser, type UserRow } from "./auth/session";
import { audit } from "./audit";
import { sendReceiptEmail } from "./notify/lifecycle";
import { effectivePlan } from "./plans";
import type { PlanId, PublicUser } from "./types";

const BILLING_PERIOD_MS = 30 * 24 * 3600 * 1000;
type PaymentRow = typeof payments.$inferSelect;

export interface CheckoutResponse {
  mode: "demo" | "razorpay";
  orderId: string;
  plan: "pro" | "elite";
  amountPaise: number;
  currency: string;
  displayName: string;
  description: string;
  keyId?: string;
  prefill?: { name: string; email: string };
}

async function razorpayRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString("base64");
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Razorpay ${path} failed with ${response.status}: ${body.slice(0, 200)}`);
  }
  return (await response.json()) as T;
}

export async function createCheckout(user: PublicUser, plan: "pro" | "elite"): Promise<CheckoutResponse> {
  const features = PLANS[plan];
  const amountPaise = features.priceInr * 100;
  const provider: "demo" | "razorpay" = razorpayReady() ? "razorpay" : "demo";
  if (provider === "demo" && !env.allowDemoPayments) {
    throw new ApiError(503, "PAYMENTS_UNAVAILABLE", "Payments are not configured yet. Please try again later.");
  }

  let orderId: string;
  if (provider === "razorpay") {
    try {
      const order = await razorpayRequest<{ id: string }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: `tp_${Date.now().toString(36)}_${randomId().slice(0, 8)}`,
          notes: { userId: user.id, plan },
        }),
      });
      orderId = order.id;
    } catch (error) {
      console.error("[billing] order creation failed:", (error as Error).message);
      throw new ApiError(502, "PAYMENT_GATEWAY", "Could not reach the payment gateway. Please try again.");
    }
  } else {
    orderId = `demo_${randomId().replace(/-/g, "")}`;
  }

  getDb()
    .insert(payments)
    .values({
      id: randomId(),
      userId: user.id,
      provider,
      providerOrderId: orderId,
      plan,
      amountPaise,
      currency: "INR",
      status: "created",
      createdAt: new Date(),
    })
    .run();

  return {
    mode: provider,
    orderId,
    plan,
    amountPaise,
    currency: "INR",
    displayName: "TopicPulse",
    description: `TopicPulse ${features.name} — monthly subscription`,
    ...(provider === "razorpay"
      ? { keyId: env.razorpayKeyId, prefill: { name: user.name, email: user.email } }
      : {}),
  };
}

function finalizePayment(paymentId: string, userId: string, providerPaymentId: string): PublicUser {
  const db = getDb();
  const sqlite = getSqlite();
  let updatedRow: UserRow | null = null;

  sqlite.transaction(() => {
    const payment = sqlite
      .prepare("SELECT id, plan, status FROM payments WHERE id = ?")
      .get(paymentId) as { id: string; plan: string; status: string } | undefined;
    const userRow = db.select().from(users).where(eq(users.id, userId)).limit(1).get();
    if (!userRow) return;
    updatedRow = userRow;
    if (!payment || payment.status === "paid") return;

    const now = Date.now();
    const currentRenews = userRow.planRenewsAt ? userRow.planRenewsAt.getTime() : 0;
    const samePlanRenewal =
      userRow.plan === payment.plan &&
      (userRow.planStatus === "active" || userRow.planStatus === "canceled") &&
      currentRenews > now;
    const periodEnd = new Date((samePlanRenewal ? currentRenews : now) + BILLING_PERIOD_MS);

    db.update(users)
      .set({
        plan: payment.plan as PlanId,
        planStatus: "active",
        planRenewsAt: periodEnd,
        trialEndsAt: null,
        updatedAt: new Date(now),
      })
      .where(eq(users.id, userId))
      .run();
    db.update(payments)
      .set({ status: "paid", providerPaymentId, periodEnd })
      .where(eq(payments.id, paymentId))
      .run();
    updatedRow = db.select().from(users).where(eq(users.id, userId)).limit(1).get() ?? userRow;
  })();

  if (!updatedRow) throw new ApiError(404, "USER_NOT_FOUND", "Account not found.");
  return mapUser(updatedRow);
}

export async function verifyAndActivate(
  userId: string,
  input: { plan: "pro" | "elite"; orderId: string; paymentId?: string; signature?: string },
): Promise<PublicUser> {
  const db = getDb();
  const payment: PaymentRow | undefined = db
    .select()
    .from(payments)
    .where(eq(payments.providerOrderId, input.orderId))
    .limit(1)
    .get();
  if (!payment || payment.userId !== userId) {
    throw new ApiError(404, "ORDER_NOT_FOUND", "Payment session not found. Please start checkout again.");
  }
  if (payment.plan !== input.plan) {
    throw new ApiError(400, "PLAN_MISMATCH", "This payment session was created for a different plan.");
  }
  if (payment.status === "paid") {
    const row = db.select().from(users).where(eq(users.id, userId)).limit(1).get();
    if (!row) throw new ApiError(404, "USER_NOT_FOUND", "Account not found.");
    return mapUser(row);
  }

  let providerPaymentId = input.paymentId ?? null;
  if (payment.provider === "razorpay") {
    if (!razorpayReady()) throw new ApiError(503, "PAYMENTS_UNAVAILABLE", "Payments are not configured.");
    if (!input.paymentId || !input.signature) {
      throw new ApiError(400, "VALIDATION", "Missing payment confirmation.");
    }
    const expected = hmacSha256Hex(env.razorpayKeySecret, `${input.orderId}|${input.paymentId}`);
    if (!safeEqual(expected, input.signature)) {
      audit({ userId, action: "billing.invalid_signature", meta: { orderId: input.orderId } });
      throw new ApiError(400, "INVALID_SIGNATURE", "Payment verification failed.");
    }
    try {
      const entity = await razorpayRequest<{ id: string; order_id: string; amount: number; status: string }>(
        `/payments/${encodeURIComponent(input.paymentId)}`,
      );
      if (
        entity.order_id !== input.orderId ||
        entity.amount !== payment.amountPaise ||
        !["captured", "authorized"].includes(entity.status)
      ) {
        throw new ApiError(400, "PAYMENT_MISMATCH", "Payment details do not match this order.");
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      console.error("[billing] payment verification lookup failed:", (error as Error).message);
      throw new ApiError(
        502,
        "PAYMENT_GATEWAY",
        "Could not verify the payment with the gateway. If money was deducted, it will be reconciled automatically.",
      );
    }
    providerPaymentId = input.paymentId;
  } else {
    providerPaymentId = providerPaymentId ?? `demo_${randomId().slice(0, 12)}`;
  }

  const updated = finalizePayment(payment.id, userId, providerPaymentId);
  audit({
    userId,
    action: "billing.activated",
    meta: { plan: payment.plan, provider: payment.provider, paymentId: providerPaymentId },
  });
  await sendReceiptEmail({
    userId,
    plan: payment.plan as "pro" | "elite",
    amountPaise: payment.amountPaise,
    periodEnd: updated.planRenewsAt ?? Date.now(),
    orderId: payment.providerOrderId,
    paymentId: providerPaymentId ?? "",
  });
  return updated;
}

export function cancelSubscription(userId: string): PublicUser {
  const db = getDb();
  const row = db.select().from(users).where(eq(users.id, userId)).limit(1).get();
  if (!row) throw new ApiError(404, "USER_NOT_FOUND", "Account not found.");
  const effective = effectivePlan({
    plan: row.plan,
    planStatus: row.planStatus,
    planRenewsAt: row.planRenewsAt ? row.planRenewsAt.getTime() : null,
    trialEndsAt: row.trialEndsAt ? row.trialEndsAt.getTime() : null,
  });
  if (effective === "free" || row.plan === "free") {
    throw new ApiError(400, "NO_ACTIVE_PLAN", "You do not have an active paid plan to cancel.");
  }
  db.update(users)
    .set({ planStatus: "canceled", updatedAt: new Date() })
    .where(eq(users.id, userId))
    .run();
  audit({ userId, action: "billing.canceled", meta: { plan: row.plan } });
  const updated = db.select().from(users).where(eq(users.id, userId)).limit(1).get();
  return mapUser(updated ?? row);
}

export interface WebhookResult {
  received: boolean;
  duplicate?: boolean;
  handled: string;
}

interface RazorpayPaymentEntity {
  id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  status?: string;
  notes?: Record<string, string>;
}

export async function handleRazorpayWebhook(rawBody: string, signature: string | null): Promise<WebhookResult> {
  if (!env.razorpayWebhookSecret) {
    throw new ApiError(503, "WEBHOOK_UNAVAILABLE", "Webhook secret is not configured.");
  }
  if (!signature) throw new ApiError(400, "INVALID_SIGNATURE", "Missing webhook signature.");
  const expected = hmacSha256Hex(env.razorpayWebhookSecret, rawBody);
  if (!safeEqual(expected, signature)) {
    throw new ApiError(400, "INVALID_SIGNATURE", "Invalid webhook signature.");
  }

  let payload: { event?: string; payload?: { payment?: { entity?: RazorpayPaymentEntity } } };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Invalid webhook payload.");
  }
  const event = payload.event ?? "unknown";
  const eventId = sha256Hex(rawBody);
  const sqlite = getSqlite();
  const inserted = sqlite
    .prepare("INSERT OR IGNORE INTO billing_events (id, type, processed_at) VALUES (?, ?, ?)")
    .run(eventId, event, Date.now()).changes;
  if (inserted === 0) return { received: true, duplicate: true, handled: "duplicate" };

  if (event === "payment.captured") {
    const entity = payload.payload?.payment?.entity;
    if (entity?.order_id) {
      const payment = getDb()
        .select()
        .from(payments)
        .where(eq(payments.providerOrderId, entity.order_id))
        .limit(1)
        .get();
      if (payment && payment.provider === "razorpay" && payment.status !== "paid" && payment.userId) {
        const amountOk = typeof entity.amount === "number" ? entity.amount === payment.amountPaise : false;
        if (amountOk) {
          try {
            const receiptPaymentId = entity.id ?? `webhook_${eventId.slice(0, 12)}`;
            const activated = finalizePayment(payment.id, payment.userId, receiptPaymentId);
            audit({
              userId: payment.userId,
              action: "billing.activated",
              meta: { plan: payment.plan, via: "webhook", paymentId: entity.id },
            });
            await sendReceiptEmail({
              userId: payment.userId,
              plan: payment.plan as "pro" | "elite",
              amountPaise: payment.amountPaise,
              periodEnd: activated.planRenewsAt ?? Date.now(),
              orderId: payment.providerOrderId,
              paymentId: receiptPaymentId,
            });
            return { received: true, handled: "activated" };
          } catch (error) {
            console.error("[billing] webhook activation failed:", error);
          }
        } else {
          audit({
            userId: payment.userId,
            action: "billing.webhook_amount_mismatch",
            meta: { orderId: entity.order_id, expected: payment.amountPaise, got: entity.amount },
          });
        }
      }
    }
    return { received: true, handled: "ignored" };
  }

  if (event === "payment.failed") {
    const entity = payload.payload?.payment?.entity;
    if (entity?.order_id) {
      sqlite
        .prepare("UPDATE payments SET status = 'failed' WHERE provider_order_id = ? AND status = 'created'")
        .run(entity.order_id);
    }
    return { received: true, handled: "failed_marked" };
  }

  return { received: true, handled: "ignored" };
}
