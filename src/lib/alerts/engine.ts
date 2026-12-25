import { and, eq, gte, inArray, lte, or } from "drizzle-orm";
import { getDb, getSqlite } from "../db";
import { alerts, holdings, newsItems, userAlerts, users, userKeywords, watchlistItems } from "../db/schema";
import { PLANS, topicName } from "../catalog";
import { randomId, titleFingerprint } from "../crypto";
import { analyzeNews, draftAlerts, type NewsIntelligence } from "../impact";
import { effectivePlan } from "../plans";
import type { AffectedAsset, Direction, EventType, ImpactLevel } from "../types";
import { sendPushToUser } from "../notify/push";
import { sendEmail } from "../notify/email";
import { alertEmail } from "../notify/templates";
import { unsubscribeUrl } from "../notify/unsubscribe";
import { env } from "../env";

const IMPACT_RANK: Record<ImpactLevel, number> = { low: 1, medium: 2, high: 3 };

export interface AlertLite {
  id: string;
  topicId: string;
  title: string;
  body: string;
  action: string;
  direction: Direction;
  impactScore: number;
  impactLevel: ImpactLevel;
  affected: AffectedAsset[];
  eventType: EventType;
}

export interface IncomingNews {
  title: string;
  summary?: string;
  source?: string;
  url: string;
  publishedAt?: number;
}

export interface ProcessResult {
  inserted: boolean;
  duplicate: boolean;
  newsId: string | null;
  alerts: number;
  userAlerts: number;
}

const SKIP: ProcessResult = { inserted: false, duplicate: false, newsId: null, alerts: 0, userAlerts: 0 };

function planOfUser(user: { plan: string; planStatus: string; planRenewsAt: Date | null; trialEndsAt: Date | null }) {
  return effectivePlan({
    plan: user.plan,
    planStatus: user.planStatus,
    planRenewsAt: user.planRenewsAt ? user.planRenewsAt.getTime() : null,
    trialEndsAt: user.trialEndsAt ? user.trialEndsAt.getTime() : null,
  });
}

function fanOut(alertRows: AlertLite[], title: string, summary: string, createdAt: number): number {
  const db = getDb();
  const candidates = new Map<string, { alertId: string; rank: number }>();
  const pick = (userId: string, alertId: string, rank: number) => {
    const current = candidates.get(userId);
    if (!current || rank > current.rank) candidates.set(userId, { alertId, rank });
  };

  const primaryTopicIds = Array.from(new Set(alertRows.map((a) => a.topicId)));
  const watchRows = db
    .select({ userId: watchlistItems.userId, topicId: watchlistItems.topicId })
    .from(watchlistItems)
    .where(inArray(watchlistItems.topicId, primaryTopicIds))
    .all();
  for (const row of watchRows) {
    const match = alertRows.find((a) => a.topicId === row.topicId);
    if (match) pick(row.userId, match.id, 3000 + match.impactScore);
  }

  const affectedIds = new Set<string>();
  for (const alert of alertRows) for (const affected of alert.affected) affectedIds.add(affected.topicId);
  if (affectedIds.size > 0) {
    const holdRows = db
      .select({ userId: holdings.userId, topicId: holdings.topicId })
      .from(holdings)
      .where(inArray(holdings.topicId, Array.from(affectedIds)))
      .all();
    for (const row of holdRows) {
      const direct = alertRows.find((a) => a.topicId === row.topicId);
      if (direct) {
        pick(row.userId, direct.id, 2500 + direct.impactScore);
        continue;
      }
      const via = alertRows.find((a) => a.affected.some((af) => af.topicId === row.topicId));
      if (via) pick(row.userId, via.id, 2000 + via.impactScore);
    }
  }

  const keywordRows = db.select({ userId: userKeywords.userId, keyword: userKeywords.keyword }).from(userKeywords).all();
  if (keywordRows.length > 0) {
    const haystack = `${title} ${summary}`.toLowerCase();
    const best = [...alertRows].sort((a, b) => b.impactScore - a.impactScore)[0];
    for (const row of keywordRows) {
      if (row.keyword && haystack.includes(row.keyword.toLowerCase())) {
        pick(row.userId, best.id, 1000 + best.impactScore);
      }
    }
  }

  if (candidates.size === 0) return 0;

  const userRows = db
    .select()
    .from(users)
    .where(inArray(users.id, Array.from(candidates.keys())))
    .all();
  const alertById = new Map(alertRows.map((a) => [a.id, a]));
  const sqlite = getSqlite();
  const insert = sqlite.prepare(`
    INSERT OR IGNORE INTO user_alerts (id, user_id, alert_id, visible_at, read_at, delivered_push, delivered_email, created_at)
    VALUES (?, ?, ?, ?, NULL, 0, 0, ?)
  `);
  const now = Date.now();
  let inserted = 0;
  sqlite.transaction(() => {
    for (const user of userRows) {
      const candidate = candidates.get(user.id);
      if (!candidate) continue;
      const alert = alertById.get(candidate.alertId);
      if (!alert) continue;
      if (!user.notifyInapp) continue;
      const plan = planOfUser(user);
      if (IMPACT_RANK[alert.impactLevel] < IMPACT_RANK[user.minImpact]) continue;
      const visibleAt = createdAt + PLANS[plan].delaySec * 1000;
      inserted += insert.run(randomId(), user.id, alert.id, visibleAt, now).changes;
    }
  })();
  return inserted;
}

