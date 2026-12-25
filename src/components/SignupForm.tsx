"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { api, errorMessage } from "@/lib/client";
import { PLANS } from "@/lib/catalog";
import type { PlanId, PublicUser } from "@/lib/types";

const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (value: string) => value.length >= 8 },
  { label: "One letter and one number", test: (value: string) => /[A-Za-z]/.test(value) && /\d/.test(value) },
];

export function SignupForm({ plan }: { plan?: PlanId }) {
  const router = useRouter();
  const targetPlan: PlanId = plan === "pro" || plan === "elite" ? plan : "free";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api<{ user: PublicUser }>("/api/auth/signup", {
        body: { name, email, password, plan: targetPlan },
      });
      if (targetPlan === "free") {
        router.push("/onboarding");
      } else {
        router.push(`/onboarding?plan=${targetPlan}`);
      }
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {targetPlan !== "free" ? (
        <div className="rounded-xl border border-gold-400/25 bg-gold-400/[0.06] px-3.5 py-2.5 text-xs text-ink-300">
          You picked <span className="font-semibold text-gold-300">{PLANS[targetPlan].name}</span> — ₹{PLANS[targetPlan].priceInr}/month.
          Create your account, pick topics, then activate the plan. You will not be charged until you confirm checkout.
        </div>
      ) : (
        <div className="rounded-xl border border-gold-400/25 bg-gold-400/[0.06] px-3.5 py-2.5 text-xs text-ink-300">
          Every new account starts with a <span className="font-semibold text-gold-300">free Pro trial</span> — no card required.
          When it ends you stay on Starter unless you upgrade.
        </div>
      )}

      <div>
        <label htmlFor="name" className="label">Full name</label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="input"
          placeholder="Aarav Sharma"
        />
      </div>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="input"
          placeholder="you@example.com"
        />
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="input pr-11"
            placeholder="Create a strong password"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-ink-400 hover:text-ink-100"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
        <ul className="mt-2 space-y-1">
          {PASSWORD_RULES.map((rule) => {
            const passed = rule.test(password);
            return (
              <li key={rule.label} className={`flex items-center gap-1.5 text-[11px] ${passed ? "text-up" : "text-ink-400"}`}>
                <Check className={`h-3 w-3 ${passed ? "opacity-100" : "opacity-40"}`} aria-hidden="true" />
                {rule.label}
              </li>
            );
          })}
        </ul>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-down/25 bg-down/10 px-3.5 py-2.5 text-sm text-down">
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
        {busy ? "Creating account…" : "Create free account"}
      </button>

      <p className="text-center text-xs leading-relaxed text-ink-500">
        By creating an account you agree to our{" "}
        <Link href="/terms" className="text-ink-300 underline underline-offset-2">Terms</Link> and{" "}
        <Link href="/privacy" className="text-ink-300 underline underline-offset-2">Privacy Policy</Link>.
      </p>
      <p className="text-center text-sm text-ink-400">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-gold-300 hover:text-gold-200">
          Sign in
        </Link>
      </p>
    </form>
  );
}
