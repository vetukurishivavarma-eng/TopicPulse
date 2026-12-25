import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HoldingsClient } from "@/components/HoldingsClient";
import { getSessionUser } from "@/lib/auth/session";
import { catalog } from "@/lib/catalog";

export const metadata: Metadata = { title: "Holdings" };
export const dynamic = "force-dynamic";

export default async function HoldingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const stocks = catalog
    .filter((topic) => topic.kind === "stock")
    .map((topic) => ({ id: topic.id, name: topic.name, symbol: topic.symbol }));
  return <HoldingsClient plan={user.effectivePlan} stocks={stocks} />;
}
