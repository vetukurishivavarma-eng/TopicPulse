import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Check, Minus } from "lucide-react";
import { Logo } from "@/components/Logo";
import { getSessionUser } from "@/lib/auth/session";
import { PLANS } from "@/lib/catalog";
import { env } from "@/lib/env";
import type { PlanId } from "@/lib/types";

export const metadata: Metadata = { title: "Pricing" };
export const dynamic = "force-dynamic";

const PLAN_ORDER: PlanId[] = ["free", "pro", "elite"];

const COMPARISON: Array<{ label: string; values: Record<PlanId, string | boolean> }> = [
  { label: "Watchlist topics", values: { free: "3", pro: "30", elite: "200" } },
  { label: "Alert delay", values: { free: "15 minutes", pro: "Real-time", elite: "Real-time" } },
  { label: "In-app alerts", values: { free: true, pro: true, elite: true } },
  { label: "Browser push notifications", values: { free: false, pro: true, elite: true } },
  { label: "Email alerts", values: { free: false, pro: true, elite: true } },
  { label: "Holdings tracker", values: { free: false, pro: "10 stocks", elite: "100 stocks" } },
  { label: "Custom keyword alerts", values: { free: false, pro: "2 keywords", elite: "10 keywords" } },
  { label: "Full action briefs & affected-asset map", values: { free: true, pro: true, elite: true } },
  { label: "Priority delivery & new signal engines", values: { free: false, pro: false, elite: true } },
];

const FAQ = [
  {
    q: "Is there really a free plan?",
    a: "Yes. Starter is free forever and includes 3 watchlist topics with in-app alerts delayed by 15 minutes. No card required.",
  },
  {
    q: "Is there a free trial?",
    a:
      env.trialDays > 0
        ? `Yes. Every new account starts with a ${env.trialDays}-day Pro trial — real-time alerts, browser push, email alerts, holdings insights, up to 30 topics and 2 keywords. No card is needed to start, and when the trial ends you simply return to Starter unless you upgrade.`
        : "We do not run a separate trial — Starter is free forever, and Pro or Elite can be purchased for 30 days whenever you are ready.",
  },
  {
    q: "How does billing work?",
    a: "Pro and Elite are monthly subscriptions billed in Indian rupees (₹299 and ₹799 per month). Each payment activates 30 days of access. Renewing before expiry extends your period from the current end date.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. Cancelling from Settings stops future renewal. Your paid features stay active until the end of the period you already paid for, then your account returns to Starter.",
  },
  {
    q: "Which payment methods are accepted?",
    a: "Payments are processed by Razorpay (UPI, cards, net banking and wallets). TopicPulse never sees or stores your card or UPI credentials.",
  },
  {
    q: "Will this tell me exactly what to buy?",
    a: "No. TopicPulse flags what happened, the likely direction, and which assets are affected — along with a 'what to consider' brief. It is an information tool, not SEBI-registered investment advice, and it cannot guarantee profits.",
  },
];

