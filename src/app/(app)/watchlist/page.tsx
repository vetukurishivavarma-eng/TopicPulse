import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WatchlistClient } from "@/components/WatchlistClient";
import { getUsage } from "@/lib/account";
import { getSessionUser } from "@/lib/auth/session";
import { catalog, PLANS } from "@/lib/catalog";
import { getSqlite } from "@/lib/db";
import { getQuotesByTopic } from "@/lib/market/quotes";
import type { TopicDto } from "@/lib/types";

export const metadata: Metadata = { title: "Watchlist" };
export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const watched = new Set(
    (getSqlite().prepare("SELECT topic_id FROM watchlist_items WHERE user_id = ?").all(user.id) as Array<{ topic_id: string }>).map(
      (row) => row.topic_id,
    ),
  );
  const quotes = getQuotesByTopic();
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

  return (
    <WatchlistClient
      initialTopics={topics}
      initialUsage={getUsage(user.id)}
      limit={PLANS[user.effectivePlan].maxTopics}
      plan={user.effectivePlan}
    />
  );
}
