import { eq } from "drizzle-orm";
import { getDb, getSqlite } from "../db";
import { passwordResets, users } from "../db/schema";
import { randomToken, sha256Hex } from "../crypto";
import { hashPassword } from "./password";

export const RESET_TOKEN_TTL_MIN = 30;

export function createPasswordReset(userId: string): { token: string; expiresAt: Date } {
  const token = randomToken(32);
  const id = sha256Hex(token);
  const now = Date.now();
  const expiresAt = new Date(now + RESET_TOKEN_TTL_MIN * 60 * 1000);
  const sqlite = getSqlite();
  sqlite.transaction(() => {
    sqlite.prepare("DELETE FROM password_resets WHERE user_id = ?").run(userId);
    sqlite
      .prepare("INSERT INTO password_resets (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run(id, userId, expiresAt.getTime(), now);
  })();
  return { token, expiresAt };
}

export type ResetResult = { ok: true; userId: string } | { ok: false; reason: "invalid" | "expired" };

export function resetPasswordWithToken(token: string, newPassword: string): ResetResult {
  const id = sha256Hex(token);
  const sqlite = getSqlite();
  const db = getDb();
  const now = Date.now();
  let result: ResetResult = { ok: false, reason: "invalid" };

  sqlite.transaction(() => {
    const row = db.select().from(passwordResets).where(eq(passwordResets.id, id)).limit(1).get();
    if (!row || row.usedAt) return;
    if (row.expiresAt.getTime() <= now) {
      result = { ok: false, reason: "expired" };
      return;
    }
    db.update(users)
      .set({ passwordHash: hashPassword(newPassword), updatedAt: new Date(now) })
      .where(eq(users.id, row.userId))
      .run();
    db.update(passwordResets).set({ usedAt: new Date(now) }).where(eq(passwordResets.id, id)).run();
    sqlite.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.userId);
    result = { ok: true, userId: row.userId };
  })();

  return result;
}

export function purgeExpiredResets(): void {
  getSqlite()
    .prepare("DELETE FROM password_resets WHERE expires_at < ? OR used_at IS NOT NULL")
    .run(Date.now() - 24 * 3600 * 1000);
}
