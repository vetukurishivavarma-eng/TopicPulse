import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { SignupForm } from "@/components/SignupForm";
import { getSessionUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import type { PlanId } from "@/lib/types";

export const metadata: Metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const [user, params] = await Promise.all([getSessionUser(), searchParams]);
  if (user) redirect(user.onboarded ? "/dashboard" : "/onboarding");
  const plan = params.plan === "pro" || params.plan === "elite" ? (params.plan as PlanId) : undefined;
  return (
    <AuthLayout
      title="Create your TopicPulse account"
      subtitle={
        env.trialDays > 0
          ? `Start with a ${env.trialDays}-day Pro trial — real-time alerts, push, email, holdings and keywords. No card needed.`
          : "Free forever for 3 topics. No card needed to start."
      }
    >
      <SignupForm plan={plan} />
    </AuthLayout>
  );
}
