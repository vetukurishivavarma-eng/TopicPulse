import { sqliteTable, text, integer, real, primaryKey, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { AffectedAsset, Direction, EventType, ImpactLevel, PlanId, TopicKind } from "../types";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  plan: text("plan").notNull().default("free").$type<PlanId>(),
  planStatus: text("plan_status").notNull().default("active"),
  planRenewsAt: integer("plan_renews_at", { mode: "timestamp_ms" }),
  trialEndsAt: integer("trial_ends_at", { mode: "timestamp_ms" }),
  notifyPush: integer("notify_push", { mode: "boolean" }).notNull().default(true),
  notifyEmail: integer("notify_email", { mode: "boolean" }).notNull().default(false),
  notifyInapp: integer("notify_inapp", { mode: "boolean" }).notNull().default(true),
  minImpact: text("min_impact").notNull().default("medium").$type<ImpactLevel>(),
  onboarded: integer("onboarded", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  ipHash: text("ip_hash"),
  userAgent: text("user_agent"),
});

export const topics = sqliteTable("topics", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").notNull().$type<TopicKind>(),
  symbol: text("symbol"),
  unit: text("unit"),
  currency: text("currency"),
  sector: text("sector"),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const watchlistItems = sqliteTable(
  "watchlist_items",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.topicId] })],
);

export const holdings = sqliteTable("holdings", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  topicId: text("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  quantity: real("quantity").notNull(),
  avgPrice: real("avg_price").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const newsItems = sqliteTable("news_items", {
  id: text("id").primaryKey(),
  fingerprint: text("fingerprint").notNull().unique(),
  source: text("source").notNull(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  summary: text("summary").notNull().default(""),
  publishedAt: integer("published_at", { mode: "timestamp_ms" }).notNull(),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull(),
  topics: text("topics", { mode: "json" }).$type<string[]>().notNull(),
  eventType: text("event_type").notNull().$type<EventType>(),
  direction: text("direction").notNull().$type<Direction>(),
  impactScore: integer("impact_score").notNull(),
  impactLevel: text("impact_level").notNull().$type<ImpactLevel>(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const alerts = sqliteTable("alerts", {
  id: text("id").primaryKey(),
  newsId: text("news_id")
    .notNull()
    .references(() => newsItems.id, { onDelete: "cascade" }),
  topicId: text("topic_id")
    .notNull()
    .references(() => topics.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  action: text("action").notNull(),
  direction: text("direction").notNull().$type<Direction>(),
  impactScore: integer("impact_score").notNull(),
  impactLevel: text("impact_level").notNull().$type<ImpactLevel>(),
  affected: text("affected", { mode: "json" }).$type<AffectedAsset[]>().notNull(),
  eventType: text("event_type").notNull().$type<EventType>(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const userAlerts = sqliteTable(
  "user_alerts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    alertId: text("alert_id")
      .notNull()
      .references(() => alerts.id, { onDelete: "cascade" }),
    visibleAt: integer("visible_at", { mode: "timestamp_ms" }).notNull(),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    deliveredPush: integer("delivered_push", { mode: "boolean" }).notNull().default(false),
    deliveredEmail: integer("delivered_email", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [uniqueIndex("user_alerts_user_alert_unique").on(table.userId, table.alertId)],
);

export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const userKeywords = sqliteTable(
  "user_keywords",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [uniqueIndex("user_keywords_user_keyword_unique").on(table.userId, table.keyword)],
);

export const marketQuotes = sqliteTable("market_quotes", {
  symbol: text("symbol").primaryKey(),
  topicId: text("topic_id").notNull(),
  name: text("name").notNull(),
  price: real("price").notNull(),
  prevClose: real("prev_close").notNull(),
  changePct: real("change_pct").notNull(),
  currency: text("currency").notNull(),
  unit: text("unit"),
  source: text("source").notNull(),
  sparkline: text("sparkline", { mode: "json" }).$type<number[]>().notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const payments = sqliteTable("payments", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  provider: text("provider").notNull(),
  providerOrderId: text("provider_order_id").notNull().unique(),
  providerPaymentId: text("provider_payment_id"),
  plan: text("plan").notNull().$type<PlanId>(),
  amountPaise: integer("amount_paise").notNull(),
  currency: text("currency").notNull().default("INR"),
  status: text("status").notNull().default("created"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  periodEnd: integer("period_end", { mode: "timestamp_ms" }),
});

export const billingEvents = sqliteTable("billing_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  processedAt: integer("processed_at", { mode: "timestamp_ms" }).notNull(),
});

export const kv = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const emailReminders = sqliteTable(
  "email_reminders",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    periodEnd: integer("period_end").notNull(),
    sentAt: integer("sent_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [uniqueIndex("email_reminders_user_kind_period_unique").on(table.userId, table.kind, table.periodEnd)],
);

export const passwordResets = sqliteTable("password_resets", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  usedAt: integer("used_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  action: text("action").notNull(),
  meta: text("meta"),
  ipHash: text("ip_hash"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});
