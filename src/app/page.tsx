import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Briefcase,
  Gauge,
  Radio,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { LandingTicker } from "@/components/LandingTicker";
import { PlanBadge } from "@/components/PlanBadge";
import { getSessionUser } from "@/lib/auth/session";
import { PLANS } from "@/lib/catalog";
import { formatMoney, formatPct } from "@/lib/format";
import { getQuotesByTopic } from "@/lib/market/quotes";
import type { PlanId } from "@/lib/types";

export const dynamic = "force-dynamic";

const HOW_IT_WORKS = [
  {
    icon: Radio,
    title: "We listen to 15 news wires",
    body: "Business dailies, global wires and market feeds are polled every few minutes, deduplicated and scored.",
  },
  {
    icon: Sparkles,
    title: "The engine reads the impact",
    body: "Event detection (rate moves, inflation, rupee, earnings, commodities) picks direction, affected assets and a 0–100 impact score.",
  },
  {
    icon: BellRing,
    title: "You get a brief, not a headline",
    body: "Every alert tells you what happened, which of your holdings it touches, and what to consider doing next.",
  },
];

const FEATURES = [
  {
    icon: Zap,
    title: "Real-time alerts",
    body: "Pro and Elite subscribers get pushed the moment a high-impact story is classified — no 15-minute lag.",
  },
  {
    icon: Briefcase,
    title: "Holdings-aware",
    body: "Add your stocks and see how a gold crash, a rate cut or a rupee slide flows into your portfolio.",
  },
  {
    icon: TrendingUp,
    title: "Direction, not just noise",
    body: "Bullish, bearish or neutral — with an impact level, confidence score and affected-asset map on every alert.",
  },
  {
    icon: Gauge,
    title: "Live market pulse",
    body: "Gold, silver, crude, Nifty, Bank Nifty, Sensex, USD/INR and 13 stocks with sparklines, refreshed continuously.",
  },
  {
    icon: ShieldCheck,
    title: "Calm by design",
    body: "Filter by minimum impact, mute email, tune categories. Your feed stays short and sharp.",
  },
  {
    icon: Sparkles,
    title: "Custom keywords",
    body: "Track any theme — 'fed', 'opec', 'q3 results' — and get alerted when it hits the wires.",
  },
];

function planCta(
  plan: PlanId,
  loggedIn: boolean,
  effectivePlan: PlanId | null,
  trialing = false,
): { href: string; label: string } {
  if (loggedIn) {
    if (!trialing && effectivePlan === plan) return { href: "/dashboard", label: "Current plan" };
    if (plan === "free") return { href: "/dashboard", label: "Go to dashboard" };
    return {
      href: `/settings?plan=${plan}&checkout=1`,
      label: trialing ? `Upgrade to ${PLANS[plan].name}` : `Get ${PLANS[plan].name}`,
    };
  }
  if (plan === "free") return { href: "/signup", label: "Start free" };
  return { href: `/signup?plan=${plan}`, label: `Start 30-day ${PLANS[plan].name}` };
}

