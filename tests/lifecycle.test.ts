import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { alertEmail, receiptEmail, renewalReminderEmail, trialEndingEmail, welcomeEmail } from "@/lib/notify/templates";

const DAY = 24 * 3600 * 1000;

type DbModule = typeof import("@/lib/db");
type Lifecycle = typeof import("@/lib/notify/lifecycle");
type Unsubscribe = typeof import("@/lib/notify/unsubscribe");
type Engine = typeof import("@/lib/alerts/engine");

let db: DbModule;
let lifecycle: Lifecycle;
let unsubscribe: Unsubscribe;
let engine: Engine;

const sqlite = () => db.getSqlite();

function insertUser(input: {
  id: string;
  plan?: string;
  planStatus?: string;
  planRenewsAt?: number | null;
  trialEndsAt?: number | null;
  notifyEmail?: boolean;
}): void {
  const now = Date.now();
  sqlite()
    .prepare(
      "INSERT INTO users (id, email, password_hash, name, plan, plan_status, plan_renews_at, trial_ends_at, notify_email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .run(
      input.id,
      `${input.id}@example.test`,
      "x",
      "Lifecycle User",
      input.plan ?? "free",
      input.planStatus ?? "active",
      input.planRenewsAt ?? null,
      input.trialEndsAt ?? null,
      input.notifyEmail === false ? 0 : 1,
      now,
      now,
    );
}

