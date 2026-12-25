import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { DDL, INDEXES } from "./ddl";
import { catalog } from "../catalog";
import { env } from "../env";
import { seedIfEmpty } from "./seed-core";

export type Db = BetterSQLite3Database<typeof schema>;
export type Sqlite = Database.Database;

const store = globalThis as unknown as { __tpSqlite?: Sqlite; __tpDb?: Db };

export function syncTopics(sqlite: Sqlite): void {
  const now = Date.now();
  const stmt = sqlite.prepare(`
    INSERT INTO topics (id, name, kind, symbol, unit, currency, sector, description, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name, kind = excluded.kind, symbol = excluded.symbol, unit = excluded.unit,
      currency = excluded.currency, sector = excluded.sector, description = excluded.description,
      sort_order = excluded.sort_order, updated_at = excluded.updated_at
  `);
  const tx = sqlite.transaction(() => {
    catalog.forEach((topic, index) => {
      stmt.run(
        topic.id,
        topic.name,
        topic.kind,
        topic.symbol ?? null,
        topic.unit ?? null,
        topic.currency ?? null,
        topic.sector ?? null,
        topic.description,
        index,
        now,
      );
    });
  });
  tx();
}

function createSqlite(): Sqlite {
  const dbPath = env.dbPath;
  if (dbPath !== ":memory:") {
    const resolved = path.isAbsolute(dbPath) ? dbPath : path.resolve(process.cwd(), dbPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("synchronous = NORMAL");
  sqlite.exec(DDL);
  sqlite.exec(INDEXES);
  syncTopics(sqlite);
  return sqlite;
}

export function getSqlite(): Sqlite {
  if (store.__tpSqlite) return store.__tpSqlite;
  if (env.nodeEnv === "production" && env.demoMode) {
    console.warn("[topicpulse] DEMO_MODE is enabled in production — set DEMO_MODE=false to disable the demo account.");
  }
  const sqlite = createSqlite();
  store.__tpSqlite = sqlite;
  store.__tpDb = drizzle(sqlite, { schema });
  if (env.demoMode) {
    try {
      seedIfEmpty(sqlite);
    } catch (error) {
      console.error("[topicpulse] demo seed failed:", error);
    }
  }
  return sqlite;
}

export function getDb(): Db {
  getSqlite();
  return store.__tpDb as Db;
}

export function closeDb(): void {
  const sqlite = store.__tpSqlite;
  if (sqlite) {
    sqlite.close();
    store.__tpSqlite = undefined;
    store.__tpDb = undefined;
  }
}

export function getKv(key: string): string | null {
  const row = getSqlite().prepare("SELECT value FROM kv WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setKv(key: string, value: string): void {
  getSqlite()
    .prepare(
      "INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .run(key, value, Date.now());
}
