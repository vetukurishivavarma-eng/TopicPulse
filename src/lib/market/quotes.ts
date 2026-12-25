import { catalog, type TopicDef } from "../catalog";
import { getSqlite } from "../db";
import type { QuoteDto } from "../types";

const YAHOO_CHART = "https://query1.finance.yahoo.com/v8/finance/chart/";

interface QuoteUpdate {
  symbol: string;
  topicId: string;
  name: string;
  price: number;
  prevClose: number;
  changePct: number;
  currency: string;
  unit: string | null;
  sparkline: number[];
  source: string;
  updatedAt: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function fetchYahooQuote(topic: TopicDef): Promise<QuoteUpdate | null> {
  if (!topic.symbol) return null;
  const url = `${YAHOO_CHART}${encodeURIComponent(topic.symbol)}?range=1d&interval=15m`;
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Accept: "application/json,text/plain,*/*",
      },
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketChangePercent?: number;
          };
          indicators?: { quote?: Array<{ close?: Array<number | null> }> };
        }>;
      };
    };
    const result = json.chart?.result?.[0];
    const meta = result?.meta;
    if (!meta) return null;
    const closes = (result?.indicators?.quote?.[0]?.close ?? []).filter(
      (value): value is number => typeof value === "number" && Number.isFinite(value),
    );
    const price = typeof meta.regularMarketPrice === "number" && meta.regularMarketPrice > 0
      ? meta.regularMarketPrice
      : closes[closes.length - 1];
    if (!price || !Number.isFinite(price)) return null;
    const marketChange = meta.regularMarketChangePercent;
    let changePct: number;
    let prevClose: number;
    if (typeof marketChange === "number" && Number.isFinite(marketChange)) {
      changePct = round2(marketChange);
      prevClose = changePct > -100 ? price / (1 + changePct / 100) : price;
    } else {
      const reference =
        typeof meta.chartPreviousClose === "number" && meta.chartPreviousClose > 0
          ? meta.chartPreviousClose
          : typeof meta.previousClose === "number" && meta.previousClose > 0
            ? meta.previousClose
            : price;
      prevClose = reference;
      changePct = reference > 0 ? round2(((price - reference) / reference) * 100) : 0;
    }
    if (!Number.isFinite(prevClose) || prevClose <= 0) prevClose = price;
    const sparkline = closes.length > 0 ? closes.slice(-24).map(round2) : [round2(price)];
    return {
      symbol: topic.symbol,
      topicId: topic.id,
      name: topic.name,
      price: round2(price),
      prevClose: round2(prevClose),
      changePct,
      currency: topic.currency ?? "INR",
      unit: topic.unit ?? null,
      sparkline,
      source: "yahoo",
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function refreshQuotes(): Promise<{ updated: number; failed: number }> {
  const topics = catalog.filter((topic) => topic.symbol);
  let updated = 0;
  let failed = 0;
  let cursor = 0;
  const sqlite = getSqlite();
  const upsert = sqlite.prepare(`
    INSERT INTO market_quotes (symbol, topic_id, name, price, prev_close, change_pct, currency, unit, source, sparkline, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(symbol) DO UPDATE SET
      name = excluded.name, price = excluded.price, prev_close = excluded.prev_close, change_pct = excluded.change_pct,
      currency = excluded.currency, unit = excluded.unit, source = excluded.source, sparkline = excluded.sparkline,
      updated_at = excluded.updated_at
  `);

  const runners = Array.from({ length: Math.min(3, topics.length) }, async () => {
    while (cursor < topics.length) {
      const index = cursor;
      cursor += 1;
      const quote = await fetchYahooQuote(topics[index]);
      if (!quote) {
        failed += 1;
        continue;
      }
      upsert.run(
        quote.symbol,
        quote.topicId,
        quote.name,
        quote.price,
        quote.prevClose,
        quote.changePct,
        quote.currency,
        quote.unit,
        quote.source,
        JSON.stringify(quote.sparkline),
        quote.updatedAt,
      );
      updated += 1;
    }
  });
  await Promise.all(runners);
  return { updated, failed };
}

export function getQuotesByTopic(): Record<string, QuoteDto> {
  const rows = getSqlite().prepare("SELECT * FROM market_quotes").all() as Array<{
    topic_id: string;
    symbol: string;
    name: string;
    price: number;
    prev_close: number;
    change_pct: number;
    currency: string;
    unit: string | null;
    source: string;
    sparkline: string;
    updated_at: number;
  }>;
  const map: Record<string, QuoteDto> = {};
  for (const row of rows) {
    let sparkline: number[] = [];
    try {
      const parsed = JSON.parse(row.sparkline);
      if (Array.isArray(parsed)) sparkline = parsed.filter((n) => typeof n === "number");
    } catch {
      sparkline = [];
    }
    map[row.topic_id] = {
      topicId: row.topic_id,
      symbol: row.symbol,
      name: row.name,
      price: row.price,
      prevClose: row.prev_close,
      changePct: row.change_pct,
      currency: row.currency,
      unit: row.unit ?? "",
      sparkline,
      source: row.source,
      updatedAt: row.updated_at,
    };
  }
  return map;
}