export default async function PricingPage() {
  const user = await getSessionUser();

  function ctaFor(plan: PlanId): { href: string; label: string; primary: boolean } {
    if (!user) {
      if (plan === "free") return { href: "/signup", label: "Start free", primary: false };
      return { href: `/signup?plan=${plan}`, label: `Get ${PLANS[plan].name}`, primary: plan === "pro" };
    }
    if (user.trialing) {
      if (plan === "free") return { href: "/dashboard", label: "Go to dashboard", primary: false };
      return { href: `/settings?plan=${plan}&checkout=1`, label: `Upgrade to ${PLANS[plan].name}`, primary: plan === "pro" };
    }
    if (user.effectivePlan === plan) return { href: "/dashboard", label: "Current plan", primary: false };
    if (plan === "free") return { href: "/dashboard", label: "Go to dashboard", primary: false };
    if (user.plan === plan && user.planStatus === "cancelled") {
      return { href: `/settings?plan=${plan}&checkout=1`, label: `Renew ${PLANS[plan].name}`, primary: plan === "pro" };
    }
    return { href: `/settings?plan=${plan}&checkout=1`, label: `Upgrade to ${PLANS[plan].name}`, primary: plan === "pro" };
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b border-white/5">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo href={user ? "/dashboard" : "/"} />
          <Link href={user ? "/dashboard" : "/"} className="inline-flex items-center gap-1.5 text-sm text-ink-300 hover:text-ink-50">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {user ? "Dashboard" : "Back home"}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="text-center">
          <p className="section-title">Pricing</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink-50 sm:text-4xl">Choose how fast you want to know.</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink-300 sm:text-base">
            Every plan includes the same rules-based impact engine. Paid plans remove the delay and add push, email, holdings
            tracking and keyword alerts.
          </p>
          {user?.trialing && user.trialEndsAt ? (
            <p className="mx-auto mt-4 max-w-xl rounded-xl border border-gold-400/30 bg-gold-400/[0.08] px-4 py-2.5 text-xs text-gold-200">
              You are on a Pro trial — pick any paid plan below to keep real-time features after it ends.
            </p>
          ) : env.trialDays > 0 ? (
            <p className="mx-auto mt-4 max-w-xl text-xs text-ink-400">
              Every new account starts with a {env.trialDays}-day Pro trial. No card required.
            </p>
          ) : null}
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {PLAN_ORDER.map((planId) => {
            const plan = PLANS[planId];
            const cta = ctaFor(planId);
            const highlighted = planId === "pro";
            return (
              <div
                key={planId}
                className={`card relative flex flex-col p-6 ${highlighted ? "border-gold-400/50 bg-gold-400/[0.05] shadow-xl shadow-gold-500/5" : ""}`}
              >
                {highlighted ? (
                  <span className="absolute -top-3 left-6 rounded-full bg-gold-400 px-2.5 py-0.5 text-[11px] font-bold text-ink-950">
                    Best value
                  </span>
                ) : null}
                <h2 className="text-lg font-semibold text-ink-50">{plan.name}</h2>
                <p className="mt-1 text-xs text-ink-400">{plan.tagline}</p>
                <p className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold tracking-tight text-ink-50">
                    {plan.priceInr === 0 ? "₹0" : `₹${plan.priceInr}`}
                  </span>
                  <span className="text-xs text-ink-400">/ month</span>
                </p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-ink-200">
                  {plan.highlights.map((line) => (
                    <li key={line} className="flex gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <Link href={cta.href} className={`mt-7 w-full ${cta.primary ? "btn-primary" : "btn-ghost"}`}>
                  {cta.label}
                </Link>
              </div>
            );
          })}
        </div>

        <div className="mt-14 overflow-x-auto">
          <table className="w-full min-w-[560px] border-separate border-spacing-y-1.5 text-sm">
            <thead>
              <tr>
                <th className="pb-2 text-left font-medium text-ink-400">Compare plans</th>
                {PLAN_ORDER.map((planId) => (
                  <th key={planId} className="pb-2 text-center font-semibold text-ink-100">
                    {PLANS[planId].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.label} className="bg-white/[0.03]">
                  <td className="rounded-l-xl py-3 pl-4 text-ink-200">{row.label}</td>
                  {PLAN_ORDER.map((planId) => {
                    const value = row.values[planId];
                    return (
                      <td
                        key={planId}
                        className={`py-3 text-center ${planId === "elite" ? "rounded-r-xl" : ""} ${value === true ? "text-gold-300" : value === false ? "text-ink-500" : "text-ink-100"}`}
                      >
                        {value === true ? (
                          <Check className="mx-auto h-4 w-4" aria-label="Included" />
                        ) : value === false ? (
                          <Minus className="mx-auto h-4 w-4" aria-label="Not included" />
                        ) : (
                          value
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="mt-16">
          <h2 className="text-xl font-semibold text-ink-50">Questions, answered</h2>
          <div className="mt-5 space-y-3">
            {FAQ.map((item) => (
              <details key={item.q} className="card group p-5">
                <summary className="flex items-center justify-between gap-4 text-sm font-semibold text-ink-100">
                  {item.q}
                  <span className="text-lg leading-none text-gold-400 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-300">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="mt-10 text-center text-xs leading-relaxed text-ink-500">
          TopicPulse provides news-based information and educational analysis, not investment advice. We do not guarantee any
          profit or returns. Read the <Link href="/terms" className="text-ink-300 underline underline-offset-2">Terms</Link> and{" "}
          <Link href="/privacy" className="text-ink-300 underline underline-offset-2">Privacy Policy</Link>.
        </p>
      </main>
    </div>
  );
}