export default async function LandingPage() {
  const [user, quotes] = await Promise.all([getSessionUser(), Promise.resolve(getQuotesByTopic())]);
  const pulseIds = ["gold", "silver", "crude-oil", "nifty-50"];
  const pulse = pulseIds.map((id) => quotes[id]).filter(Boolean);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/75 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm text-ink-300 md:flex" aria-label="Primary">
            <a href="#how" className="transition hover:text-ink-50">How it works</a>
            <a href="#features" className="transition hover:text-ink-50">Features</a>
            <Link href="/pricing" className="transition hover:text-ink-50">Pricing</Link>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            {user ? (
              <Link href="/dashboard" className="btn-primary btn-sm sm:px-4 sm:py-2.5 sm:text-sm">
                Open dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn-ghost btn-sm border-transparent bg-transparent sm:px-4 sm:py-2.5 sm:text-sm">
                  Log in
                </Link>
                <Link href="/signup" className="btn-primary btn-sm sm:px-4 sm:py-2.5 sm:text-sm">
                  Start free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-16 pb-14 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:pt-24 lg:pb-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-gold-400/25 bg-gold-400/10 px-3 py-1 text-xs font-semibold text-gold-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold-400 opacity-70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-gold-400" />
              </span>
              Real-time market intelligence for India
            </p>
            <h1 className="mt-5 text-4xl leading-[1.05] font-bold tracking-tight text-ink-50 sm:text-5xl lg:text-6xl">
              News that moves your money —{" "}
              <span className="bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 bg-clip-text text-transparent">
                decoded before the market does.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-300 sm:text-lg">
              Gold, silver, crude, Nifty, the rupee and the Indian stocks you own — TopicPulse reads the wires every few
              minutes and sends you the few stories that actually matter, with the direction, the impact and what to consider
              doing next.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={user ? "/dashboard" : "/signup"} className="btn-primary px-5 py-3 text-base">
                {user ? "Open dashboard" : "Start free — no card needed"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/pricing" className="btn-ghost px-5 py-3 text-base">
                See plans
              </Link>
            </div>
            <p className="mt-4 text-xs text-ink-400">
              3 topics free forever · Real-time alerts from ₹299/month · Cancel anytime · Educational alerts, not investment advice
            </p>
          </div>

          <div className="relative">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gold-400/10 blur-3xl" aria-hidden="true" />
            <div className="card overflow-hidden border-white/15 shadow-2xl shadow-black/40">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-ink-400 uppercase">Live alert · sample</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink-100">TopicPulse feed</p>
                </div>
                <span className="chip border-up/30 bg-up/10 text-up">
                  <TrendingUp className="h-3 w-3" aria-hidden="true" /> Bullish
                </span>
              </div>
              <div className="space-y-4 p-5">
                <div className="flex items-center gap-2">
                  <span className="chip border-gold-400/30 bg-gold-400/10 text-gold-300">Gold</span>
                  <span className="chip border-gold-400/30 bg-gold-400/15 text-gold-300">High impact · 84</span>
                  <span className="ml-auto text-[11px] text-ink-400">just now</span>
                </div>
                <h3 className="text-lg leading-snug font-semibold text-ink-50">
                  Fed signals two rate cuts in 2026 as US inflation cools; dollar index slips to 4-month low
                </h3>
                <p className="text-sm leading-relaxed text-ink-300">
                  Softer US CPI and dovish commentary pushed the dollar lower. Lower real yields and a weaker rupee typically
                  support gold and silver; gold miners and jewellery retailers benefit at the margin.
                </p>
                <div className="rounded-xl border border-white/10 bg-ink-950/60 p-4">
                  <p className="text-[11px] font-semibold tracking-wider text-gold-400 uppercase">What to consider</p>
                  <p className="mt-1 text-sm text-ink-200">
                    Bullish for gold and silver. If you hold gold-linked names, review your position sizing; avoid chasing
                    a gap-up open.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="chip border-up/25 bg-up/10 text-up">Gold ↑</span>
                  <span className="chip border-up/25 bg-up/10 text-up">Silver ↑</span>
                  <span className="chip border-down/25 bg-down/10 text-down">USD/INR ↓</span>
                </div>
                <p className="text-[11px] text-ink-500">Sample illustration. Actual alerts are generated from live news wires.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <LandingTicker quotes={quotes} />

      {pulse.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {pulse.map((quote) => {
              const up = quote.changePct >= 0;
              return (
                <div key={quote.topicId} className="card p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-ink-100">{quote.name}</p>
                    <span className={up ? "text-up" : "text-down"}>
                      {up ? <TrendingUp className="h-4 w-4" aria-hidden="true" /> : <TrendingDown className="h-4 w-4" aria-hidden="true" />}
                    </span>
                  </div>
                  <p className="mt-2 text-xl font-bold tracking-tight text-ink-50 tabular-nums">
                    {formatMoney(quote.price, quote.currency)}
                  </p>
                  <p className={`mt-0.5 text-xs font-semibold tabular-nums ${up ? "text-up" : "text-down"}`}>
                    {formatPct(quote.changePct)} today
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section id="how" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <p className="section-title">How it works</p>
        <h2 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">
          From newswire to a decision brief in seconds.
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {HOW_IT_WORKS.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="card p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gold-400/10 text-gold-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-3xl font-bold text-white/10">0{index + 1}</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink-50">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-300">{step.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:pb-24">
        <p className="section-title">Built for Indian markets</p>
        <h2 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">
          Everything you need to react first — and nothing that wastes your time.
        </h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div key={feature.title} className="card card-hover p-5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-gold-300">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-ink-50">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-300">{feature.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:pb-24">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-title">Pricing</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">Start free. Upgrade when speed matters.</h2>
          </div>
          <Link href="/pricing" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold-300 hover:text-gold-200">
            Compare all plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {(Object.keys(PLANS) as PlanId[]).map((planId) => {
            const plan = PLANS[planId];
            const cta = planCta(planId, Boolean(user), user?.effectivePlan ?? null, Boolean(user?.trialing));
            const highlighted = planId === "pro";
            return (
              <div
                key={planId}
                className={`card relative flex flex-col p-6 ${highlighted ? "border-gold-400/40 bg-gold-400/[0.04]" : ""}`}
              >
                {highlighted ? (
                  <span className="absolute -top-3 left-6 rounded-full bg-gold-400 px-2.5 py-0.5 text-[11px] font-bold text-ink-950">
                    Most popular
                  </span>
                ) : null}
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-ink-50">{plan.name}</h3>
                  <PlanBadge plan={planId} />
                </div>
                <p className="mt-1 text-xs text-ink-400">{plan.tagline}</p>
                <p className="mt-5 flex items-baseline gap-1">
                  <span className="text-3xl font-bold tracking-tight text-ink-50">
                    {plan.priceInr === 0 ? "₹0" : `₹${plan.priceInr}`}
                  </span>
                  <span className="text-xs text-ink-400">/month</span>
                </p>
                <ul className="mt-5 flex-1 space-y-2 text-sm text-ink-300">
                  {plan.highlights.slice(0, 4).map((line) => (
                    <li key={line} className="flex gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-gold-400" />
                      {line}
                    </li>
                  ))}
                </ul>
                <Link href={cta.href} className={`mt-6 w-full ${highlighted ? "btn-primary" : "btn-ghost"}`}>
                  {cta.label}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="card relative overflow-hidden border-gold-400/25 p-8 text-center sm:p-12">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-gold-400/10 via-transparent to-info/10" aria-hidden="true" />
          <h2 className="text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">The market moves on news. Be ready before it does.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-300">
            Set up your watchlist in under a minute. Your first alerts arrive as soon as the next story breaks.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href={user ? "/dashboard" : "/signup"} className="btn-primary px-5 py-3 text-base">
              {user ? "Open dashboard" : "Create your free account"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/pricing" className="btn-ghost px-5 py-3 text-base">Compare plans</Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo size="sm" />
            <p className="mt-3 text-xs leading-relaxed text-ink-400">
              TopicPulse is a news-intelligence tool. Alerts are generated by an automated, rules-based engine and are for
              educational purposes only. They are not investment advice. Market data may be delayed.
            </p>
          </div>
          <div className="flex flex-wrap gap-10 text-sm">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">Product</p>
              <a href="#how" className="block text-ink-300 hover:text-ink-50">How it works</a>
              <Link href="/pricing" className="block text-ink-300 hover:text-ink-50">Pricing</Link>
              <Link href="/signup" className="block text-ink-300 hover:text-ink-50">Start free</Link>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">Account</p>
              <Link href="/login" className="block text-ink-300 hover:text-ink-50">Log in</Link>
              <Link href="/settings" className="block text-ink-300 hover:text-ink-50">Settings</Link>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">Legal</p>
              <Link href="/privacy" className="block text-ink-300 hover:text-ink-50">Privacy policy</Link>
              <Link href="/terms" className="block text-ink-300 hover:text-ink-50">Terms of use</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/5 px-4 py-5 text-center text-xs text-ink-500">
          © {new Date().getFullYear()} TopicPulse. Built for Indian markets. Markets involve risk — do your own research.
        </div>
      </footer>
    </div>
  );
}
