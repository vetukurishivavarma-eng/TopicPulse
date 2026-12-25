import type Database from "better-sqlite3";
import { catalog, topicById } from "../catalog";
import { hashPassword } from "../auth/password";
import { randomId, titleFingerprint } from "../crypto";
import { analyzeNews, draftAlerts } from "../impact";

export const DEMO_EMAIL = "demo@topicpulse.app";
export const DEMO_PASSWORD = "DemoPass!2026";

interface DemoQuote {
  topicId: string;
  price: number;
  changePct: number;
}

const DEMO_QUOTES: DemoQuote[] = [
  { topicId: "gold", price: 4112.4, changePct: 0.84 },
  { topicId: "silver", price: 52.18, changePct: 1.62 },
  { topicId: "crude-oil", price: 68.42, changePct: 2.95 },
  { topicId: "nifty-50", price: 26485.3, changePct: 0.62 },
  { topicId: "bank-nifty", price: 59870.1, changePct: 0.88 },
  { topicId: "sensex", price: 86940.55, changePct: 0.71 },
  { topicId: "rupee", price: 89.42, changePct: 0.12 },
  { topicId: "reliance", price: 1542.6, changePct: 0.48 },
  { topicId: "ongc", price: 262.35, changePct: 1.36 },
  { topicId: "tcs", price: 3984.2, changePct: 1.12 },
  { topicId: "infosys", price: 1826.4, changePct: 0.95 },
  { topicId: "hdfcbank", price: 1978.55, changePct: 1.84 },
  { topicId: "icicibank", price: 1412.3, changePct: 1.52 },
  { topicId: "sbin", price: 868.2, changePct: 1.05 },
  { topicId: "itc", price: 424.8, changePct: -0.32 },
  { topicId: "larsen", price: 3762.1, changePct: 0.38 },
  { topicId: "titan", price: 3632.9, changePct: 2.65 },
  { topicId: "kalyan", price: 724.35, changePct: 3.1 },
  { topicId: "maruti", price: 12852.0, changePct: -0.64 },
  { topicId: "asianpaint", price: 2564.4, changePct: -1.38 },
];

interface DemoNews {
  title: string;
  summary: string;
  minutesAgo: number;
}

const DEMO_NEWS: DemoNews[] = [
  {
    title: "Gold hits record high as Fed rate-cut bets build; silver follows",
    summary:
      "Spot gold jumped to a fresh all-time high as traders priced in a higher probability of a Fed rate cut next quarter, with central-bank buying adding support. Silver also advanced in line with the yellow metal.",
    minutesAgo: 190,
  },
  {
    title: "RBI holds repo rate, signals inflation watch",
    summary:
      "The Monetary Policy Committee kept the repo rate unchanged and retained a neutral stance, flagging sticky food inflation as the key risk to the outlook while keeping growth projections intact.",
    minutesAgo: 128,
  },
  {
    title: "Crude oil jumps 3% on OPEC+ supply cut; ONGC, Asian Paints in focus",
    summary:
      "Brent crude rose after OPEC+ members agreed to deepen output cuts, lifting upstream producers while raising input-cost concerns for paint makers and auto companies.",
    minutesAgo: 86,
  },
  {
    title: "Rupee slips to fresh low against dollar; IT stocks TCS, Infosys may benefit",
    summary:
      "The rupee weakened past its previous closing low as foreign outflows continued, while exporters TCS and Infosys are seen gaining from a softer currency.",
    minutesAgo: 54,
  },
  {
    title: "Titan Q3 profit rises 12%, beats estimates; margin expands",
    summary:
      "Titan Company reported a 12% year-on-year rise in consolidated net profit for Q3, ahead of Street estimates, helped by strong jewellery demand and a better product mix.",
    minutesAgo: 38,
  },
  {
    title: "HDFC Bank Q3 net profit up 14%, asset quality stable",
    summary:
      "HDFC Bank posted a 14% rise in third-quarter net profit with gross NPA ratio steady and credit growth holding up, giving investors comfort on earnings visibility.",
    minutesAgo: 25,
  },
  {
    title: "Nifty ends at record high led by banking stocks; HDFC Bank, ICICI Bank rally",
    summary:
      "The Nifty 50 closed at an all-time high as banking heavyweights HDFC Bank and ICICI Bank rallied, with foreign investors turning net buyers in the cash market.",
    minutesAgo: 11,
  },
  {
    title: "Government raises import duty on gold; jewellers brace for demand hit",
    summary:
      "The government increased the basic customs duty on gold imports, a move expected to raise landed costs for jewellers and soften retail demand during the festive season.",
    minutesAgo: 3,
  },
];

function buildSparkline(prevClose: number, price: number, seed: number): number[] {
  const points: number[] = [];
  const count = 24;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const drift = prevClose + (price - prevClose) * t;
    const noise = Math.sin(seed * 1.7 + i * 0.9) * 0.0032 + Math.cos(seed * 0.6 + i * 1.9) * 0.0016;
    const value = i === count - 1 ? price : drift * (1 + noise);
    points.push(Math.round(value * 100) / 100);
  }
  return points;
}

