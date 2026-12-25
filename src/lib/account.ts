import { getSqlite } from "./db";

export interface Usage {
  topics: number;
  holdings: number;
  keywords: number;
}

export function getUsage(userId: string): Usage {
  const sqlite = getSqlite();
  const count = (table: string): number =>
    (sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE user_id = ?`).get(userId) as { count: number }).count;
  return {
    topics: count("watchlist_items"),
    holdings: count("holdings"),
    keywords: count("user_keywords"),
  };
}
