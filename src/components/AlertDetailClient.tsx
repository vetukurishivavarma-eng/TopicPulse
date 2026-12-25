"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Clock, Gauge, Info, Target } from "lucide-react";
import { api } from "@/lib/client";
import { topicById } from "@/lib/catalog";
import { cn, formatDate, impactMeta, timeAgo } from "@/lib/format";
import type { AlertDto, EventType } from "@/lib/types";

const EVENT_LABELS: Record<EventType, string> = {
  commodity_surge: "Commodity surge",
  commodity_drop: "Commodity drop",
  rate_hike: "Rate hike",
  rate_cut: "Rate cut",
  rate_hold: "Rate decision",
  inflation_hot: "Inflation · hot",
  inflation_cool: "Inflation · cooling",
  rupee_weak: "Rupee weakening",
  rupee_strong: "Rupee strengthening",
  earnings_beat: "Earnings beat",
  earnings_miss: "Earnings miss",
  upgrade: "Analyst upgrade",
  downgrade: "Analyst downgrade",
  geopolitical: "Geopolitical",
  regulation: "Regulation",
  general: "Market update",
};

const DIRECTION_STYLE = {
  bullish: "border-up/30 bg-up/10 text-up",
  bearish: "border-down/30 bg-down/10 text-down",
  neutral: "border-white/10 bg-white/5 text-ink-200",
} as const;

const DIRECTION_LABEL = { bullish: "Bullish", bearish: "Bearish", neutral: "Neutral" } as const;

const STRENGTH_STYLE = {
  high: "text-gold-300",
  medium: "text-info",
  low: "text-ink-300",
} as const;

export function AlertDetailClient({ alert, timezone }: { alert: AlertDto; timezone: string }) {
  const [readAt, setReadAt] = useState<number | null>(alert.readAt);

  useEffect(() => {
    if (readAt !== null) return;
    let cancelled = false;
    api(`/api/alerts/${alert.id}/read`, { method: "POST" })
      .then(() => {
        if (!cancelled) setReadAt(Date.now());
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alert.id]);

  const impact = impactMeta[alert.impactLevel];
  const scoreWidth = Math.max(4, Math.min(100, alert.impactScore));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-ink-300 transition hover:text-ink-50">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to pulse
        </Link>
        {readAt ? <span className="text-[11px] text-ink-500">Read {timeAgo(readAt)}</span> : null}
      </div>

      <article className="card overflow-hidden">
        <div className="border-b border-white/10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip border-white/10 bg-white/5 text-ink-200">{alert.topicName}</span>
            <span className={cn("chip", DIRECTION_STYLE[alert.direction])}>{DIRECTION_LABEL[alert.direction]}</span>
            <span className={cn("chip", impact.className)}>{impact.label}</span>
            <span className="chip border-white/10 bg-white/5 text-ink-300">{EVENT_LABELS[alert.eventType] ?? "Market update"}</span>
          </div>

          <h1 className="mt-4 text-2xl leading-tight font-bold tracking-tight text-ink-50 sm:text-[28px]">{alert.title}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-400">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDate(alert.createdAt, timezone)}
            </span>
            <span>Source: {alert.news.source}</span>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          <section>
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-ink-400 uppercase">
              <Info className="h-3.5 w-3.5" aria-hidden="true" /> What happened
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-ink-200">{alert.body}</p>
            {alert.news.summary ? (
              <blockquote className="mt-3 border-l-2 border-white/15 pl-3.5 text-sm leading-relaxed text-ink-400">
                {alert.news.summary}
              </blockquote>
            ) : null}
          </section>

          <section className="rounded-2xl border border-gold-400/25 bg-gold-400/[0.06] p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-gold-300 uppercase">
              <Target className="h-3.5 w-3.5" aria-hidden="true" /> What to consider
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-ink-100">{alert.action}</p>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
              This is an automated, rules-based information brief — not personalised investment advice. Verify with your own research or a
              SEBI-registered adviser before acting.
            </p>
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-ink-400 uppercase">
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" /> Impact score
            </h2>
            <div className="mt-3 flex items-center gap-4">
              <span className="text-3xl font-bold tracking-tight text-ink-50 tabular-nums">{alert.impactScore}</span>
              <div className="flex-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      alert.impactLevel === "high" ? "bg-gold-400" : alert.impactLevel === "medium" ? "bg-info" : "bg-ink-400",
                    )}
                    style={{ width: `${scoreWidth}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] tracking-wide text-ink-500 uppercase">
                  <span>Low</span>
                  <span>Medium</span>
                  <span>High</span>
                </div>
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-400">
              Score combines the event weight ({EVENT_LABELS[alert.eventType] ?? "market update"}), the direction and size of the move, and how
              specifically the headline names the affected assets. High = 62+, Medium = 38–61, Low = below 38.
            </p>
          </section>
        </div>
      </article>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink-100">Affected assets</h2>
          <Link href="/watchlist" className="text-xs font-semibold text-gold-300 hover:text-gold-200">
            Manage watchlist →
          </Link>
        </div>
        {alert.affected.length === 0 ? (
          <p className="mt-3 text-sm text-ink-400">No specific affected assets were flagged for this story.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {alert.affected.map((asset) => {
              const topic = topicById.get(asset.topicId);
              const isPrimary = asset.topicId === alert.topicId;
              return (
                <li key={`${asset.topicId}-${asset.direction}`} className="rounded-xl border border-white/10 bg-ink-950/50 p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/watchlist"
                      className="text-sm font-semibold text-ink-50 underline-offset-2 hover:text-gold-300 hover:underline"
                    >
                      {topic?.name ?? asset.topicId}
                    </Link>
                    {isPrimary ? <span className="chip border-white/10 bg-white/5 text-[10px] text-ink-400">Primary topic</span> : null}
                    <span className={cn("ml-auto chip", DIRECTION_STYLE[asset.direction])}>{DIRECTION_LABEL[asset.direction]}</span>
                    <span
                      className={cn(
                        "chip border-white/10 bg-white/5 text-[10px] uppercase",
                        STRENGTH_STYLE[asset.strength],
                      )}
                    >
                      {asset.strength} conviction
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-400">{asset.reason}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <a
          href={alert.news.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold-300 hover:text-gold-200"
        >
          Read the original report <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
        <Link href="/dashboard" className="btn-ghost btn-sm">
          Back to all alerts
        </Link>
      </div>
    </div>
  );
}
