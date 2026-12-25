"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BellRing,
  CheckCheck,
  Flame,
  Loader2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  WifiOff,
} from "lucide-react";
import { AlertCard } from "@/components/AlertCard";
import { Sparkline } from "@/components/Sparkline";
import { api, errorMessage } from "@/lib/client";
import { cn, formatMoney, formatPct, pnlTone } from "@/lib/format";
import type { AlertDto, PublicUser, QuoteDto } from "@/lib/types";

type Filter = "all" | "unread" | "high" | "bullish" | "bearish";

interface FeedResponse {
  items: AlertDto[];
  unreadCount: number;
  nextBefore: number | null;
}

interface HoldingSummary {
  currentValue: number;
  invested: number;
  pnl: number;
  pnlPct: number;
  count: number;
}

interface WatchTopic {
  id: string;
  name: string;
  quote: QuoteDto | null;
}

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "high", label: "High impact" },
  { id: "bullish", label: "Bullish" },
  { id: "bearish", label: "Bearish" },
];

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardClient({
  user,
  watchTopics,
}: {
  user: PublicUser;
  watchTopics: WatchTopic[];
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [items, setItems] = useState<AlertDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [holdings, setHoldings] = useState<HoldingSummary | null>(null);
  const filterRef = useRef<Filter>(filter);
  filterRef.current = filter;

  const load = useCallback(async (nextFilter: Filter, options: { before?: number; append?: boolean; silent?: boolean } = {}) => {
    if (!options.silent) {
      if (options.append) setLoadingMore(true);
      else setLoading(true);
    }
    setError(null);
    try {
      const params = new URLSearchParams({ filter: nextFilter, limit: "25" });
      if (options.before) params.set("before", String(options.before));
      const data = await api<FeedResponse>(`/api/alerts?${params.toString()}`);
      setItems((current) => {
        if (!options.append) return data.items;
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...data.items.filter((item) => !seen.has(item.id))];
      });
      setUnreadCount(data.unreadCount);
      setNextBefore(data.nextBefore);
      setUpdatedAt(Date.now());
    } catch (err) {
      if (!options.silent) setError(errorMessage(err));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  useEffect(() => {
    if (user.effectivePlan === "free") return;
    let active = true;
    api<{ summary: HoldingSummary }>("/api/holdings")
      .then((res) => {
        if (active) setHoldings(res.summary);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user.effectivePlan]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(filterRef.current, { silent: true });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load(filter, { silent: true });
    setRefreshing(false);
  }

  async function markRead(id: string) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, readAt: item.readAt ?? Date.now() } : item)));
    setUnreadCount((count) => Math.max(0, count - 1));
    try {
      await api(`/api/alerts/${id}/read`, { method: "POST" });
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function markAllRead() {
    const previous = items;
    const prevUnread = unreadCount;
    setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? Date.now() })));
    setUnreadCount(0);
    try {
      await api("/api/alerts/read-all", { method: "POST" });
    } catch (err) {
      setItems(previous);
      setUnreadCount(prevUnread);
      setError(errorMessage(err));
    }
  }

  const highCount = useMemo(() => items.filter((item) => item.impactLevel === "high").length, [items]);
  const firstName = user.name.split(/\s+/)[0] || user.name;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-ink-400">
            {greeting()}, {firstName}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">Your pulse right now</h1>
          <p className="mt-1 text-sm text-ink-400">
            {unreadCount > 0 ? `${unreadCount} unread alert${unreadCount === 1 ? "" : "s"}` : "You are all caught up"}
            {updatedAt ? ` · updated ${new Date(updatedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={refresh} disabled={refreshing} className="btn-ghost btn-sm">
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} aria-hidden="true" />
            Refresh
          </button>
          <Link href="/watchlist" className="btn-primary btn-sm">
            Edit watchlist
          </Link>
        </div>
      </div>

      {watchTopics.length > 0 ? (
        <section aria-label="Watchlist market pulse">
          <div className="flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4">
            {watchTopics.map((topic) => {
              const quote = topic.quote;
              const up = (quote?.changePct ?? 0) >= 0;
              return (
                <div key={topic.id} className="card min-w-[200px] shrink-0 p-4 sm:min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-ink-100">{topic.name}</p>
                    {quote ? (
                      <span className={up ? "text-up" : "text-down"}>
                        {up ? <TrendingUp className="h-4 w-4" aria-hidden="true" /> : <TrendingDown className="h-4 w-4" aria-hidden="true" />}
                      </span>
                    ) : null}
                  </div>
                  {quote ? (
                    <>
                      <div className="mt-1.5 flex items-end justify-between gap-2">
                        <div>
                          <p className="text-lg font-bold tracking-tight text-ink-50 tabular-nums">
                            {formatMoney(quote.price, quote.currency)}
                          </p>
                          <p className={cn("text-xs font-semibold tabular-nums", up ? "text-up" : "text-down")}>
                            {formatPct(quote.changePct)}
                          </p>
                        </div>
                        <Sparkline data={quote.sparkline} width={72} height={26} />
                      </div>
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-ink-500">No live quote yet</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-semibold text-ink-50">Your watchlist is empty</p>
            <p className="mt-1 text-xs text-ink-400">Add gold, Nifty or a stock you hold to start receiving tailored alerts.</p>
          </div>
          <Link href="/watchlist" className="btn-primary btn-sm">
            Pick topics <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card flex items-center gap-4 p-4">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gold-400/10 text-gold-300">
            <Flame className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] tracking-wider text-ink-400 uppercase">High-impact in this view</p>
            <p className="text-xl font-bold text-ink-50 tabular-nums">{highCount}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-4">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-info/10 text-info">
            <BellRing className="h-5 w-5" aria-hidden="true" />
          </span>
          {holdings && holdings.count > 0 ? (
            <div className="min-w-0">
              <p className="text-[11px] tracking-wider text-ink-400 uppercase">Holdings value</p>
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-bold text-ink-50 tabular-nums">{formatMoney(holdings.currentValue)}</span>
                <span className={cn("text-xs font-semibold tabular-nums", pnlTone(holdings.pnl))}>
                  {holdings.pnl >= 0 ? "+" : "−"}
                  {formatMoney(Math.abs(holdings.pnl))} ({formatPct(holdings.pnlPct)})
                </span>
              </p>
            </div>
          ) : (
            <div>
              <p className="text-[11px] tracking-wider text-ink-400 uppercase">Holdings-aware alerts</p>
              <p className="text-sm text-ink-200">
                {user.effectivePlan === "free" ? (
                  <Link href="/pricing" className="text-gold-300 hover:text-gold-200">Upgrade to track your portfolio →</Link>
                ) : (
                  <Link href="/holdings" className="text-gold-300 hover:text-gold-200">Add holdings to see portfolio impact →</Link>
                )}
              </p>
            </div>
          )}
        </div>
      </div>

      {user.effectivePlan === "free" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/25 bg-gold-400/[0.06] px-4 py-3 text-xs text-ink-300">
          <span>
            You are on <span className="font-semibold text-gold-300">Starter</span> — alerts reach you 15 minutes after publication. Pro delivers them in real time with push &amp; email.
          </span>
          <Link href="/pricing" className="font-semibold whitespace-nowrap text-gold-300 hover:text-gold-200">
            See Pro →
          </Link>
        </div>
      ) : null}

      <section aria-label="Alerts feed" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter alerts">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={filter === item.id}
                onClick={() => setFilter(item.id)}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                  filter === item.id
                    ? "border-gold-400/50 bg-gold-400/15 text-gold-300"
                    : "border-white/10 bg-white/[0.03] text-ink-300 hover:border-white/20 hover:text-ink-50",
                )}
              >
                {item.label}
                {item.id === "unread" && unreadCount > 0 ? ` (${unreadCount})` : ""}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={markAllRead}
            disabled={unreadCount === 0 || items.length === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-300 transition hover:bg-white/5 hover:text-ink-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> Mark all read
          </button>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl border border-down/25 bg-down/10 px-3.5 py-2.5 text-sm text-down">
            {error}{" "}
            <button type="button" className="cursor-pointer font-semibold underline" onClick={() => void load(filter)}>
              Retry
            </button>
          </p>
        ) : null}

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((key) => (
              <div key={key} className="card space-y-3 p-5">
                <div className="flex gap-2">
                  <div className="skeleton h-5 w-16" />
                  <div className="skeleton h-5 w-20" />
                  <div className="skeleton h-5 w-24" />
                </div>
                <div className="skeleton h-5 w-4/5" />
                <div className="skeleton h-4 w-full" />
                <div className="skeleton h-4 w-2/3" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="card p-8 text-center">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-gold-300">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-ink-50">
              {filter === "all" ? "No alerts yet — the wires are quiet" : "Nothing matches this filter"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-400">
              {filter === "all"
                ? "Once our engine classifies a story that touches your watchlist, holdings or keywords, it will appear here. New stories are checked every few minutes."
                : "Try another filter, or switch back to All to see everything that matched your topics."}
            </p>
            {filter !== "all" ? (
              <button type="button" onClick={() => setFilter("all")} className="btn-ghost btn-sm mt-4">
                Show all alerts
              </button>
            ) : watchTopics.length === 0 ? (
              <Link href="/watchlist" className="btn-primary btn-sm mt-4">
                Add topics to watch
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {items.map((alert) => (
                <AlertCard key={alert.id} alert={alert} onMarkRead={markRead} />
              ))}
            </div>
            {nextBefore ? (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => void load(filter, { before: nextBefore, append: true })}
                  disabled={loadingMore}
                  className="btn-ghost btn-sm"
                >
                  {loadingMore ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                  {loadingMore ? "Loading…" : "Load older alerts"}
                </button>
              </div>
            ) : (
              <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-ink-500">
                <WifiOff className="h-3 w-3" aria-hidden="true" /> You have reached the start of your feed
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
