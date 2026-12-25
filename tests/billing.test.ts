import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const DAY = 24 * 3600 * 1000;
const WEBHOOK_SECRET = "whsec_test_secret";

type Billing = typeof import("@/lib/billing");
type DbModule = typeof import("@/lib/db");
type Crypto = typeof import("@/lib/crypto");
type Session = typeof import("@/lib/auth/session");
type Plans = typeof import("@/lib/plans");
type Password = typeof import("@/lib/auth/password");

let billing: Billing;
let db: DbModule;
let crypto: Crypto;
let session: Session;
let plans: Plans;
let password: Password;

interface AccountRow {
  plan: string;
  plan_status: string;
  plan_renews_at: number | null;
}

function account(userId: string): AccountRow {
  return db
    .getSqlite()
    .prepare("SELECT plan, plan_status, plan_renews_at FROM users WHERE id = ?")
    .get(userId) as AccountRow;
}

function paymentStatus(orderId: string): { status: string; period_end: number | null } {
  return db
    .getSqlite()
    .prepare("SELECT status, period_end FROM payments WHERE provider_order_id = ?")
    .get(orderId) as { status: string; period_end: number | null };
}

async function publicUser(userId: string) {
  const row = db.getSqlite().prepare("SELECT * FROM users WHERE id = ?").get(userId) as Record<string, unknown>;
  return session.mapUser({
    id: row.id as string,
    email: row.email as string,
    passwordHash: row.password_hash as string,
    name: row.name as string,
    timezone: row.timezone as string,
    plan: row.plan as "free",
    planStatus: row.plan_status as string,
    planRenewsAt: row.plan_renews_at ? new Date(row.plan_renews_at as number) : null,
    trialEndsAt: row.trial_ends_at ? new Date(row.trial_ends_at as number) : null,
    notifyPush: Boolean(row.notify_push),
    notifyEmail: Boolean(row.notify_email),
    notifyInapp: Boolean(row.notify_inapp),
    minImpact: "medium",
    onboarded: Boolean(row.onboarded),
    createdAt: new Date(row.created_at as number),
    updatedAt: new Date(row.updated_at as number),
  });
}