export function seedIfEmpty(sqlite: Database.Database): boolean {
  const existingSeed = sqlite.prepare("SELECT value FROM kv WHERE key = 'seeded'").get() as { value: string } | undefined;
  if (existingSeed) return false;

  const existingUser = sqlite.prepare("SELECT id FROM users WHERE email = ?").get(DEMO_EMAIL) as { id: string } | undefined;
  if (existingUser) {
    sqlite
      .prepare("INSERT INTO kv (key, value, updated_at) VALUES ('seeded', ?, ?) ON CONFLICT(key) DO NOTHING")
      .run(new Date().toISOString(), Date.now());
    return false;
  }

  const now = Date.now();
  const nowSeconds = now;

  const tx = sqlite.transaction(() => {
    const insertQuote = sqlite.prepare(`
      INSERT INTO market_quotes (symbol, topic_id, name, price, prev_close, change_pct, currency, unit, source, sparkline, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'demo', ?, ?)
      ON CONFLICT(symbol) DO NOTHING
    `);
    DEMO_QUOTES.forEach((q, index) => {
      const topic = topicById.get(q.topicId);
      if (!topic?.symbol) return;
      const prevClose = Math.round((q.price / (1 + q.changePct / 100)) * 100) / 100;
      insertQuote.run(
        topic.symbol,
        topic.id,
        topic.name,
        q.price,
        prevClose,
        q.changePct,
        topic.currency ?? "INR",
        topic.unit ?? null,
        JSON.stringify(buildSparkline(prevClose, q.price, index + 1)),
        now,
      );
    });

    const userId = randomId();
    sqlite
      .prepare(
        `INSERT INTO users (id, email, password_hash, name, timezone, plan, plan_status, plan_renews_at,
          notify_push, notify_email, notify_inapp, min_impact, onboarded, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'Asia/Kolkata', 'pro', 'active', ?, 1, 1, 1, 'medium', 1, ?, ?)`,
      )
      .run(userId, DEMO_EMAIL, hashPassword(DEMO_PASSWORD), "Aarav Sharma", now + 21 * 24 * 3600 * 1000, now, now);

    const insertWatch = sqlite.prepare("INSERT OR IGNORE INTO watchlist_items (user_id, topic_id, created_at) VALUES (?, ?, ?)");
    const watched = ["gold", "silver", "crude-oil", "nifty-50", "rbi-policy", "rupee", "titan", "tcs", "hdfcbank", "ongc"];
    for (const topicId of watched) {
      if (topicById.has(topicId)) insertWatch.run(userId, topicId, now);
    }

    const insertHolding = sqlite.prepare(
      "INSERT INTO holdings (id, user_id, topic_id, quantity, avg_price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    const holdings: Array<[string, number, number]> = [
      ["titan", 25, 4520],
      ["hdfcbank", 15, 890],
      ["tcs", 12, 2605],
      ["ongc", 120, 204],
    ];
    for (const [topicId, quantity, avgPrice] of holdings) {
      insertHolding.run(randomId(), userId, topicId, quantity, avgPrice, now, now);
    }

    const insertKeyword = sqlite.prepare("INSERT OR IGNORE INTO user_keywords (id, user_id, keyword, created_at) VALUES (?, ?, ?, ?)");
    insertKeyword.run(randomId(), userId, "gold", now);
    insertKeyword.run(randomId(), userId, "fed", now);

    const insertNews = sqlite.prepare(`
      INSERT OR IGNORE INTO news_items (id, fingerprint, source, title, url, summary, published_at, fetched_at, topics,
        event_type, direction, impact_score, impact_level, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertAlert = sqlite.prepare(`
      INSERT INTO alerts (id, news_id, topic_id, title, body, action, direction, impact_score, impact_level, affected, event_type, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertUserAlert = sqlite.prepare(`
      INSERT OR IGNORE INTO user_alerts (id, user_id, alert_id, visible_at, read_at, delivered_push, delivered_email, created_at)
      VALUES (?, ?, ?, ?, ?, 1, 1, ?)
    `);

    let seededAlerts = 0;
    for (const item of DEMO_NEWS) {
      const createdAt = now - item.minutesAgo * 60_000;
      const publishedAt = createdAt - 4 * 60_000;
      const intel = analyzeNews(item.title, item.summary);
      const drafts = draftAlerts(intel, item.title, item.summary);
      if (drafts.length === 0) continue;
      const newsId = randomId();
      const topics = Array.from(new Set([...intel.topics, ...intel.primaryTopics]));
      const url = `https://news.google.com/search?q=${encodeURIComponent(item.title)}&hl=en-IN&gl=IN&ceid=IN:en`;
      insertNews.run(
        newsId,
        titleFingerprint(item.title),
        "TopicPulse Demo",
        item.title,
        url,
        item.summary,
        publishedAt,
        createdAt,
        JSON.stringify(topics),
        intel.event,
        intel.direction,
        intel.score,
        intel.level,
        createdAt,
      );
      for (const draft of drafts) {
        const alertId = randomId();
        insertAlert.run(
          alertId,
          newsId,
          draft.topicId,
          draft.title,
          draft.body,
          draft.action,
          draft.direction,
          draft.impactScore,
          draft.impactLevel,
          JSON.stringify(draft.affected),
          draft.eventType,
          createdAt,
        );
        const readAt = seededAlerts < 3 ? createdAt + 15 * 60_000 : null;
        insertUserAlert.run(randomId(), userId, alertId, createdAt, readAt, createdAt);
        seededAlerts += 1;
      }
    }

    sqlite
      .prepare("INSERT INTO kv (key, value, updated_at) VALUES ('seeded', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
      .run(new Date(nowSeconds).toISOString(), now);
  });

  tx();
  return true;
}