function count(table: string, where = "1=1", ...params: unknown[]): number {
  return (sqlite().prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE ${where}`).get(...params) as { c: number }).c;
}

describe("email templates", () => {
  it("builds a branded alert email with escape-safe content and unsubscribe link", () => {
    const mail = alertEmail({
      name: "Aarav <script>",
      topic: "Gold",
      direction: "up",
      level: "high",
      title: "Gold rallies on Fed pivot bets",
      body: "Bullion jumped as yields slipped.",
      action: "Consider reviewing gold ETF allocation.",
      url: "https://topicpulse.app/alerts/a1",
      unsubscribeUrl: "https://topicpulse.app/api/email/unsubscribe?u=u1&t=tok",
    });
    expect(mail.subject).toBe("[HIGH] Gold: Gold rallies on Fed pivot bets");
    expect(mail.html).toContain("Aarav &lt;script&gt;");
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("Bullish");
    expect(mail.html).toContain("Consider reviewing gold ETF allocation.");
    expect(mail.html).toContain("https://topicpulse.app/alerts/a1");
    expect(mail.html).toContain("Unsubscribe from email alerts");
    expect(mail.html).toContain("u=u1&amp;t=tok");
    expect(mail.text).toContain("Stop email alerts: https://topicpulse.app/api/email/unsubscribe?u=u1&t=tok");
    expect(mail.text).toContain("not investment advice");
  });

  it("labels bearish and neutral alerts correctly", () => {
    const base = {
      name: "N",
      topic: "Crude",
      level: "medium" as const,
      title: "T",
      body: "B",
      action: "A",
      url: "https://x.test/alerts/1",
      unsubscribeUrl: "https://x.test/u",
    };
    expect(alertEmail({ ...base, direction: "down" }).html).toContain("Bearish");
    expect(alertEmail({ ...base, direction: "neutral" }).subject).toContain("[MEDIUM] Crude:");
    expect(alertEmail({ ...base, direction: "neutral" }).html).toContain("Neutral");
  });

  it("builds receipt, renewal reminder and welcome emails", () => {
    const receipt = receiptEmail({
      name: "Meera",
      planName: "Pro",
      priceInr: 299,
      periodEnd: Date.UTC(2027, 0, 24),
      orderId: "order_abc",
      paymentId: "pay_xyz",
      settingsUrl: "https://topicpulse.app/settings",
    });
    expect(receipt.subject).toContain("Pro");
    expect(receipt.subject).toContain("₹299");
    expect(receipt.html).toContain("order_abc");
    expect(receipt.html).toContain("pay_xyz");
    expect(receipt.html).toContain("https://topicpulse.app/settings");

    const reminder = renewalReminderEmail({
      name: "Meera",
      planName: "Elite",
      priceInr: 799,
      renewsAt: Date.UTC(2026, 11, 28),
      daysLeft: 3,
      settingsUrl: "https://topicpulse.app/settings?plan=elite&checkout=1",
    });
    expect(reminder.subject).toBe("Your TopicPulse Elite plan ends in 3 days");
    expect(reminder.html).toContain("₹799");
    expect(reminder.html).toContain("We do not auto-charge your card");
    expect(reminder.html).toContain("plan=elite&amp;checkout=1");

    const oneDay = renewalReminderEmail({
      name: "M",
      planName: "Pro",
      priceInr: 299,
      renewsAt: Date.now(),
      daysLeft: 1,
      settingsUrl: "https://x.test",
    });
    expect(oneDay.subject).toBe("Your TopicPulse Pro plan ends in 1 day");

    const welcome = welcomeEmail({
      name: "Meera",
      setupUrl: "https://topicpulse.app/onboarding",
      dashboardUrl: "https://topicpulse.app/dashboard",
    });
    expect(welcome.subject).toContain("Welcome to TopicPulse");
    expect(welcome.html).toContain("https://topicpulse.app/onboarding");
    expect(welcome.html).toContain("https://topicpulse.app/dashboard");

    const trialWelcome = welcomeEmail({
      name: "Meera",
      setupUrl: "https://topicpulse.app/onboarding",
      dashboardUrl: "https://topicpulse.app/dashboard",
      trialDays: 7,
      upgradeUrl: "https://topicpulse.app/pricing",
    });
    expect(trialWelcome.subject).toContain("7-day Pro trial");
    expect(trialWelcome.html).toContain("7-day Pro trial");
    expect(trialWelcome.html).toContain("https://topicpulse.app/pricing");

    const trialEnding = trialEndingEmail({
      name: "Meera <b>",
      hoursLeft: 12,
      trialEndsAt: Date.UTC(2026, 11, 28),
      upgradeUrl: "https://topicpulse.app/settings?plan=pro&checkout=1",
    });
    expect(trialEnding.subject).toBe("Your TopicPulse Pro trial ends in 12 hours");
    expect(trialEnding.html).toContain("Meera &lt;b&gt;");
    expect(trialEnding.html).toContain("15-minute delayed alerts");
    expect(trialEnding.html).toContain("plan=pro&amp;checkout=1");
    expect(trialEndingEmail({ name: "M", hoursLeft: 1, trialEndsAt: Date.UTC(2026, 11, 28), upgradeUrl: "https://x.test" }).subject).toBe(
      "Your TopicPulse Pro trial ends in 1 hour",
    );
  });
});

describe("unsubscribe tokens", () => {
  beforeAll(async () => {
    process.env.DB_PATH = ":memory:";
    process.env.DEMO_MODE = "false";
    process.env.CRON_SECRET = "test-cron-secret";
    vi.resetModules();
    db = await import("@/lib/db");
    lifecycle = await import("@/lib/notify/lifecycle");
    unsubscribe = await import("@/lib/notify/unsubscribe");
    engine = await import("@/lib/alerts/engine");
  });

  afterAll(() => {
    db.closeDb();
  });

  it("signs and verifies per-user tokens", () => {
    const tok = unsubscribe.unsubscribeToken("user-1");
    expect(tok).toMatch(/^[0-9a-f]{40}$/);
    expect(unsubscribe.unsubscribeToken("user-1")).toBe(tok);
    expect(unsubscribe.verifyUnsubscribeToken("user-1", tok)).toBe(true);
    expect(unsubscribe.verifyUnsubscribeToken("user-2", tok)).toBe(false);
    expect(unsubscribe.verifyUnsubscribeToken("user-1", `${tok.slice(0, -1)}0`)).toBe(false);
    expect(unsubscribe.verifyUnsubscribeToken("", tok)).toBe(false);
    expect(unsubscribe.unsubscribeUrl("user-1")).toBe(
      `http://localhost:3000/api/email/unsubscribe?u=user-1&t=${tok}`,
    );
  });

  it("sends only due, active, paid renewal reminders once per period", async () => {
    const now = Date.UTC(2026, 11, 25, 12, 0, 0);
    insertUser({ id: "remind-due", plan: "pro", planRenewsAt: now + 2 * DAY, notifyEmail: false });
    insertUser({ id: "remind-canceled", plan: "pro", planStatus: "canceled", planRenewsAt: now + DAY });
    insertUser({ id: "remind-later", plan: "pro", planRenewsAt: now + 10 * DAY });
    insertUser({ id: "remind-expired", plan: "elite", planRenewsAt: now - DAY });
    insertUser({ id: "remind-free", plan: "free", planRenewsAt: now + DAY });

    const first = await lifecycle.sendRenewalReminders(now);
    expect(first).toEqual({ sent: 1, skipped: 0 });
    expect(count("email_reminders", "user_id = ?", "remind-due")).toBe(1);
    expect(count("email_reminders", "user_id = ?", "remind-later")).toBe(0);
    expect(count("email_reminders", "user_id = ?", "remind-canceled")).toBe(0);

    const second = await lifecycle.sendRenewalReminders(now + 60_000);
    expect(second).toEqual({ sent: 0, skipped: 1 });
    expect(count("email_reminders", "user_id = ?", "remind-due")).toBe(1);
  });

  it("sends a trial-ending reminder once for active trials entering their last 24 hours", async () => {
    const now = Date.UTC(2027, 0, 10, 12, 0, 0);
    insertUser({ id: "trial-due", plan: "free", trialEndsAt: now + 12 * 3600 * 1000, notifyEmail: false });
    insertUser({ id: "trial-later", plan: "free", trialEndsAt: now + 3 * DAY });
    insertUser({ id: "trial-ended", plan: "free", trialEndsAt: now - 1000 });
    insertUser({ id: "trial-paid", plan: "pro", planRenewsAt: now + 20 * DAY, trialEndsAt: now + 12 * 3600 * 1000 });

    const first = await lifecycle.sendTrialEndingReminders(now);
    expect(first).toEqual({ sent: 1, skipped: 0 });
    expect(count("email_reminders", "user_id = ? AND kind = 'trial_ending'", "trial-due")).toBe(1);
    expect(count("email_reminders", "user_id = ?", "trial-later")).toBe(0);
    expect(count("email_reminders", "user_id = ?", "trial-ended")).toBe(0);
    expect(count("email_reminders", "user_id = ?", "trial-paid")).toBe(0);

    const second = await lifecycle.sendTrialEndingReminders(now + 60_000);
    expect(second).toEqual({ sent: 0, skipped: 1 });
    expect(count("email_reminders", "user_id = ? AND kind = 'trial_ending'", "trial-due")).toBe(1);
  });

  it("sends welcome and receipt emails only for existing accounts", async () => {
    insertUser({ id: "mail-user", plan: "pro", planRenewsAt: Date.now() + 20 * DAY });
    expect(await lifecycle.sendWelcomeEmail({ id: "mail-user", email: "mail-user@example.test", name: "Mail User" })).toBe(true);
    expect(
      await lifecycle.sendReceiptEmail({
        userId: "mail-user",
        plan: "pro",
        amountPaise: 29900,
        periodEnd: Date.now() + 30 * DAY,
        orderId: "order_x",
        paymentId: "pay_x",
      }),
    ).toBe(true);
    expect(
      await lifecycle.sendReceiptEmail({
        userId: "missing-user",
        plan: "pro",
        amountPaise: 29900,
        periodEnd: Date.now(),
        orderId: "order_y",
        paymentId: "pay_y",
      }),
    ).toBe(false);
  });

  it("cleans up expired sessions, resets, old news/alerts, old audit logs, expired plans and stale reminders", () => {
    const now = Date.now();
    const old = now - 61 * DAY;

    insertUser({ id: "cleanup-user", plan: "pro", planRenewsAt: now - 1000 });
    sqlite()
      .prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run("cleanup-sess-old", "cleanup-user", now - 1000, old);
    sqlite()
      .prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run("cleanup-sess-new", "cleanup-user", now + DAY, now);
    sqlite()
      .prepare("INSERT INTO password_resets (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run("cleanup-reset", "cleanup-user", now - 1000, old);

    const insertNews = (id: string, createdAt: number) =>
      sqlite()
        .prepare(
          "INSERT INTO news_items (id, fingerprint, source, title, url, published_at, fetched_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(id, `fp-${id}`, "Test", `Title ${id}`, "https://example.test/n", createdAt, createdAt, createdAt);
    const insertAlert = (id: string, newsId: string, createdAt: number) =>
      sqlite()
        .prepare(
          "INSERT INTO alerts (id, news_id, topic_id, title, body, action, direction, impact_score, impact_level, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(id, newsId, "gold", "Title", "Body", "Act", "up", 70, "high", createdAt);
    const insertUserAlert = (id: string, alertId: string, createdAt: number) =>
      sqlite()
        .prepare("INSERT INTO user_alerts (id, user_id, alert_id, visible_at, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(id, "cleanup-user", alertId, createdAt, createdAt);

    insertNews("cleanup-news-old", old);
    insertAlert("cleanup-alert-old", "cleanup-news-old", old);
    insertUserAlert("cleanup-ua-old", "cleanup-alert-old", old);
    insertNews("cleanup-news-new", now - 10 * DAY);
    insertAlert("cleanup-alert-new", "cleanup-news-new", now - 10 * DAY);
    insertUserAlert("cleanup-ua-new", "cleanup-alert-new", now - 10 * DAY);

    sqlite()
      .prepare("INSERT INTO audit_logs (id, action, created_at) VALUES (?, ?, ?)")
      .run("cleanup-audit-old", "test", now - 200 * DAY);
    sqlite()
      .prepare("INSERT INTO audit_logs (id, action, created_at) VALUES (?, ?, ?)")
      .run("cleanup-audit-new", "test", now - 10 * DAY);
    sqlite()
      .prepare("INSERT INTO email_reminders (id, user_id, kind, period_end, sent_at) VALUES (?, ?, ?, ?, ?)")
      .run("cleanup-reminder-old", "cleanup-user", "renewal_pro", now - 400 * DAY, now - 400 * DAY);

    const result = engine.runCleanup(now);
    expect(result.sessions).toBeGreaterThanOrEqual(1);
    expect(result.plansExpired).toBeGreaterThanOrEqual(1);
    expect(result.passwordResets).toBeGreaterThanOrEqual(1);
    expect(result.newsItems).toBeGreaterThanOrEqual(1);
    expect(result.auditLogs).toBeGreaterThanOrEqual(1);
    expect(result.emailReminders).toBeGreaterThanOrEqual(1);

    expect(count("sessions", "id = ?", "cleanup-sess-old")).toBe(0);
    expect(count("sessions", "id = ?", "cleanup-sess-new")).toBe(1);
    expect(count("password_resets", "id = ?", "cleanup-reset")).toBe(0);
    expect(count("news_items", "id = ?", "cleanup-news-old")).toBe(0);
    expect(count("alerts", "id = ?", "cleanup-alert-old")).toBe(0);
    expect(count("user_alerts", "id = ?", "cleanup-ua-old")).toBe(0);
    expect(count("news_items", "id = ?", "cleanup-news-new")).toBe(1);
    expect(count("alerts", "id = ?", "cleanup-alert-new")).toBe(1);
    expect(count("user_alerts", "id = ?", "cleanup-ua-new")).toBe(1);
    expect(count("audit_logs", "id = ?", "cleanup-audit-old")).toBe(0);
    expect(count("audit_logs", "id = ?", "cleanup-audit-new")).toBe(1);
    expect(count("email_reminders", "id = ?", "cleanup-reminder-old")).toBe(0);

    const row = sqlite().prepare("SELECT plan, plan_status, plan_renews_at FROM users WHERE id = ?").get("cleanup-user") as {
      plan: string;
      plan_status: string;
      plan_renews_at: number | null;
    };
    expect(row).toEqual({ plan: "free", plan_status: "active", plan_renews_at: null });
  });
});
