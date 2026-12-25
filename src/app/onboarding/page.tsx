import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingClient } from "@/components/OnboardingClient";
import { getSessionUser } from "@/lib/auth/session";
import { catalog } from "@/lib/catalog";
import { getSqlite } from "@/lib/db";
import { getQuotesByTopic } from "@/lib/market/quotes";
import type { PlanId, TopicDto } from "@/lib/types";

export const metadata: Metadata = { title: "Set up your pulse" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const [user, params] = await Promise.all([getSessionUser(), searchParams]);
  if (!user) redirect("/login?next=/onboarding");
  if (user.onboarded && !params.plan) redirect("/dashboard");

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

  const targetPlan: PlanId = params.plan === "pro" || params.plan === "elite" ? params.plan : user.effectivePlan;
  return <OnboardingClient user={user} topics={topics} targetPlan={targetPlan} />;
}
