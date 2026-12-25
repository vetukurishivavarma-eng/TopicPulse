import { getUsage } from "@/lib/account";
import { requireUser } from "@/lib/auth/guard";
import { catalog } from "@/lib/catalog";
import { getSqlite } from "@/lib/db";
import { handleRouteError, jsonOk } from "@/lib/http";
import { getQuotesByTopic } from "@/lib/market/quotes";
import type { TopicDto } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const quotes = getQuotesByTopic();
    const watched = new Set(
      (getSqlite().prepare("SELECT topic_id FROM watchlist_items WHERE user_id = ?").all(user.id) as Array<{ topic_id: string }>).map(
        (row) => row.topic_id,
      ),
    );
    const topics: TopicDto[] = catalog.map((topic) => ({
      id: topic.id,
      name: topic.name,
      kind: topic.kind,
      symbol: topic.symbol,
      unit: topic.unit,
      sector: topic.sector,
      description: topic.description,
      watched: watched.has(topic.id),
      quote: quotes[topic.id] ?? null,
    }));
    return jsonOk({ topics, usage: getUsage(user.id), user });
  } catch (error) {
    return handleRouteError(error);
  }
}
