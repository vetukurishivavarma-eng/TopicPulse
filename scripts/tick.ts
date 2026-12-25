import { closeDb, getSqlite } from "../src/lib/db";
import { runTick } from "../src/lib/tick";

async function main() {
  const force = process.argv.includes("--force");
  const summary = await runTick({ force });
  console.log(JSON.stringify(summary, null, 2));
  const sqlite = getSqlite();
  const count = (table: string) => (sqlite.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
  console.log("counts", {
    news: count("news_items"),
    alerts: count("alerts"),
    userAlerts: count("user_alerts"),
    quotes: count("market_quotes"),
  });
  closeDb();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
