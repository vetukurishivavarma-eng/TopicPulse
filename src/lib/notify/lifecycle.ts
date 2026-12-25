import { and, eq, gt, isNotNull, lte, ne } from "drizzle-orm";
import { audit } from "../audit";
import { PLANS } from "../catalog";
import { randomId } from "../crypto";
import { getDb, getSqlite } from "../db";
import { users } from "../db/schema";
import { env } from "../env";
import { sendEmail } from "./email";
import { receiptEmail, renewalReminderEmail, trialEndingEmail, welcomeEmail } from "./templates";

const DAY_MS = 24 * 3600 * 1000;

export const RENEWAL_REMINDER_DAYS = 3;
export const TRIAL_REMINDER_HOURS = 24;

export async function sendWelcomeEmail(user: {
  id: string;
  email: string;
  name: string;
  trialDays?: number;
  upgradeUrl?: string;
}): Promise<boolean> {
  try {
    const mail = welcomeEmail({
      name: user.name,
      setupUrl: `${env.appUrl}/onboarding`,
      dashboardUrl: `${env.appUrl}/dashboard`,
      trialDays: user.trialDays,
      upgradeUrl: user.upgradeUrl ?? `${env.appUrl}/pricing`,
    });
    return await sendEmail(user.email, mail.subject, mail.text, mail.html);
  } catch (error) {
    console.error("[lifecycle] welcome email failed:", (error as Error).message);
    return false;
  }
}

export async function sendReceiptEmail(input: {
  userId: string;
  plan: "pro" | "elite";
  amountPaise: number;
  periodEnd: number;
  orderId: string;
  paymentId: string;
}): Promise<boolean> {
  try {
    const user = getDb().select().from(users).where(eq(users.id, input.userId)).limit(1).get();
    if (!user) return false;
    const mail = receiptEmail({
      name: user.name,
      planName: PLANS[input.plan].name,
      priceInr: Math.round(input.amountPaise / 100),
      periodEnd: input.periodEnd,
      orderId: input.orderId,
      paymentId: input.paymentId,
      settingsUrl: `${env.appUrl}/settings`,
    });
    const ok = await sendEmail(user.email, mail.subject, mail.text, mail.html);
    audit({ userId: input.userId, action: "billing.receipt_emailed", meta: { plan: input.plan, orderId: input.orderId, ok } });
    return ok;
  } catch (error) {
    console.error("[lifecycle] receipt email failed:", (error as Error).message);
    return false;
  }
}

export async function sendRenewalReminders(now = Date.now()): Promise<{ sent: number; skipped: number }> {
  const db = getDb();
  const sqlite = getSqlite();
  const windowEnd = new Date(now + RENEWAL_REMINDER_DAYS * DAY_MS);
  const due = db
    .select()
    .from(users)
    .where(
      and(
        ne(users.plan, "free"),
        eq(users.planStatus, "active"),
        isNotNull(users.planRenewsAt),
        gt(users.planRenewsAt, new Date(now)),
        lte(users.planRenewsAt, windowEnd),
      ),
    )
    .all();

  let sent = 0;
  let skipped = 0;

  for (const user of due) {
    if (!user.planRenewsAt || (user.plan !== "pro" && user.plan !== "elite")) continue;
    const periodEnd = user.planRenewsAt.getTime();
    const plan = user.plan;
    const kind = `renewal_${plan}`;
    const inserted = sqlite
      .prepare("INSERT OR IGNORE INTO email_reminders (id, user_id, kind, period_end, sent_at) VALUES (?, ?, ?, ?, ?)")
      .run(randomId(), user.id, kind, periodEnd, now).changes;
    if (inserted === 0) {
      skipped += 1;
      continue;
    }

    const features = PLANS[plan];
    const daysLeft = Math.max(1, Math.ceil((periodEnd - now) / DAY_MS));
    const mail = renewalReminderEmail({
      name: user.name,
      planName: features.name,
      priceInr: features.priceInr,
      renewsAt: periodEnd,
      daysLeft,
      settingsUrl: `${env.appUrl}/settings?plan=${plan}&checkout=1`,
    });
    const ok = await sendEmail(user.email, mail.subject, mail.text, mail.html);
    if (!ok) {
      sqlite
        .prepare("DELETE FROM email_reminders WHERE user_id = ? AND kind = ? AND period_end = ?")
        .run(user.id, kind, periodEnd);
      continue;
    }
    sent += 1;
    audit({ userId: user.id, action: "billing.renewal_reminder_sent", meta: { plan, periodEnd } });
  }

  return { sent, skipped };
}

export async function sendTrialEndingReminders(now = Date.now()): Promise<{ sent: number; skipped: number }> {
  const db = getDb();
  const sqlite = getSqlite();
  const windowEnd = new Date(now + TRIAL_REMINDER_HOURS * 3600 * 1000);
  const due = db
    .select()
    .from(users)
    .where(
      and(
        eq(users.plan, "free"),
        isNotNull(users.trialEndsAt),
        gt(users.trialEndsAt, new Date(now)),
        lte(users.trialEndsAt, windowEnd),
      ),
    )
    .all();

  let sent = 0;
  let skipped = 0;

  for (const user of due) {
    if (!user.trialEndsAt) continue;
    const trialEndsAt = user.trialEndsAt.getTime();
    const kind = "trial_ending";
    const inserted = sqlite
      .prepare("INSERT OR IGNORE INTO email_reminders (id, user_id, kind, period_end, sent_at) VALUES (?, ?, ?, ?, ?)")
      .run(randomId(), user.id, kind, trialEndsAt, now).changes;
    if (inserted === 0) {
      skipped += 1;
      continue;
    }

    const hoursLeft = Math.max(1, Math.ceil((trialEndsAt - now) / (3600 * 1000)));
    const mail = trialEndingEmail({
      name: user.name,
      hoursLeft,
      trialEndsAt,
      upgradeUrl: `${env.appUrl}/settings?plan=pro&checkout=1`,
    });
    const ok = await sendEmail(user.email, mail.subject, mail.text, mail.html);
    if (!ok) {
      sqlite
        .prepare("DELETE FROM email_reminders WHERE user_id = ? AND kind = ? AND period_end = ?")
        .run(user.id, kind, trialEndsAt);
      continue;
    }
    sent += 1;
    audit({ userId: user.id, action: "billing.trial_ending_reminder_sent", meta: { trialEndsAt, hoursLeft } });
  }

  return { sent, skipped };
}
