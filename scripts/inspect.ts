import { closeDb, getSqlite } from "../src/lib/db";

function main() {
  const sqlite = getSqlite();
  const count = (table: string) => (sqlite.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
  console.log("counts", {
    users: count("users"),
    news: count("news_items"),
    alerts: count("alerts"),
    userAlerts: count("user_alerts"),
    quotes: count("market_quotes"),
    pendingPush: (sqlite.prepare("SELECT COUNT(*) AS c FROM user_alerts WHERE delivered_push = 0").get() as { c: number }).c,
  });
  const byEvent = sqlite.prepare("SELECT event_type, impact_level, COUNT(*) AS c FROM alerts GROUP BY 1, 2 ORDER BY c DESC").all();
  console.log("alerts by event:", byEvent);
  const recent = sqlite
    .prepare("SELECT topic_id, direction, impact_level, impact_score, title FROM alerts ORDER BY created_at DESC LIMIT 12")
    .all();
  console.table(recent);
  closeDb();
}

main();
