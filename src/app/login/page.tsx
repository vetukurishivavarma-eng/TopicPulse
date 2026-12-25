import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { LoginForm } from "@/components/LoginForm";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [user, params] = await Promise.all([getSessionUser(), searchParams]);
  if (user) redirect("/dashboard");
  const next = typeof params.next === "string" ? params.next : undefined;
  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to see what moved while you were away.">
      <LoginForm next={next} />
    </AuthLayout>
  );
}
