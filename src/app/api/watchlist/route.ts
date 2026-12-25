import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getUsage } from "@/lib/account";
import { backfillAlertsForUser } from "@/lib/alerts/engine";
import { requireUser } from "@/lib/auth/guard";
import { PLANS, topicById } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { watchlistItems } from "@/lib/db/schema";
import { ApiError, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { watchlistAddSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const rows = getDb()
      .select({ topicId: watchlistItems.topicId, createdAt: watchlistItems.createdAt })
      .from(watchlistItems)
      .where(eq(watchlistItems.userId, user.id))
      .all();
    return jsonOk({
      items: rows.map((row) => ({ topicId: row.topicId, addedAt: row.createdAt.getTime() })),
      topicIds: rows.map((row) => row.topicId),
      usage: getUsage(user.id),
      limit: PLANS[user.effectivePlan].maxTopics,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, watchlistAddSchema);
    if (!topicById.has(data.topicId)) throw new ApiError(400, "UNKNOWN_TOPIC", "That topic is not in the catalog.");
    const plan = PLANS[user.effectivePlan];
    const db = getDb();
    const current = db
      .select({ topicId: watchlistItems.topicId })
      .from(watchlistItems)
      .where(eq(watchlistItems.userId, user.id))
      .all();
    if (!current.some((row) => row.topicId === data.topicId) && current.length >= plan.maxTopics) {
      throw new ApiError(
        403,
        "PLAN_LIMIT",
        user.effectivePlan === "free"
          ? "Starter includes 3 topics. Upgrade to Pro to follow up to 30 topics in real time."
          : `Your plan allows up to ${plan.maxTopics} topics. Remove one or upgrade to Elite.`,
      );
    }
    db.insert(watchlistItems).values({ userId: user.id, topicId: data.topicId, createdAt: new Date() }).onConflictDoNothing().run();
    backfillAlertsForUser(user.id);
    return jsonOk({ ok: true, topicId: data.topicId, usage: getUsage(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}
