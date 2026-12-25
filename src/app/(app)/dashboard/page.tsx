import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { getSessionUser } from "@/lib/auth/session";
import { topicById } from "@/lib/catalog";
import { getSqlite } from "@/lib/db";
import { getQuotesByTopic } from "@/lib/market/quotes";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const rows = getSqlite()
    .prepare("SELECT topic_id FROM watchlist_items WHERE user_id = ? ORDER BY created_at ASC")
    .all(user.id) as Array<{ topic_id: string }>;
  const quotes = getQuotesByTopic();
  const watchTopics = rows
    .map((row) => topicById.get(row.topic_id))
    .filter((topic): topic is NonNullable<typeof topic> => Boolean(topic))
    .map((topic) => ({ id: topic.id, name: topic.name, quote: quotes[topic.id] ?? null }));

  return <DashboardClient user={user} watchTopics={watchTopics} />;
}
