import { cacheDel } from "./cache";
import { dispatchPendingNotifications, processNewsItems, runCleanup, type CleanupResult } from "./alerts/engine";
import { getKv, setKv } from "./db";
import { env } from "./env";
import { refreshQuotes } from "./market/quotes";
import { fetchAllFeeds } from "./news/feeds";
import { sendRenewalReminders, sendTrialEndingReminders } from "./notify/lifecycle";

export interface TickSummary {
  startedAt: number;
  durationMs: number;
  skipped: boolean;
  quotes?: { updated: number; failed: number };
  feeds?: {
    feedsOk: number;
    feedsFailed: number;
    fetched: number;
    processed: number;
    inserted: number;
    duplicates: number;
    skipped: number;
    alerts: number;
    userAlerts: number;
  };
  notifications: { push: number; email: number; marked: number };
  reminders?: { sent: number; skipped: number };
  trialReminders?: { sent: number; skipped: number };
  maintenance?: CleanupResult;
  errors: string[];
}

const store = globalThis as unknown as { __tpTickRunning?: boolean };

function isDue(key: string, intervalSec: number, force: boolean): boolean {
  if (force) return true;
  const last = Number(getKv(key) ?? 0);
  return !Number.isFinite(last) || Date.now() - last >= intervalSec * 1000;
}

export async function runTick(opts: { force?: boolean; quotes?: boolean; feeds?: boolean } = {}): Promise<TickSummary> {
  const startedAt = Date.now();
  if (store.__tpTickRunning) {
    return { startedAt, durationMs: 0, skipped: true, notifications: { push: 0, email: 0, marked: 0 }, errors: ["already running"] };
  }
  store.__tpTickRunning = true;
  const summary: TickSummary = {
    startedAt,
    durationMs: 0,
    skipped: false,
    notifications: { push: 0, email: 0, marked: 0 },
    errors: [],
  };

  try {
    const force = opts.force ?? false;

    if ((opts.quotes ?? true) && isDue("quotes_at", env.quoteIntervalSec, force)) {
      try {
        summary.quotes = await refreshQuotes();
        setKv("quotes_at", String(Date.now()));
        await cacheDel("market:snapshot");
      } catch (error) {
        summary.errors.push(`quotes: ${(error as Error).message}`);
      }
    }

    if ((opts.feeds ?? true) && isDue("feeds_at", env.feedIntervalSec, force)) {
      try {
        const fetched = await fetchAllFeeds();
        const processed = processNewsItems(fetched.items);
        summary.feeds = {
          feedsOk: fetched.feedsOk,
          feedsFailed: fetched.feedsFailed,
          fetched: fetched.items.length,
          ...processed,
        };
        setKv("feeds_at", String(Date.now()));
        setKv(
          "feeds_stats",
          JSON.stringify({
            at: Date.now(),
            feedsOk: fetched.feedsOk,
            feedsFailed: fetched.feedsFailed,
            fetched: fetched.items.length,
            inserted: processed.inserted,
            alerts: processed.alerts,
            userAlerts: processed.userAlerts,
          }),
        );
      } catch (error) {
        summary.errors.push(`feeds: ${(error as Error).message}`);
      }
    }

    try {
      summary.notifications = await dispatchPendingNotifications();
    } catch (error) {
      summary.errors.push(`notify: ${(error as Error).message}`);
    }

    try {
      summary.reminders = await sendRenewalReminders();
    } catch (error) {
      summary.errors.push(`reminders: ${(error as Error).message}`);
    }

    try {
      summary.trialReminders = await sendTrialEndingReminders();
    } catch (error) {
      summary.errors.push(`trial reminders: ${(error as Error).message}`);
    }

    if (isDue("cleanup_at", 300, force)) {
      try {
        summary.maintenance = runCleanup();
        setKv("cleanup_at", String(Date.now()));
      } catch (error) {
        summary.errors.push(`cleanup: ${(error as Error).message}`);
      }
    }
  } finally {
    store.__tpTickRunning = false;
    summary.durationMs = Date.now() - startedAt;
  }

  return summary;
}
