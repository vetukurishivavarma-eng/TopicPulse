import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import type { AlertDto } from "@/lib/types";
import { cn, impactMeta, timeAgo } from "@/lib/format";

const DIRECTION_STYLE = {
  bullish: "border-up/30 bg-up/10 text-up",
  bearish: "border-down/30 bg-down/10 text-down",
  neutral: "border-white/10 bg-white/5 text-ink-200",
} as const;

const DIRECTION_LABEL = { bullish: "Bullish", bearish: "Bearish", neutral: "Neutral" } as const;

export function AlertCard({
  alert,
  onMarkRead,
  compact = false,
}: {
  alert: AlertDto;
  onMarkRead?: (id: string) => void;
  compact?: boolean;
}) {
  const unread = alert.readAt === null;
  return (
    <article
      className={cn(
        "card card-hover relative overflow-hidden",
        unread ? "border-gold-400/25 bg-ink-900/80" : "opacity-90",
      )}
    >
      {unread ? <span className="absolute top-0 left-0 h-full w-[3px] bg-gold-400" aria-hidden="true" /> : null}
      <div className={cn("flex flex-col gap-3", compact ? "p-4" : "p-4 sm:p-5")}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip border-white/10 bg-white/5 text-ink-200">{alert.topicName}</span>
          <span className={cn("chip", DIRECTION_STYLE[alert.direction])}>{DIRECTION_LABEL[alert.direction]}</span>
          <span className={cn("chip", impactMeta[alert.impactLevel].className)}>{impactMeta[alert.impactLevel].label}</span>
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-ink-400">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {timeAgo(alert.createdAt)}
          </span>
        </div>

        <Link href={`/alerts/${alert.id}`} className="group block">
          <h3 className="text-[15px] leading-snug font-semibold text-ink-50 group-hover:text-gold-300 sm:text-base">
            {alert.title}
          </h3>
          {!compact ? <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-300">{alert.body}</p> : null}
        </Link>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-[11px] text-ink-400">
            <span className="font-semibold text-ink-200">Impact {alert.impactScore}</span>
            {alert.affected.length > 0 ? <span>{alert.affected.length} affected asset{alert.affected.length > 1 ? "s" : ""}</span> : null}
          </div>
          <div className="flex items-center gap-2">
            {unread && onMarkRead ? (
              <button
                type="button"
                onClick={() => onMarkRead(alert.id)}
                className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-300 transition hover:bg-white/5 hover:text-gold-300"
              >
                Mark read
              </button>
            ) : null}
            <Link
              href={`/alerts/${alert.id}`}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-gold-300 transition hover:bg-gold-400/10"
            >
              Brief <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
