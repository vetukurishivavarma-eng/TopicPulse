"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Loader2, Plus, Search, TrendingDown, TrendingUp } from "lucide-react";
import { Sparkline } from "@/components/Sparkline";
import { api, errorMessage } from "@/lib/client";
import { cn, formatMoney, formatPct } from "@/lib/format";
import type { PlanId, TopicDto, TopicKind } from "@/lib/types";

const KIND_FILTERS: Array<{ id: TopicKind | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "commodity", label: "Commodities" },
  { id: "index", label: "Indices" },
  { id: "macro", label: "Macro" },
  { id: "stock", label: "Stocks" },
];

const KIND_LABEL: Record<TopicKind, string> = {
  commodity: "Commodity",
  index: "Index",
  macro: "Macro",
  stock: "Stock",
};

export function WatchlistClient({
  initialTopics,
  initialUsage,
  limit,
  plan,
}: {
  initialTopics: TopicDto[];
  initialUsage: { topics: number; holdings: number; keywords: number };
  limit: number;
  plan: PlanId;
}) {
  const [topics, setTopics] = useState(initialTopics);
  const [usage, setUsage] = useState(initialUsage);
  const [kind, setKind] = useState<TopicKind | "all">("all");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const watchedCount = usage.topics;
  const atLimit = watchedCount >= limit;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return topics.filter((topic) => {
      if (kind !== "all" && topic.kind !== kind) return false;
      if (!needle) return true;
      return (
        topic.name.toLowerCase().includes(needle) ||
        (topic.symbol ?? "").toLowerCase().includes(needle) ||
        topic.description.toLowerCase().includes(needle) ||
        (topic.sector ?? "").toLowerCase().includes(needle)
      );
    });
  }, [topics, kind, query]);

  const groups = useMemo(() => {
    const order: TopicKind[] = ["commodity", "index", "macro", "stock"];
    return order
      .map((k) => ({ kind: k, items: visible.filter((topic) => topic.kind === k) }))
      .filter((group) => group.items.length > 0);
  }, [visible]);

  function applyWatched(topicId: string, watched: boolean) {
    setTopics((current) => current.map((topic) => (topic.id === topicId ? { ...topic, watched } : topic)));
  }

  async function toggle(topic: TopicDto) {
    if (pending) return;
    setError(null);
    const wasWatched = Boolean(topic.watched);
    if (!wasWatched && atLimit) {
      setError(
        plan === "free"
          ? "Starter includes 3 topics. Upgrade to Pro to follow up to 30 topics in real time."
          : `Your plan allows up to ${limit} topics. Remove one or upgrade to follow more.`,
      );
      return;
    }
    setPending(topic.id);
    applyWatched(topic.id, !wasWatched);
    setUsage((current) => ({ ...current, topics: Math.max(0, current.topics + (wasWatched ? -1 : 1)) }));
    try {
      if (wasWatched) {
        await api(`/api/watchlist/${encodeURIComponent(topic.id)}`, { method: "DELETE" });
      } else {
        await api("/api/watchlist", { body: { topicId: topic.id } });
      }
    } catch (err) {
      applyWatched(topic.id, wasWatched);
      setUsage((current) => ({ ...current, topics: Math.max(0, current.topics + (wasWatched ? 1 : -1)) }));
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="section-title">Watchlist</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">Topics you are watching</h1>
          <p className="mt-1 text-sm text-ink-400">
            {watchedCount} of {limit} topics used. Every alert is matched against this list.
          </p>
        </div>
        {plan === "free" ? (
          <Link href="/pricing" className="btn-primary btn-sm">
            Unlock 30 topics
          </Link>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search gold, TCS, nifty…"
            className="input pl-10"
            aria-label="Search topics"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {KIND_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                kind === item.id
                  ? "border-gold-400/50 bg-gold-400/15 text-gold-300"
                  : "border-white/10 bg-white/[0.03] text-ink-300 hover:border-white/20 hover:text-ink-50",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-down/25 bg-down/10 px-3.5 py-2.5 text-sm text-down">
          <span>{error}</span>
          {plan === "free" ? (
            <Link href="/pricing" className="text-xs font-semibold text-gold-300 underline underline-offset-2">
              See Pro
            </Link>
          ) : null}
        </div>
      ) : null}

      {atLimit ? (
        <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-ink-300">
          You have reached your plan&apos;s topic limit ({limit}). Remove a topic to add another
          {plan === "free" ? (
            <>
              , or{" "}
              <Link href="/pricing" className="font-semibold text-gold-300 hover:text-gold-200">
                upgrade to Pro
              </Link>{" "}
              for real-time alerts and up to 30 topics.
            </>
          ) : (
            "."
          )}
        </p>
      ) : null}

      {groups.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-sm font-semibold text-ink-100">No topics match “{query}”</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setKind("all");
            }}
            className="btn-ghost btn-sm mt-4"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="space-y-9">
          {groups.map((group) => (
            <section key={group.kind}>
              <h2 className="text-sm font-semibold tracking-wide text-ink-300">{KIND_LABEL[group.kind]}s</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.items.map((topic) => {
                  const quote = topic.quote;
                  const up = (quote?.changePct ?? 0) >= 0;
                  const watched = Boolean(topic.watched);
                  const blocked = !watched && atLimit;
                  const busy = pending === topic.id;
                  return (
                    <article
                      key={topic.id}
                      className={cn(
                        "card flex flex-col p-4 transition",
                        watched ? "border-gold-400/40 bg-gold-400/[0.05]" : "hover:border-white/20",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-ink-50">{topic.name}</h3>
                          <p className="mt-0.5 text-[11px] text-ink-400">
                            {topic.symbol ?? "Macro driver"}
                            {topic.unit ? ` · ${topic.unit}` : ""}
                          </p>
                        </div>
                        {quote ? (
                          <div className="text-right">
                            <p className="text-sm font-bold text-ink-50 tabular-nums">{formatMoney(quote.price, quote.currency)}</p>
                            <p className={cn("inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums", up ? "text-up" : "text-down")}>
                              {up ? <TrendingUp className="h-3 w-3" aria-hidden="true" /> : <TrendingDown className="h-3 w-3" aria-hidden="true" />}
                              {formatPct(quote.changePct)}
                            </p>
                          </div>
                        ) : null}
                      </div>

                      {quote ? (
                        <div className="mt-2">
                          <Sparkline data={quote.sparkline} width={160} height={30} className="w-full" />
                        </div>
                      ) : null}

                      <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-ink-400">{topic.description}</p>

                      <button
                        type="button"
                        onClick={() => void toggle(topic)}
                        disabled={busy || blocked}
                        className={cn(
                          "btn-sm mt-4 w-full",
                          watched ? "btn-ghost border-gold-400/30 text-gold-300 hover:bg-gold-400/10" : "btn-primary",
                          "disabled:cursor-not-allowed disabled:opacity-40",
                        )}
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : watched ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {busy ? "Saving…" : watched ? "Watching" : blocked ? "Limit reached" : "Add to watchlist"}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
