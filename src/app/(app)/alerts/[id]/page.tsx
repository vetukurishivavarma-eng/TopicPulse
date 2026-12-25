import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AlertDetailClient } from "@/components/AlertDetailClient";
import { getAlertForUser } from "@/lib/alerts/queries";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Alert brief" };
export const dynamic = "force-dynamic";

export default async function AlertDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const alert = getAlertForUser(user.id, id);
  if (!alert) notFound();
  return <AlertDetailClient alert={alert} timezone={user.timezone || "Asia/Kolkata"} />;
}
