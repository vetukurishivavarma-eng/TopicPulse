"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, Briefcase, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { api, errorMessage } from "@/lib/client";
import { cn, formatDate, formatMoney, formatPct, pnlTone } from "@/lib/format";
import type { Direction, ImpactLevel, PlanId } from "@/lib/types";

interface HoldingSignal {
  alertId: string;
  direction: Direction;
  strength: ImpactLevel;
  reason: string;
  createdAt: number;
  impactLevel: ImpactLevel;
}

interface HoldingView {
  id: string;
  topicId: string;
  quantity: number;
  avgPrice: number;
  createdAt: number;
  name: string;
  symbol: string | null;
  sector: string | null;
  currentPrice: number;
  quoteChangePct: number;
  quoteCurrency: string;
  invested: number;
  currentValue: number;
  pnl: number;
  pnlPct: number;
  hasLiveQuote: boolean;
  signal: HoldingSignal | null;
}

interface HoldingsResponse {
  items: HoldingView[];
  summary: { invested: number; currentValue: number; pnl: number; pnlPct: number; count: number };
  usage: { topics: number; holdings: number; keywords: number };
  limit: number;
  currency: string;
}

interface StockOption {
  id: string;
  name: string;
  symbol: string | null;
}

const SIGNAL_STYLE: Record<Direction, string> = {
  bullish: "border-up/30 bg-up/10 text-up",
  bearish: "border-down/30 bg-down/10 text-down",
  neutral: "border-white/10 bg-white/5 text-ink-200",
};

const SIGNAL_LABEL: Record<Direction, string> = { bullish: "Bullish signal", bearish: "Bearish signal", neutral: "Neutral signal" };

