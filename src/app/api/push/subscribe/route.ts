import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { randomId } from "@/lib/crypto";
import { getSqlite } from "@/lib/db";
import { ApiError, enforceRateLimit, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { getSubscriptionCount } from "@/lib/notify/push";
import { pushSubscribeSchema, pushUnsubscribeSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SUBSCRIPTIONS_PER_USER = 5;

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    if (user.effectivePlan === "free") {
      throw new ApiError(403, "PLAN_LIMIT", "Browser push alerts are available on Pro and Elite plans.");
    }
    await enforceRateLimit(req, "push-subscribe", 30, 600);
    const data = await parseJson(req, pushSubscribeSchema);
    const sqlite = getSqlite();
    const existing = sqlite
      .prepare("SELECT id, user_id FROM push_subscriptions WHERE endpoint = ?")
      .get(data.endpoint) as { id: string; user_id: string } | undefined;
    if (existing && existing.user_id !== user.id && getSubscriptionCount(user.id) >= MAX_SUBSCRIPTIONS_PER_USER) {
      throw new ApiError(400, "TOO_MANY_SUBSCRIPTIONS", "Too many push subscriptions on this account.");
    }
    if (!existing && getSubscriptionCount(user.id) >= MAX_SUBSCRIPTIONS_PER_USER) {
      throw new ApiError(400, "TOO_MANY_SUBSCRIPTIONS", "Too many push subscriptions on this account.");
    }
    sqlite
      .prepare(
        `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(endpoint) DO UPDATE SET
           user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent`,
      )
      .run(
        randomId(),
        user.id,
        data.endpoint,
        data.keys.p256dh,
        data.keys.auth,
        (req.headers.get("user-agent") ?? "").slice(0, 255) || null,
        Date.now(),
      );
    return jsonOk({ ok: true, subscriptions: getSubscriptionCount(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, pushUnsubscribeSchema);
    getSqlite().prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?").run(data.endpoint, user.id);
    return jsonOk({ ok: true, subscriptions: getSubscriptionCount(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}
