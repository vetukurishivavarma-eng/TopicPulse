import { randomId, hashIp } from "./crypto";
import { getSqlite } from "./db";

export function audit(input: {
  userId?: string | null;
  action: string;
  meta?: Record<string, unknown>;
  ip?: string | null;
}): void {
  try {
    getSqlite()
      .prepare("INSERT INTO audit_logs (id, user_id, action, meta, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(
        randomId(),
        input.userId ?? null,
        input.action,
        input.meta ? JSON.stringify(input.meta) : null,
        input.ip ? hashIp(input.ip) : null,
        Date.now(),
      );
  } catch (error) {
    console.error("[audit] failed to write log:", error);
  }
}