describe("billing lifecycle (in-memory database, demo provider)", () => {
  const userId = "u-billing-1";

  beforeAll(async () => {
    process.env.DB_PATH = ":memory:";
    process.env.DEMO_MODE = "false";
    process.env.PAYMENTS_MODE = "demo";
    process.env.ALLOW_DEMO_PAYMENTS = "true";
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    vi.resetModules();
    db = await import("@/lib/db");
    billing = await import("@/lib/billing");
    crypto = await import("@/lib/crypto");
    session = await import("@/lib/auth/session");
    plans = await import("@/lib/plans");
    password = await import("@/lib/auth/password");

    const now = Date.now();
    db.getSqlite()
      .prepare("INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(userId, "billing@example.test", password.hashPassword("OldPass123"), "Billing User", now, now);
  });

  afterAll(() => {
    db.closeDb();
  });

  it("creates a demo checkout for Pro and activates it", async () => {
    const user = await publicUser(userId);
    const checkout = await billing.createCheckout(user, "pro");
    expect(checkout.mode).toBe("demo");
    expect(checkout.orderId.startsWith("demo_")).toBe(true);
    expect(checkout.amountPaise).toBe(29900);
    expect(paymentStatus(checkout.orderId).status).toBe("created");

    const before = Date.now();
    const activated = await billing.verifyAndActivate(userId, { plan: "pro", orderId: checkout.orderId });
    expect(activated.effectivePlan).toBe("pro");
    expect(activated.planStatus).toBe("active");
    const renews = account(userId).plan_renews_at as number;
    expect(renews).toBeGreaterThanOrEqual(before + 30 * DAY);
    expect(renews).toBeLessThanOrEqual(Date.now() + 30 * DAY);
    expect(paymentStatus(checkout.orderId).status).toBe("paid");
    expect(paymentStatus(checkout.orderId).period_end).toBe(renews);

    const again = await billing.verifyAndActivate(userId, { plan: "pro", orderId: checkout.orderId });
    expect(account(userId).plan_renews_at).toBe(renews);
    expect(again.effectivePlan).toBe("pro");
  });

  it("extends from the current period end when renewing the same plan", async () => {
    const firstRenewal = account(userId).plan_renews_at as number;
    const user = await publicUser(userId);
    const checkout = await billing.createCheckout(user, "pro");
    await billing.verifyAndActivate(userId, { plan: "pro", orderId: checkout.orderId });
    expect(account(userId).plan_renews_at).toBe(firstRenewal + 30 * DAY);
    expect(account(userId).plan_status).toBe("active");
  });

  it("keeps paid access after cancelling until the period ends, and allows renewing a canceled plan", async () => {
    const canceled = billing.cancelSubscription(userId);
    expect(canceled.planStatus).toBe("canceled");
    expect(canceled.effectivePlan).toBe("pro");

    const beforeCancelRenewal = account(userId).plan_renews_at as number;
    const user = await publicUser(userId);
    const checkout = await billing.createCheckout(user, "pro");
    await billing.verifyAndActivate(userId, { plan: "pro", orderId: checkout.orderId });
    expect(account(userId).plan_status).toBe("active");
    expect(account(userId).plan_renews_at).toBe(beforeCancelRenewal + 30 * DAY);
  });

  it("switches plans immediately with a fresh 30-day period and price", async () => {
    const user = await publicUser(userId);
    const checkout = await billing.createCheckout(user, "elite");
    expect(checkout.amountPaise).toBe(79900);
    const before = Date.now();
    const activated = await billing.verifyAndActivate(userId, { plan: "elite", orderId: checkout.orderId });
    expect(activated.effectivePlan).toBe("elite");
    const renews = account(userId).plan_renews_at as number;
    expect(renews).toBeGreaterThanOrEqual(before + 30 * DAY);
    expect(renews).toBeLessThanOrEqual(Date.now() + 30 * DAY);
  });

  it("falls back to free after the paid period ends and then refuses cancellation", () => {
    db.getSqlite().prepare("UPDATE users SET plan_renews_at = ? WHERE id = ?").run(Date.now() - 1000, userId);
    const row = account(userId);
    expect(
      plans.effectivePlan({ plan: row.plan as "elite", planStatus: row.plan_status, planRenewsAt: row.plan_renews_at }),
    ).toBe("free");
    expect(() => billing.cancelSubscription(userId)).toThrowError(/active paid plan/i);
  });

  it("rejects mismatched plan, unknown orders and payments for another user", async () => {
    const user = await publicUser(userId);
    const checkout = await billing.createCheckout(user, "pro");
    await expect(billing.verifyAndActivate(userId, { plan: "elite", orderId: checkout.orderId })).rejects.toMatchObject({
      status: 400,
      code: "PLAN_MISMATCH",
    });
    await expect(billing.verifyAndActivate("someone-else", { plan: "pro", orderId: checkout.orderId })).rejects.toMatchObject({
      status: 404,
      code: "ORDER_NOT_FOUND",
    });
    await expect(billing.verifyAndActivate(userId, { plan: "pro", orderId: "demo_missing" })).rejects.toMatchObject({
      status: 404,
      code: "ORDER_NOT_FOUND",
    });
  });

  it("verifies, activates and deduplicates Razorpay payment.captured webhooks", async () => {
    const orderId = "order_test_capture_1";
    const now = Date.now();
    db.getSqlite()
      .prepare("DELETE FROM billing_events")
      .run();
    db.getSqlite()
      .prepare(
        "INSERT INTO payments (id, user_id, provider, provider_order_id, plan, amount_paise, currency, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run("pay_test_capture_1", userId, "razorpay", orderId, "pro", 29900, "INR", "created", now);

    const body = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_rzp_1", order_id: orderId, amount: 29900, status: "captured" } } },
    });
    const signature = crypto.hmacSha256Hex(WEBHOOK_SECRET, body);

    await expect(billing.handleRazorpayWebhook(body, "bad-signature")).rejects.toMatchObject({
      status: 400,
      code: "INVALID_SIGNATURE",
    });
    expect(paymentStatus(orderId).status).toBe("created");

    const handled = await billing.handleRazorpayWebhook(body, signature);
    expect(handled).toEqual({ received: true, handled: "activated" });
    expect(paymentStatus(orderId).status).toBe("paid");
    expect(account(userId).plan).toBe("pro");
    expect(account(userId).plan_status).toBe("active");

    const duplicate = await billing.handleRazorpayWebhook(body, signature);
    expect(duplicate).toEqual({ received: true, duplicate: true, handled: "duplicate" });
  });

  it("gives a trial account Pro access without a paid plan, refuses to cancel it and clears the trial on payment", async () => {
    const id = "u-trial-1";
    const now = Date.now();
    const trialEndsAt = now + 7 * DAY;
    db.getSqlite()
      .prepare(
        "INSERT INTO users (id, email, password_hash, name, plan, plan_status, trial_ends_at, created_at, updated_at) VALUES (?, ?, ?, ?, 'free', 'active', ?, ?, ?)",
      )
      .run(id, "trial@example.test", "x", "Trial User", trialEndsAt, now, now);

    const trialUser = await publicUser(id);
    expect(trialUser.trialing).toBe(true);
    expect(trialUser.effectivePlan).toBe("pro");
    expect(trialUser.trialEndsAt).toBe(trialEndsAt);

    expect(() => billing.cancelSubscription(id)).toThrowError(/active paid plan/i);
    expect(account(id).plan_status).toBe("active");

    const checkout = await billing.createCheckout(trialUser, "pro");
    const activated = await billing.verifyAndActivate(id, { plan: "pro", orderId: checkout.orderId });
    expect(activated.trialing).toBe(false);
    expect(activated.trialEndsAt).toBeNull();
    expect(activated.effectivePlan).toBe("pro");
    expect(account(id).plan).toBe("pro");
    expect(account(id).plan_status).toBe("active");
    expect(account(id).plan_renews_at as number).toBeGreaterThanOrEqual(now + 30 * DAY);
    expect(db.getSqlite().prepare("SELECT trial_ends_at FROM users WHERE id = ?").get(id)).toEqual({ trial_ends_at: null });
  });

  it("ignores webhooks with the wrong amount and marks failed payments", async () => {
    const orderId = "order_test_capture_2";
    const now = Date.now();
    db.getSqlite()
      .prepare(
        "INSERT INTO payments (id, user_id, provider, provider_order_id, plan, amount_paise, currency, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run("pay_test_capture_2", userId, "razorpay", orderId, "elite", 79900, "INR", "created", now);

    const wrongAmountBody = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_rzp_2", order_id: orderId, amount: 100, status: "captured" } } },
    });
    const wrongAmount = await billing.handleRazorpayWebhook(
      wrongAmountBody,
      crypto.hmacSha256Hex(WEBHOOK_SECRET, wrongAmountBody),
    );
    expect(wrongAmount).toEqual({ received: true, handled: "ignored" });
    expect(paymentStatus(orderId).status).toBe("created");

    const failedBody = JSON.stringify({
      event: "payment.failed",
      payload: { payment: { entity: { id: "pay_rzp_2", order_id: orderId, amount: 79900, status: "failed" } } },
    });
    const failed = await billing.handleRazorpayWebhook(failedBody, crypto.hmacSha256Hex(WEBHOOK_SECRET, failedBody));
    expect(failed).toEqual({ received: true, handled: "failed_marked" });
    expect(paymentStatus(orderId).status).toBe("failed");
  });
});
