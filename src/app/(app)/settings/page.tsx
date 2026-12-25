import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsClient } from "@/components/SettingsClient";
import { getUsage } from "@/lib/account";
import { getSessionUser } from "@/lib/auth/session";
import { PLANS } from "@/lib/catalog";
import { getSqlite } from "@/lib/db";
import type { PlanId } from "@/lib/types";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; checkout?: string; welcome?: string }>;
}) {
  const [user, params] = await Promise.all([getSessionUser(), searchParams]);
  if (!user) redirect("/login?next=/settings");

  const keywords = getSqlite()
    .prepare("SELECT id, keyword, created_at FROM user_keywords WHERE user_id = ? ORDER BY created_at ASC")
    .all(user.id) as Array<{ id: string; keyword: string; created_at: number }>;

  const requested = params.plan === "pro" || params.plan === "elite" ? (params.plan as PlanId) : null;
  const initialCheckoutPlan = requested && params.checkout === "1" ? requested : null;

  return (
    <SettingsClient
      initialUser={user}
      initialUsage={getUsage(user.id)}
      initialKeywords={keywords.map((row) => ({ id: row.id, keyword: row.keyword, createdAt: row.created_at }))}
      keywordLimit={PLANS[user.effectivePlan].maxKeywords}
      initialCheckoutPlan={initialCheckoutPlan}
      welcome={params.welcome === "1"}
    />
  );
}
