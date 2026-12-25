import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Forgot password",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we'll send a secure link to reset it.">
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
