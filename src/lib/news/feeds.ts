import { XMLParser } from "fast-xml-parser";
import { decodeEntities, stripHtml } from "../crypto";

export interface FeedItem {
  title: string;
  url: string;
  summary: string;
  source: string;
  publishedAt: number;
}

interface FeedSource {
  name: string;
  url: string;
  kind: "google" | "direct";
}

const googleNews = (query: string) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;

export const FEEDS: FeedSource[] = [
  { name: "Google News", url: googleNews("gold price India"), kind: "google" },
  { name: "Google News", url: googleNews("silver price India"), kind: "google" },
  { name: "Google News", url: googleNews("crude oil price India Brent WTI"), kind: "google" },
  { name: "Google News", url: googleNews("Nifty Sensex stock market"), kind: "google" },
  { name: "Google News", url: googleNews("RBI repo rate monetary policy"), kind: "google" },
  { name: "Google News", url: googleNews("rupee dollar exchange rate"), kind: "google" },
  { name: "Google News", url: googleNews("Reliance Industries ONGC shares"), kind: "google" },
  { name: "Google News", url: googleNews("TCS Infosys shares"), kind: "google" },
  { name: "Google News", url: googleNews("HDFC Bank ICICI Bank State Bank of India shares"), kind: "google" },
  { name: "Google News", url: googleNews("Titan Company Kalyan Jewellers shares"), kind: "google" },
  { name: "Google News", url: googleNews("Maruti Suzuki Asian Paints shares"), kind: "google" },
  { name: "Google News", url: googleNews("ITC Larsen Toubro shares"), kind: "google" },
  { name: "ET Markets", url: "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms", kind: "direct" },
  { name: "LiveMint Markets", url: "https://www.livemint.com/rss/markets", kind: "direct" },
  { name: "Business Standard", url: "https://www.business-standard.com/rss/markets-106.rss", kind: "direct" },
];

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  trimValues: true,
  processEntities: true,
});

const MAX_AGE_MS = 48 * 3600 * 1000;
const MAX_PER_FEED = 10;

function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record["#text"] === "string") return record["#text"];
    if (typeof record["@_href"] === "string") return record["@_href"];
  }
  return "";
}

function extractItems(parsed: unknown): unknown[] {
  const doc = parsed as Record<string, unknown>;
  const rss = doc?.rss as Record<string, unknown> | undefined;
  const channel = (rss?.channel ?? doc?.channel) as Record<string, unknown> | undefined;
  const raw = channel?.item ?? (doc?.["rdf:RDF"] as Record<string, unknown> | undefined)?.item;
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

function normalizeUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function fetchFeed(source: FeedSource): Promise<FeedItem[]> {
  const response = await fetch(source.url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; TopicPulseBot/1.0; +https://topicpulse.app)",
      Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5",
    },
    signal: AbortSignal.timeout(9000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const xml = await response.text();
  const parsed = parser.parse(xml);
  const items = extractItems(parsed);
  const now = Date.now();
  const output: FeedItem[] = [];

  for (const raw of items.slice(0, MAX_PER_FEED * 2)) {
    const item = raw as Record<string, unknown>;
    let title = decodeEntities(stripHtml(textOf(item.title))).trim();
    if (!title) continue;
    let sourceName = source.name;

    if (source.kind === "google") {
      const suffixIndex = title.lastIndexOf(" - ");
      if (suffixIndex > 20) {
        sourceName = title.slice(suffixIndex + 3).trim();
        title = title.slice(0, suffixIndex).trim();
      }
    }
    if (title.length < 15) continue;

    const link = normalizeUrl(textOf(item.link) || textOf(item.guid));
    if (!link) continue;

    const publishedRaw = textOf(item.pubDate) || textOf(item.published) || textOf(item.updated);
    let publishedAt = publishedRaw ? new Date(publishedRaw).getTime() : now;
    if (!Number.isFinite(publishedAt)) publishedAt = now;
    if (publishedAt > now + 3600_000) publishedAt = now;
    if (now - publishedAt > MAX_AGE_MS) continue;

    const summary =
      source.kind === "direct" ? stripHtml(textOf(item.description)).slice(0, 500) : "";

    if (output.length >= MAX_PER_FEED) break;
    output.push({ title: title.slice(0, 240), url: link, summary, source: sourceName.slice(0, 60) || source.name, publishedAt });
  }
  return output;
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}

export async function fetchAllFeeds(): Promise<{ items: FeedItem[]; feedsOk: number; feedsFailed: number }> {
  let feedsOk = 0;
  let feedsFailed = 0;
  const lists = await mapWithConcurrency(FEEDS, 4, async (source) => {
    try {
      const items = await fetchFeed(source);
      feedsOk += 1;
      return items;
    } catch {
      feedsFailed += 1;
      return [] as FeedItem[];
    }
  });

  const seen = new Set<string>();
  const merged: FeedItem[] = [];
  for (const list of lists) {
    for (const item of list) {
      const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }
  merged.sort((a, b) => b.publishedAt - a.publishedAt);
  return { items: merged.slice(0, 120), feedsOk, feedsFailed };
}
