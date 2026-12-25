import { closeDb, getSqlite } from "../src/lib/db";

const db = getSqlite();
db.pragma("foreign_keys = ON");
const purge = db.transaction(() => {
  db.prepare("UPDATE payments SET user_id = NULL WHERE user_id IN (SELECT id FROM users WHERE email LIKE ?)").run("smoke+%");
  const removed = db.prepare("DELETE FROM users WHERE email LIKE ?").run("smoke+%").changes;
  const demo = db.prepare("SELECT id FROM users WHERE email = ?").get("demo@topicpulse.app") as { id: string } | undefined;
  if (demo) {
    db.prepare("UPDATE user_alerts SET read_at = NULL WHERE user_id = ?").run(demo.id);
  }
  return removed;
});
console.log("purged smoke users:", purge());
const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
console.log({
  users: count("users"),
  alerts: count("alerts"),
  userAlerts: count("user_alerts"),
  unread: (db.prepare("SELECT COUNT(*) AS c FROM user_alerts WHERE read_at IS NULL").get() as { c: number }).c,
});
closeDb();
