import type { QuoteDto } from "@/lib/types";
import { formatMoney, formatPct } from "@/lib/format";

const TICKER_IDS = [
  "gold",
  "silver",
  "crude-oil",
  "nifty-50",
  "bank-nifty",
  "sensex",
  "rupee",
  "reliance",
  "tcs",
  "hdfcbank",
  "itc",
  "infosys",
];

export function LandingTicker({ quotes }: { quotes: Record<string, QuoteDto> }) {
  const items = TICKER_IDS.map((id) => quotes[id]).filter((q): q is QuoteDto => Boolean(q));
  if (items.length === 0) return null;
  const doubled = [...items, ...items];
  return (
    <div className="relative overflow-hidden border-y border-white/10 bg-ink-900/60 py-3">
      <div className="ticker-track flex w-max items-center gap-8 px-4">
        {doubled.map((quote, index) => {
          const up = quote.changePct >= 0;
          return (
            <span key={`${quote.topicId}-${index}`} className="flex items-center gap-2 text-xs whitespace-nowrap">
              <span className="font-semibold text-ink-100">{quote.name}</span>
              <span className="tabular-nums text-ink-300">{formatMoney(quote.price, quote.currency)}</span>
              <span className={`tabular-nums font-semibold ${up ? "text-up" : "text-down"}`}>{formatPct(quote.changePct)}</span>
            </span>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-ink-950 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-ink-950 to-transparent" />
    </div>
  );
}
