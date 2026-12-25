import { closeDb, getSqlite } from "../src/lib/db";
import { DEMO_EMAIL } from "../src/lib/db/seed-core";
import { env } from "../src/lib/env";

function main() {
  const sqlite = getSqlite();
  const count = (table: string) => (sqlite.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
  console.log("Database ready:", env.dbPath);
  console.log("Counts:", {
    users: count("users"),
    topics: count("topics"),
    news: count("news_items"),
    alerts: count("alerts"),
    userAlerts: count("user_alerts"),
    quotes: count("market_quotes"),
  });
  if (env.demoMode) {
    console.log(`Demo account: ${DEMO_EMAIL} / DemoPass!2026 (Pro plan, seeded only when the database is empty)`);
  }
  closeDb();
}

main();
