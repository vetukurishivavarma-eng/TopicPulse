import { closeDb } from "../lib/db";
import { runTick } from "../lib/tick";

const intervalMs = Math.max(5000, Number(process.env.WORKER_INTERVAL_MS ?? 30000));
let timer: NodeJS.Timeout | null = null;
let stopping = false;
let ticks = 0;

async function loop(): Promise<void> {
  if (stopping) return;
  try {
    const summary = await runTick();
    ticks += 1;
    if (!summary.skipped) {
      const parts = [`tick#${ticks} ${summary.durationMs}ms`];
      if (summary.quotes) parts.push(`quotes=${summary.quotes.updated}/${summary.quotes.updated + summary.quotes.failed}`);
      if (summary.feeds) {
        parts.push(
          `feeds=${summary.feeds.feedsOk}/${summary.feeds.feedsOk + summary.feeds.feedsFailed}`,
          `new=${summary.feeds.inserted}`,
          `alerts=${summary.feeds.alerts}`,
          `userAlerts=${summary.feeds.userAlerts}`,
        );
      }
      if (summary.notifications.push || summary.notifications.email) {
        parts.push(`push=${summary.notifications.push}`, `email=${summary.notifications.email}`);
      }
      if (summary.errors.length > 0) parts.push(`errors=${summary.errors.length}`);
      console.log(`[worker] ${parts.join(" ")}`);
      for (const error of summary.errors) console.warn(`[worker] ${error}`);
    }
  } catch (error) {
    console.error("[worker] tick threw:", error);
  }
  if (!stopping) timer = setTimeout(loop, intervalMs);
}

function shutdown(signal: string): void {
  if (stopping) return;
  stopping = true;
  console.log(`[worker] ${signal} received, shutting down…`);
  if (timer) clearTimeout(timer);
  try {
    closeDb();
  } catch {
    /* ignore */
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("unhandledRejection", (reason) => console.error("[worker] unhandled rejection:", reason));

console.log(`[worker] TopicPulse worker started (interval=${intervalMs}ms)`);
void loop();