export function HoldingsClient({
  plan,
  stocks,
}: {
  plan: PlanId;
  stocks: StockOption[];
}) {
  const [data, setData] = useState<HoldingsResponse | null>(null);
  const [loading, setLoading] = useState(plan !== "free");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [topicId, setTopicId] = useState(stocks[0]?.id ?? "");
  const [quantity, setQuantity] = useState("");
  const [avgPrice, setAvgPrice] = useState("");
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editAvg, setEditAvg] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api<HoldingsResponse>("/api/holdings");
      setData(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (plan !== "free") void load();
  }, [plan, load]);

  if (plan === "free") {
    return <Paywall />;
  }

  async function addHolding(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const qty = Number(quantity);
    const avg = Number(avgPrice);
    if (!topicId) {
      setError("Choose a stock from the list.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError("Quantity must be a positive number.");
      return;
    }
    if (!Number.isFinite(avg) || avg <= 0) {
      setError("Average price must be a positive number.");
      return;
    }
    setAdding(true);
    try {
      await api("/api/holdings", { body: { topicId, quantity: qty, avgPrice: avg } });
      setQuantity("");
      setAvgPrice("");
      setNotice("Holding added. Relevant alerts have been backfilled into your feed.");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  function startEdit(item: HoldingView) {
    setEditingId(item.id);
    setEditQty(String(item.quantity));
    setEditAvg(String(item.avgPrice));
    setError(null);
    setNotice(null);
  }

  async function saveEdit(item: HoldingView) {
    const qty = Number(editQty);
    const avg = Number(editAvg);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(avg) || avg <= 0) {
      setError("Quantity and average price must be positive numbers.");
      return;
    }
    setSavingId(item.id);
    setError(null);
    try {
      await api(`/api/holdings/${item.id}`, { method: "PATCH", body: { quantity: qty, avgPrice: avg } });
      setEditingId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  }

  async function removeHolding(item: HoldingView) {
    if (!window.confirm(`Remove ${item.name} from your holdings?`)) return;
    setSavingId(item.id);
    setError(null);
    try {
      await api(`/api/holdings/${item.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  }

  const atLimit = data ? data.usage.holdings >= data.limit : false;

  return (
    <div className="space-y-6">
      <div>
        <p className="section-title">Holdings</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-50 sm:text-3xl">How the news hits your portfolio</h1>
        <p className="mt-1 text-sm text-ink-400">
          Add your positions and TopicPulse flags the latest signal for each stock — with a link to the underlying brief.
        </p>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-down/25 bg-down/10 px-3.5 py-2.5 text-sm text-down">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-xl border border-up/25 bg-up/10 px-3.5 py-2.5 text-sm text-up">{notice}</p>
      ) : null}

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="skeleton h-24" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard label="Invested" value={formatMoney(data.summary.invested)} />
            <SummaryCard label="Current value" value={formatMoney(data.summary.currentValue)} />
            <SummaryCard
              label="Total P&L"
              value={`${data.summary.pnl >= 0 ? "+" : "−"}${formatMoney(Math.abs(data.summary.pnl))}`}
              sub={formatPct(data.summary.pnlPct)}
              tone={data.summary.pnl >= 0 ? "text-up" : "text-down"}
            />
            <SummaryCard label="Positions" value={`${data.summary.count} / ${data.limit}`} />
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="space-y-3 order-2 lg:order-1">
              {data.items.length === 0 ? (
                <div className="card p-8 text-center">
                  <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 text-gold-300">
                    <Briefcase className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-base font-semibold text-ink-50">No holdings yet</h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-ink-400">
                    Add a stock on the right. We will immediately check the last 24 hours of alerts for anything that affects it.
                  </p>
                </div>
              ) : (
                data.items.map((item) => {
                  const editing = editingId === item.id;
                  const busy = savingId === item.id;
                  return (
                    <article key={item.id} className="card p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-semibold text-ink-50">{item.name}</h2>
                            <span className="chip border-white/10 bg-white/5 text-[10px] text-ink-400">{item.symbol ?? item.topicId}</span>
                            {item.sector ? <span className="text-[11px] text-ink-500">{item.sector}</span> : null}
                          </div>
                          <p className="mt-1 text-[11px] text-ink-500">
                            {item.hasLiveQuote ? "Live quote" : "Quote unavailable — using your average price"} ·{" "}
                            {formatDate(item.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {!editing ? (
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-300 transition hover:bg-white/5 hover:text-ink-50"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" /> Edit
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => void removeHolding(item)}
                            disabled={busy}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-400 transition hover:bg-down/10 hover:text-down disabled:opacity-50"
                          >
                            {busy ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3 w-3" aria-hidden="true" />}
                            Remove
                          </button>
                        </div>
                      </div>

                      {editing ? (
                        <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-white/10 bg-ink-950/50 p-3.5">
                          <div className="w-28">
                            <label className="label" htmlFor={`qty-${item.id}`}>Quantity</label>
                            <input
                              id={`qty-${item.id}`}
                              type="number"
                              step="any"
                              min="0"
                              value={editQty}
                              onChange={(event) => setEditQty(event.target.value)}
                              className="input"
                            />
                          </div>
                          <div className="w-32">
                            <label className="label" htmlFor={`avg-${item.id}`}>Avg price</label>
                            <input
                              id={`avg-${item.id}`}
                              type="number"
                              step="any"
                              min="0"
                              value={editAvg}
                              onChange={(event) => setEditAvg(event.target.value)}
                              className="input"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => void saveEdit(item)} disabled={busy} className="btn-primary btn-sm">
                              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                              Save
                            </button>
                            <button type="button" onClick={() => setEditingId(null)} disabled={busy} className="btn-ghost btn-sm">
                              <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                          <Metric label="Qty" value={item.quantity.toLocaleString("en-IN")} />
                          <Metric
                            label="Avg price"
                            value={formatMoney(item.avgPrice)}
                            sub={`LTP ${formatMoney(item.currentPrice)} (${formatPct(item.quoteChangePct)})`}
                          />
                          <Metric label="Current value" value={formatMoney(item.currentValue)} />
                          <Metric
                            label="P&L"
                            value={`${item.pnl >= 0 ? "+" : "−"}${formatMoney(Math.abs(item.pnl))}`}
                            sub={formatPct(item.pnlPct)}
                            className={pnlTone(item.pnl)}
                          />
                        </div>
                      )}

                      {item.signal ? (
                        <Link
                          href={`/alerts/${item.signal.alertId}`}
                          className="mt-4 flex items-start gap-3 rounded-xl border border-white/10 bg-ink-950/50 p-3 transition hover:border-gold-400/30"
                        >
                          <span className={cn("chip mt-0.5 shrink-0", SIGNAL_STYLE[item.signal.direction])}>
                            {SIGNAL_LABEL[item.signal.direction]}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs leading-relaxed text-ink-300">
                              <span className="font-semibold text-ink-100">Latest signal:</span> {item.signal.reason}
                            </p>
                            <p className="mt-1 text-[11px] text-ink-500">
                              {formatDate(item.signal.createdAt)} · {item.signal.strength} strength · view brief
                            </p>
                          </div>
                          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
                        </Link>
                      ) : (
                        <p className="mt-4 rounded-xl border border-dashed border-white/10 px-3 py-2.5 text-xs text-ink-500">
                          No matching signal in the last 48 hours for this position.
                        </p>
                      )}
                    </article>
                  );
                })
              )}
            </section>

            <aside className="order-1 h-fit lg:order-2 lg:sticky lg:top-6">
              <form onSubmit={addHolding} className="card space-y-4 p-5">
                <div>
                  <h2 className="text-sm font-semibold text-ink-100">Add a holding</h2>
                  <p className="mt-1 text-xs text-ink-400">
                    {data.usage.holdings} of {data.limit} positions used on your plan.
                  </p>
                </div>
                <div>
                  <label htmlFor="holding-stock" className="label">Stock</label>
                  <select
                    id="holding-stock"
                    value={topicId}
                    onChange={(event) => setTopicId(event.target.value)}
                    className="input"
                    disabled={atLimit}
                  >
                    {stocks.map((stock) => (
                      <option key={stock.id} value={stock.id} className="bg-ink-900">
                        {stock.name} {stock.symbol ? `(${stock.symbol.replace(".NS", "")})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="holding-qty" className="label">Quantity</label>
                    <input
                      id="holding-qty"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      required
                      value={quantity}
                      onChange={(event) => setQuantity(event.target.value)}
                      className="input"
                      placeholder="25"
                      disabled={atLimit}
                    />
                  </div>
                  <div>
                    <label htmlFor="holding-avg" className="label">Avg price (₹)</label>
                    <input
                      id="holding-avg"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      required
                      value={avgPrice}
                      onChange={(event) => setAvgPrice(event.target.value)}
                      className="input"
                      placeholder="4520"
                      disabled={atLimit}
                    />
                  </div>
                </div>
                {atLimit ? (
                  <p className="rounded-xl border border-gold-400/25 bg-gold-400/[0.06] px-3 py-2.5 text-xs text-ink-300">
                    You have reached the limit of {data.limit} holdings.{" "}
                    {plan === "pro" ? (
                      <Link href="/pricing" className="font-semibold text-gold-300 hover:text-gold-200">Upgrade to Elite for 100 →</Link>
                    ) : (
                      "Remove one to add another."
                    )}
                  </p>
                ) : (
                  <button type="submit" disabled={adding} className="btn-primary w-full">
                    {adding ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                    {adding ? "Adding…" : "Add holding"}
                  </button>
                )}
                <p className="text-[11px] leading-relaxed text-ink-500">
                  Prices shown are indicative market quotes and may be delayed. Holdings are stored only to personalise your alerts and
                  portfolio view.
                </p>
              </form>
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <div className="card p-4">
      <p className="text-[11px] tracking-wider text-ink-400 uppercase">{label}</p>
      <p className={cn("mt-1 text-lg font-bold tracking-tight tabular-nums sm:text-xl", tone ?? "text-ink-50")}>{value}</p>
      {sub ? <p className={cn("text-xs font-semibold tabular-nums", tone ?? "text-ink-400")}>{sub}</p> : null}
    </div>
  );
}

function Metric({ label, value, sub, className }: { label: string; value: string; sub?: string; className?: string }) {
  return (
    <div>
      <p className="text-[10px] tracking-wider text-ink-500 uppercase">{label}</p>
      <p className={cn("mt-0.5 text-sm font-semibold tabular-nums", className ?? "text-ink-100")}>{value}</p>
      {sub ? <p className="mt-0.5 text-[11px] text-ink-500 tabular-nums">{sub}</p> : null}
    </div>
  );
}

function Paywall() {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="card overflow-hidden">
        <div className="border-b border-white/10 bg-gradient-to-br from-gold-400/10 to-transparent p-7">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-400/15 text-gold-300">
            <Briefcase className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink-50">Track how news hits your portfolio</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">
            Holdings tracking is part of Pro and Elite. Tell TopicPulse what you own and every alert shows whether it is a tailwind or a
            headwind for your stocks — with a direct link to the brief.
          </p>
        </div>
        <div className="space-y-5 p-7">
          <ul className="space-y-3 text-sm text-ink-200">
            {[
              "Up to 10 holdings on Pro, 100 on Elite",
              "Live P&L view with your average price",
              "Latest bullish / bearish signal per stock from the last 48 hours",
              "Alerts ranked for direct and indirect exposure to your positions",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Link href="/settings?plan=pro&checkout=1" className="btn-primary">
              Get Pro — ₹299/month
            </Link>
            <Link href="/pricing" className="btn-ghost">
              Compare plans
            </Link>
          </div>
          <p className="text-[11px] leading-relaxed text-ink-500">
            Educational portfolio view only. Not investment advice or a recommendation to buy or sell.
          </p>
        </div>
      </div>
    </div>
  );
}
