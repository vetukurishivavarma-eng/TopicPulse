import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/guard";
import { getDb } from "@/lib/db";
import { alerts, holdings, payments, userAlerts, users, userKeywords, watchlistItems } from "@/lib/db/schema";
import { handleRouteError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const db = getDb();
    const profile = db.select().from(users).where(eq(users.id, user.id)).limit(1).get();
    if (!profile) return new Response("Not found", { status: 404 });

    const watch = db.select().from(watchlistItems).where(eq(watchlistItems.userId, user.id)).all();
    const lots = db.select().from(holdings).where(eq(holdings.userId, user.id)).all();
    const keywords = db.select().from(userKeywords).where(eq(userKeywords.userId, user.id)).all();
    const pay = db.select().from(payments).where(eq(payments.userId, user.id)).all();
    const feed = db
      .select({ readAt: userAlerts.readAt, createdAt: userAlerts.createdAt, alert: alerts })
      .from(userAlerts)
      .innerJoin(alerts, eq(userAlerts.alertId, alerts.id))
      .where(eq(userAlerts.userId, user.id))
      .orderBy(desc(alerts.createdAt))
      .limit(500)
      .all();

    const payload = {
      exportedAt: new Date().toISOString(),
      account: {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        timezone: profile.timezone,
        plan: profile.plan,
        planStatus: profile.planStatus,
        planRenewsAt: profile.planRenewsAt,
        notifyPush: profile.notifyPush,
        notifyEmail: profile.notifyEmail,
        notifyInapp: profile.notifyInapp,
        minImpact: profile.minImpact,
        createdAt: profile.createdAt,
      },
      watchlist: watch.map((w) => ({ topicId: w.topicId, addedAt: w.createdAt })),
      holdings: lots.map((h) => ({ topicId: h.topicId, quantity: h.quantity, avgPrice: h.avgPrice })),
      keywords: keywords.map((k) => k.keyword),
      payments: pay.map((p) => ({
        provider: p.provider,
        plan: p.plan,
        amountPaise: p.amountPaise,
        status: p.status,
        createdAt: p.createdAt,
        periodEnd: p.periodEnd,
      })),
      alerts: feed.map((row) => ({
        title: row.alert.title,
        body: row.alert.body,
        action: row.alert.action,
        topicId: row.alert.topicId,
        direction: row.alert.direction,
        impactLevel: row.alert.impactLevel,
        createdAt: row.alert.createdAt,
        readAt: row.readAt,
      })),
    };

    return new Response(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="topicpulse-data-export.json"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
