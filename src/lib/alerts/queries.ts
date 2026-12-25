import { getSqlite } from "../db";
import { catalog, topicById, type TopicDef } from "../catalog";
import type { AffectedAsset, AlertDto, Direction, EventType, ImpactLevel } from "../types";

export interface FeedQuery {
  filter: "all" | "unread" | "high" | "bullish" | "bearish";
  topic?: string;
  limit: number;
  before?: number;
}

interface RawAlertRow {
  id: string;
  topic_id: string;
  title: string;
  body: string;
  action: string;
  direction: Direction;
  impact_score: number;
  impact_level: ImpactLevel;
  affected: string;
  event_type: EventType;
  created_at: number;
  read_at: number | null;
  news_source: string;
  news_url: string;
  news_summary: string;
  news_published_at: number;
}

const SELECT_ALERT = `
  SELECT a.id, a.topic_id, a.title, a.body, a.action, a.direction, a.impact_score, a.impact_level, a.affected,
         a.event_type, a.created_at, ua.read_at,
         n.source AS news_source, n.url AS news_url, n.summary AS news_summary, n.published_at AS news_published_at
  FROM user_alerts ua
  JOIN alerts a ON a.id = ua.alert_id
  JOIN news_items n ON n.id = a.news_id
`;

function parseAffected(raw: string): AffectedAsset[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AffectedAsset[]) : [];
  } catch {
    return [];
  }
}

function mapAlert(row: RawAlertRow): AlertDto {
  const topic = topicById.get(row.topic_id);
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    action: row.action,
    topicId: row.topic_id,
    topicName: topic?.name ?? row.topic_id,
    topicKind: topic?.kind ?? "macro",
    direction: row.direction,
    impactScore: row.impact_score,
    impactLevel: row.impact_level,
    affected: parseAffected(row.affected),
    eventType: row.event_type,
    createdAt: row.created_at,
    readAt: row.read_at,
    news: {
      source: row.news_source,
      url: row.news_url,
      publishedAt: row.news_published_at,
      summary: row.news_summary,
    },
  };
}

export function getAlertsFeed(
  userId: string,
  query: FeedQuery,
): { items: AlertDto[]; unreadCount: number; nextBefore: number | null } {
  const sqlite = getSqlite();
  const now = Date.now();
  const where: string[] = ["ua.user_id = ?", "ua.visible_at <= ?"];
  const params: Array<string | number> = [userId, now];
  if (query.filter === "unread") where.push("ua.read_at IS NULL");
  if (query.filter === "high") where.push("a.impact_level = 'high'");
  if (query.filter === "bullish") where.push("a.direction = 'bullish'");
  if (query.filter === "bearish") where.push("a.direction = 'bearish'");
  if (query.topic) {
    where.push("a.topic_id = ?");
    params.push(query.topic);
  }
  if (query.before) {
    where.push("a.created_at < ?");
    params.push(query.before);
  }
  const rows = sqlite
    .prepare(`${SELECT_ALERT} WHERE ${where.join(" AND ")} ORDER BY a.created_at DESC, a.id DESC LIMIT ?`)
    .all(...params, query.limit) as RawAlertRow[];
  const unread = sqlite
    .prepare("SELECT COUNT(*) AS count FROM user_alerts WHERE user_id = ? AND visible_at <= ? AND read_at IS NULL")
    .get(userId, now) as { count: number };
  return {
    items: rows.map(mapAlert),
    unreadCount: unread.count,
    nextBefore: rows.length === query.limit ? rows[rows.length - 1].created_at : null,
  };
}

export function getAlertForUser(userId: string, alertId: string): AlertDto | null {
  const sqlite = getSqlite();
  const row = sqlite
    .prepare(`${SELECT_ALERT} WHERE ua.user_id = ? AND ua.alert_id = ? AND ua.visible_at <= ? LIMIT 1`)
    .get(userId, alertId, Date.now()) as RawAlertRow | undefined;
  return row ? mapAlert(row) : null;
}

export function getUnreadCount(userId: string): number {
  const row = getSqlite()
    .prepare("SELECT COUNT(*) AS count FROM user_alerts WHERE user_id = ? AND visible_at <= ? AND read_at IS NULL")
    .get(userId, Date.now()) as { count: number };
  return row.count;
}

export interface HoldingSignal {
  alertId: string;
  direction: Direction;
  strength: ImpactLevel;
  reason: string;
  createdAt: number;
  impactLevel: ImpactLevel;
}

export interface HoldingRow {
  id: string;
  topicId: string;
  quantity: number;
  avgPrice: number;
  createdAt: number;
}

export interface HoldingView extends HoldingRow {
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

export function getLatestSignalForTopic(userId: string, topicId: string, sinceMs: number): HoldingSignal | null {
  const sqlite = getSqlite();
  const rows = sqlite
    .prepare(
      `SELECT a.id, a.topic_id, a.direction, a.impact_level, a.affected, a.created_at
       FROM alerts a
       JOIN user_alerts ua ON ua.alert_id = a.id AND ua.user_id = ?
       WHERE a.created_at >= ? AND (a.topic_id = ? OR a.affected LIKE ?)
       ORDER BY a.created_at DESC LIMIT 1`,
    )
    .all(userId, sinceMs, topicId, `%"topicId":"${topicId}"%`) as Array<{
    id: string;
    topic_id: string;
    direction: Direction;
    impact_level: ImpactLevel;
    affected: string;
    created_at: number;
  }>;
  const row = rows[0];
  if (!row) return null;
  const affected = parseAffected(row.affected);
  const entry = affected.find((a) => a.topicId === topicId);
  if (!entry) return null;
  return {
    alertId: row.id,
    direction: entry.direction,
    strength: entry.strength,
    reason: entry.reason,
    createdAt: row.created_at,
    impactLevel: row.impact_level,
  };
}

export function findTopic(id: string): TopicDef | undefined {
  return topicById.get(id);
}

export function topicCatalog() {
  return catalog;
}
