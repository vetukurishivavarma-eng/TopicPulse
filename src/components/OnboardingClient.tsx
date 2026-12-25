"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { Logo } from "@/components/Logo";
import { PlanBadge } from "@/components/PlanBadge";
import { api, errorMessage } from "@/lib/client";
import { PLANS } from "@/lib/catalog";
import type { PlanId, PublicUser, TopicDto, TopicKind } from "@/lib/types";

const KIND_ORDER: TopicKind[] = ["commodity", "index", "macro", "stock"];
const KIND_LABEL: Record<TopicKind, string> = {
  commodity: "Commodities",
  index: "Indices",
  macro: "Macro & policy",
  stock: "Indian stocks",
};

export function OnboardingClient({
  user,
  topics,
  targetPlan,
}: {
  user: PublicUser;
  topics: TopicDto[];
  targetPlan: PlanId;
}) {
  const router = useRouter();
  const limit = PLANS[user.effectivePlan].maxTopics;
  const initial = useMemo(() => new Set(topics.filter((topic) => topic.watched).map((topic) => topic.id)), [topics]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const atLimit = selected.size >= limit;
  const paidTarget = targetPlan === "pro" || targetPlan === "elite";
  const willCheckout = paidTarget && user.effectivePlan === "free";
  const grouped = KIND_ORDER.map((kind) => ({ kind, items: topics.filter((topic) => topic.kind === kind) })).filter(
    (group) => group.items.length > 0,
  );

  function toggle(topicId: string) {
    setError(null);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(topicId)) {
        next.delete(topicId);
      } else {
        if (next.size >= limit) return current;
        next.add(topicId);
      }
      return next;
    });
  }

  async function persist(forceOnboarded: boolean): Promise<boolean> {
    const toAdd = [...selected].filter((id) => !initial.has(id));
    const toRemove = [...initial].filter((id) => !selected.has(id));
    for (const topicId of toAdd) {
      await api("/api/watchlist", { body: { topicId } });
    }
    for (const topicId of toRemove) {
      await api(`/api/watchlist/${encodeURIComponent(topicId)}`, { method: "DELETE" });
    }
    if (forceOnboarded) {
      await api("/api/account", { method: "PATCH", body: { onboarded: true } });
    }
    return true;
  }

  async function continueToApp() {
    setError(null);
    setBusy(true);
    try {
      if (selected.size === 0) {
        setError("Pick at least one topic so we know what to watch — or skip for now.");
        setBusy(false);
        return;
      }
      await persist(true);
      if (willCheckout) {
        router.push(`/settings?plan=${targetPlan}&checkout=1&welcome=1`);
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function skip() {
    setError(null);
    setBusy(true);
    try {
      await api("/api/account", { method: "PATCH", body: { onboarded: true } });
      router.push(willCheckout ? `/settings?plan=${targetPlan}&checkout=1` : "/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh pb-32">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-ink-950/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo href="/" />
          <div className="flex items-center gap-3 text-xs text-ink-400">
            <PlanBadge plan={user.effectivePlan} trial={user.trialing} />
            <span className="hidden sm:inline">{user.email}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-8 sm:px-6">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-gold-400 uppercase">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {willCheckout ? `Step 1 of 2 · Set up, then checkout ${PLANS[targetPlan].name}` : "Set up your pulse"}
        </div>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">
          What should TopicPulse watch for you?
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-300">
          Pick the commodities, indices and stocks you care about. Every alert is matched against this list and ranked by
          likely impact. You can change it any time.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
          <span className={`chip ${atLimit ? "border-gold-400/30 bg-gold-400/10 text-gold-300" : "border-white/10 bg-white/5 text-ink-200"}`}>
            {selected.size} of {limit} topics selected
          </span>
          {willCheckout ? (
            <span className="chip border-white/10 bg-white/5 text-ink-300">
              {PLANS[targetPlan].name} unlocks {PLANS[targetPlan].maxTopics} topics, holdings & real-time push
            </span>
          ) : user.effectivePlan === "free" ? (
            <Link href="/pricing" className="text-gold-300 underline-offset-2 hover:underline">
              Need more than {limit} topics? Compare plans
            </Link>
          ) : null}
        </div>

        <div className="mt-8 space-y-9">
          {grouped.map((group) => (
            <section key={group.kind}>
              <h2 className="text-sm font-semibold tracking-wide text-ink-200">{KIND_LABEL[group.kind]}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((topic) => {
                  const active = selected.has(topic.id);
                  const blocked = !active && atLimit;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => toggle(topic.id)}
                      disabled={busy || blocked}
                      aria-pressed={active}
                      className={`group relative cursor-pointer rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        active
                          ? "border-gold-400/50 bg-gold-400/[0.08]"
                          : "border-white/10 bg-ink-900/60 hover:border-white/25 hover:bg-ink-900"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink-50">{topic.name}</p>
                          <p className="mt-0.5 text-[11px] text-ink-400">
                            {topic.symbol ?? "Macro"} {topic.unit ? `· ${topic.unit}` : ""}
                          </p>
                        </div>
                        <span
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            active ? "border-gold-400 bg-gold-400 text-ink-950" : "border-white/20 bg-white/5 text-transparent"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-400">{topic.description}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-ink-950/95 backdrop-blur">
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6">
          {error ? (
            <p role="alert" className="mb-3 rounded-xl border border-down/25 bg-down/10 px-3.5 py-2 text-sm text-down">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={skip}
              disabled={busy}
              className="cursor-pointer text-sm font-medium text-ink-400 transition hover:text-ink-100 disabled:opacity-50"
            >
              Skip for now
            </button>
            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-ink-400 sm:inline">{selected.size} selected</span>
              <button type="button" onClick={continueToApp} disabled={busy} className="btn-primary">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {willCheckout ? `Save & continue to checkout` : "Save & open my pulse"}
                {!busy ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