export function processNewsItem(item: IncomingNews, opts: { createdAt?: number } = {}): ProcessResult {
  const db = getDb();
  const title = (item.title ?? "").replace(/\s+/g, " ").trim();
  const summary = (item.summary ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
  if (title.length < 12) return SKIP;
  if (!/^https?:\/\//i.test(item.url ?? "")) return SKIP;

  const fingerprint = titleFingerprint(title);
  const existing = db
    .select({ id: newsItems.id })
    .from(newsItems)
    .where(eq(newsItems.fingerprint, fingerprint))
    .limit(1)
    .get();
  if (existing) return { inserted: false, duplicate: true, newsId: existing.id, alerts: 0, userAlerts: 0 };

  const intel: NewsIntelligence = analyzeNews(title, summary);
  const drafts = draftAlerts(intel, title, summary);
  if (drafts.length === 0 || intel.score < 34) return SKIP;

  const now = Date.now();
  const createdAt = Math.min(opts.createdAt ?? now, now);
  const publishedAt = Math.min(
    item.publishedAt && Number.isFinite(item.publishedAt) ? item.publishedAt : now,
    now,
  );
  const newsId = randomId();
  const alertRows: AlertLite[] = drafts.map((draft) => ({ id: randomId(), ...draft }));
  const topics = Array.from(new Set([...intel.topics, ...intel.primaryTopics]));

  const inserted = db.transaction((tx) => {
    const res = tx
      .insert(newsItems)
      .values({
        id: newsId,
        fingerprint,
        source: (item.source ?? "News").slice(0, 60),
        title: title.slice(0, 240),
        url: item.url,
        summary,
        publishedAt: new Date(publishedAt),
        fetchedAt: new Date(now),
        topics,
        eventType: intel.event,
        direction: intel.direction,
        impactScore: intel.score,
        impactLevel: intel.level,
        createdAt: new Date(createdAt),
      })
      .onConflictDoNothing()
      .run();
    if (res.changes === 0) return false;
    for (const alert of alertRows) {
      tx.insert(alerts)
        .values({
          id: alert.id,
          newsId,
          topicId: alert.topicId,
          title: alert.title,
          body: alert.body,
          action: alert.action,
          direction: alert.direction,
          impactScore: alert.impactScore,
          impactLevel: alert.impactLevel,
          affected: alert.affected,
          eventType: alert.eventType,
          createdAt: new Date(createdAt),
        })
        .run();
    }
    return true;
  });

  if (!inserted) return { inserted: false, duplicate: true, newsId: null, alerts: 0, userAlerts: 0 };

  const userAlerts = fanOut(alertRows, title, summary, createdAt);
  return { inserted: true, duplicate: false, newsId, alerts: alertRows.length, userAlerts };
}

export function processNewsItems(items: IncomingNews[]): {
  processed: number;
  inserted: number;
  duplicates: number;
  skipped: number;
  alerts: number;
  userAlerts: number;
} {
  const summary = { processed: 0, inserted: 0, duplicates: 0, skipped: 0, alerts: 0, userAlerts: 0 };
  for (const item of items) {
    summary.processed += 1;
    try {
      const result = processNewsItem(item);
      if (result.inserted) {
        summary.inserted += 1;
        summary.alerts += result.alerts;
        summary.userAlerts += result.userAlerts;
      } else if (result.duplicate) {
        summary.duplicates += 1;
      } else {
        summary.skipped += 1;
      }
    } catch (error) {
      console.error("[engine] failed to process item:", (error as Error).message);
      summary.skipped += 1;
    }
  }
  return summary;
}

export function backfillAlertsForUser(userId: string): number {
  const db = getDb();
  const sqlite = getSqlite();
  const user = db.select().from(users).where(eq(users.id, userId)).limit(1).get();
  if (!user) return 0;
  const plan = planOfUser(user);
  const limits = PLANS[plan];
  const now = Date.now();
  const watch = db
    .select({ topicId: watchlistItems.topicId })
    .from(watchlistItems)
    .where(eq(watchlistItems.userId, userId))
    .all()
    .map((row) => row.topicId);
  const held =
    plan === "free"
      ? []
      : db
          .select({ topicId: holdings.topicId })
          .from(holdings)
          .where(eq(holdings.userId, userId))
          .all()
          .map((row) => row.topicId);
  if (watch.length === 0 && held.length === 0) return 0;

  const clauses: string[] = [];
  const params: Array<string | number> = [now - 24 * 3600 * 1000];
  if (watch.length > 0) {
    clauses.push(`topic_id IN (${watch.map(() => "?").join(",")})`);
    params.push(...watch);
  }
  for (const topicId of held) {
    clauses.push("affected LIKE ?");
    params.push(`%"topicId":"${topicId}"%`);
  }
  const rows = sqlite
    .prepare(
      `SELECT id, impact_level FROM alerts WHERE created_at >= ? AND (${clauses.join(" OR ")}) ORDER BY created_at DESC LIMIT 25`,
    )
    .all(...params) as Array<{ id: string; impact_level: ImpactLevel }>;

  const insert = sqlite.prepare(`
    INSERT OR IGNORE INTO user_alerts (id, user_id, alert_id, visible_at, read_at, delivered_push, delivered_email, created_at)
    VALUES (?, ?, ?, ?, NULL, 1, 1, ?)
  `);
  let count = 0;
  sqlite.transaction(() => {
    for (const row of rows) {
      if (IMPACT_RANK[row.impact_level] < IMPACT_RANK[user.minImpact]) continue;
      count += insert.run(randomId(), userId, row.id, now + limits.delaySec * 1000, now).changes;
    }
  })();
  return count;
}

export async function dispatchPendingNotifications(
  limit = 200,
): Promise<{ push: number; email: number; marked: number }> {
  const db = getDb();
  const rows = db
    .select({ ua: userAlerts, alert: alerts, user: users })
    .from(userAlerts)
    .innerJoin(alerts, eq(userAlerts.alertId, alerts.id))
    .innerJoin(users, eq(userAlerts.userId, users.id))
    .where(
      and(
        lte(userAlerts.visibleAt, new Date()),
        or(eq(userAlerts.deliveredPush, false), eq(userAlerts.deliveredEmail, false)),
        gte(userAlerts.createdAt, new Date(Date.now() - 7 * 24 * 3600 * 1000)),
      ),
    )
    .limit(limit)
    .all();

  let push = 0;
  let email = 0;
  let marked = 0;

  for (const row of rows) {
    const plan = planOfUser(row.user);
    const paid = plan !== "free";
    const alert = row.alert;
    const topic = topicName(alert.topicId);
    let deliveredPush = row.ua.deliveredPush;
    let deliveredEmail = row.ua.deliveredEmail;

    if (!deliveredPush) {
      deliveredPush = true;
      if (paid && row.user.notifyPush) {
        const sent = await sendPushToUser(row.user.id, {
          title: `TopicPulse · ${topic}: ${alert.direction.toUpperCase()}`,
          body: `${alert.title} — tap for the action brief.`,
          url: `/alerts/${alert.id}`,
          tag: alert.id,
          impact: alert.impactLevel,
        });
        if (sent > 0) push += 1;
      }
    }

    if (!deliveredEmail) {
      deliveredEmail = true;
      if (paid && row.user.notifyEmail) {
        const unsub = unsubscribeUrl(row.user.id);
        const mail = alertEmail({
          name: row.user.name,
          topic,
          direction: alert.direction,
          level: alert.impactLevel,
          title: alert.title,
          body: alert.body,
          action: alert.action,
          url: `${env.appUrl}/alerts/${alert.id}`,
          unsubscribeUrl: unsub,
        });
        const ok = await sendEmail(row.user.email, mail.subject, mail.text, mail.html, {
          "List-Unsubscribe": `<${unsub}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        });
        if (ok) email += 1;
      }
    }

    if (deliveredPush !== row.ua.deliveredPush || deliveredEmail !== row.ua.deliveredEmail) {
      db.update(userAlerts)
        .set({ deliveredPush, deliveredEmail })
        .where(eq(userAlerts.id, row.ua.id))
        .run();
      marked += 1;
    }
  }
  return { push, email, marked };
}

export interface CleanupResult {
  sessions: number;
  plansExpired: number;
  passwordResets: number;
  newsItems: number;
  auditLogs: number;
  emailReminders: number;
}

const NEWS_RETENTION_MS = 60 * 24 * 3600 * 1000;
const AUDIT_RETENTION_MS = 180 * 24 * 3600 * 1000;
const REMINDER_RETENTION_MS = 365 * 24 * 3600 * 1000;

export function runCleanup(now = Date.now()): CleanupResult {
  const sqlite = getSqlite();
  const result: CleanupResult = {
    sessions: 0,
    plansExpired: 0,
    passwordResets: 0,
    newsItems: 0,
    auditLogs: 0,
    emailReminders: 0,
  };
  sqlite.transaction(() => {
    result.sessions = sqlite.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now).changes;
    result.plansExpired = sqlite
      .prepare(
        "UPDATE users SET plan = 'free', plan_status = 'active', plan_renews_at = NULL, updated_at = ? WHERE plan != 'free' AND plan_renews_at IS NOT NULL AND plan_renews_at <= ?",
      )
      .run(now, now).changes;
    result.passwordResets = sqlite.prepare("DELETE FROM password_resets WHERE expires_at <= ? OR used_at IS NOT NULL").run(now).changes;
    result.newsItems = sqlite.prepare("DELETE FROM news_items WHERE created_at < ?").run(now - NEWS_RETENTION_MS).changes;
    result.auditLogs = sqlite.prepare("DELETE FROM audit_logs WHERE created_at < ?").run(now - AUDIT_RETENTION_MS).changes;
    result.emailReminders = sqlite.prepare("DELETE FROM email_reminders WHERE period_end < ?").run(now - REMINDER_RETENTION_MS).changes;
  })();
  return result;
}
