import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getUsage } from "@/lib/account";
import { backfillAlertsForUser } from "@/lib/alerts/engine";
import { getLatestSignalForTopic, type HoldingView } from "@/lib/alerts/queries";
import { requireUser } from "@/lib/auth/guard";
import { PLANS, topicById } from "@/lib/catalog";
import { randomId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { holdings } from "@/lib/db/schema";
import { ApiError, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { getQuotesByTopic } from "@/lib/market/quotes";
import { holdingCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const rows = getDb().select().from(holdings).where(eq(holdings.userId, user.id)).all();
    const quotes = getQuotesByTopic();
    const since = Date.now() - 48 * 3600 * 1000;

    const items: HoldingView[] = rows.map((row) => {
      const topic = topicById.get(row.topicId);
      const quote = quotes[row.topicId];
      const currentPrice = quote?.price ?? row.avgPrice;
      const invested = row.quantity * row.avgPrice;
      const currentValue = row.quantity * currentPrice;
      return {
        id: row.id,
        topicId: row.topicId,
        quantity: row.quantity,
        avgPrice: row.avgPrice,
        createdAt: row.createdAt.getTime(),
        name: topic?.name ?? row.topicId,
        symbol: topic?.symbol ?? null,
        sector: topic?.sector ?? null,
        currentPrice,
        quoteChangePct: quote?.changePct ?? 0,
        quoteCurrency: quote?.currency ?? "INR",
        invested,
        currentValue,
        pnl: currentValue - invested,
        pnlPct: invested > 0 ? ((currentValue - invested) / invested) * 100 : 0,
        hasLiveQuote: Boolean(quote && quote.source !== "demo"),
        signal: getLatestSignalForTopic(user.id, row.topicId, since),
      };
    });

    const invested = items.reduce((sum, item) => sum + item.invested, 0);
    const currentValue = items.reduce((sum, item) => sum + item.currentValue, 0);
    return jsonOk({
      items,
      summary: {
        invested,
        currentValue,
        pnl: currentValue - invested,
        pnlPct: invested > 0 ? ((currentValue - invested) / invested) * 100 : 0,
        count: items.length,
      },
      usage: getUsage(user.id),
      limit: PLANS[user.effectivePlan].maxHoldings,
      currency: "INR",
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, holdingCreateSchema);
    const plan = PLANS[user.effectivePlan];
    if (plan.maxHoldings === 0) {
      throw new ApiError(403, "PLAN_LIMIT", "Holdings tracking is available on Pro and Elite plans.");
    }
    const topic = topicById.get(data.topicId);
    if (!topic || topic.kind !== "stock") {
      throw new ApiError(400, "UNKNOWN_TOPIC", "Only listed stocks from the catalog can be added to holdings.");
    }
    const db = getDb();
    const existing = db.select({ id: holdings.id }).from(holdings).where(eq(holdings.userId, user.id)).all();
    if (existing.length >= plan.maxHoldings) {
      throw new ApiError(403, "PLAN_LIMIT", `Your plan allows up to ${plan.maxHoldings} holdings. Upgrade for more.`);
    }
    const id = randomId();
    const now = new Date();
    db.insert(holdings)
      .values({
        id,
        userId: user.id,
        topicId: topic.id,
        quantity: data.quantity,
        avgPrice: data.avgPrice,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    backfillAlertsForUser(user.id);
    return jsonOk({ ok: true, id, usage: getUsage(user.id) }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
