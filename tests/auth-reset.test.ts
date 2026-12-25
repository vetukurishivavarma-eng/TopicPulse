import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { passwordResetEmail } from "@/lib/notify/templates";

type DbModule = typeof import("@/lib/db");
type ResetModule = typeof import("@/lib/auth/reset");
type PasswordModule = typeof import("@/lib/auth/password");

let db: DbModule;
let reset: ResetModule;
let pw: PasswordModule;

function insertUser(id: string, email: string, password: string, now = Date.now()): void {
  db.getSqlite()
    .prepare(
      "INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(id, email, pw.hashPassword(password), "Test User", now, now);
}

function passwordHashOf(id: string): string {
  return (db.getSqlite().prepare("SELECT password_hash FROM users WHERE id = ?").get(id) as { password_hash: string })
    .password_hash;
}

function sessionCount(userId: string): number {
  return (db.getSqlite().prepare("SELECT COUNT(*) AS c FROM sessions WHERE user_id = ?").get(userId) as { c: number }).c;
}

describe("password reset flow (in-memory database)", () => {
  beforeAll(async () => {
    process.env.DB_PATH = ":memory:";
    process.env.DEMO_MODE = "false";
    vi.resetModules();
    db = await import("@/lib/db");
    reset = await import("@/lib/auth/reset");
    pw = await import("@/lib/auth/password");
  });

  afterAll(() => {
    db.closeDb();
  });

  it("resets the password, revokes sessions and burns the token", () => {
    insertUser("u-reset-1", "reset1@example.test", "OldPass123");
    db.getSqlite()
      .prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run("sess-1", "u-reset-1", Date.now() + 86_400_000, Date.now());
    expect(sessionCount("u-reset-1")).toBe(1);

    const { token, expiresAt } = reset.createPasswordReset("u-reset-1");
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now() + 25 * 60 * 1000);
    const stored = db.getSqlite().prepare("SELECT id FROM password_resets WHERE user_id = ?").get("u-reset-1") as {
      id: string;
    };
    expect(stored.id).not.toBe(token);

    const result = reset.resetPasswordWithToken(token, "NewPass456");
    expect(result).toEqual({ ok: true, userId: "u-reset-1" });
    expect(pw.verifyPassword("OldPass123", passwordHashOf("u-reset-1"))).toBe(false);
    expect(pw.verifyPassword("NewPass456", passwordHashOf("u-reset-1"))).toBe(true);
    expect(sessionCount("u-reset-1")).toBe(0);

    const reused = reset.resetPasswordWithToken(token, "Another789");
    expect(reused).toEqual({ ok: false, reason: "invalid" });
    expect(pw.verifyPassword("NewPass456", passwordHashOf("u-reset-1"))).toBe(true);
  });

  it("invalidates the previous token when a new one is requested", () => {
    insertUser("u-reset-2", "reset2@example.test", "OldPass123");
    const first = reset.createPasswordReset("u-reset-2");
    const second = reset.createPasswordReset("u-reset-2");

    expect(reset.resetPasswordWithToken(first.token, "NewPass456")).toEqual({ ok: false, reason: "invalid" });
    expect(reset.resetPasswordWithToken(second.token, "NewPass456")).toEqual({ ok: true, userId: "u-reset-2" });
  });

  it("rejects unknown and expired tokens without touching the password", () => {
    insertUser("u-reset-3", "reset3@example.test", "OldPass123");
    const unknown = reset.resetPasswordWithToken("x".repeat(43), "NewPass456");
    expect(unknown).toEqual({ ok: false, reason: "invalid" });

    const { token } = reset.createPasswordReset("u-reset-3");
    db.getSqlite().prepare("UPDATE password_resets SET expires_at = ? WHERE user_id = ?").run(Date.now() - 1000, "u-reset-3");
    expect(reset.resetPasswordWithToken(token, "NewPass456")).toEqual({ ok: false, reason: "expired" });
    expect(pw.verifyPassword("OldPass123", passwordHashOf("u-reset-3"))).toBe(true);
  });

  it("purges used and expired reset rows", () => {
    insertUser("u-reset-4", "reset4@example.test", "OldPass123");
    const { token } = reset.createPasswordReset("u-reset-4");
    expect(reset.resetPasswordWithToken(token, "NewPass456").ok).toBe(true);
    reset.purgeExpiredResets();
    const remaining = (
      db.getSqlite().prepare("SELECT COUNT(*) AS c FROM password_resets WHERE user_id = ?").get("u-reset-4") as {
        c: number;
      }
    ).c;
    expect(remaining).toBe(0);
  });
});

describe("passwordResetEmail template", () => {
  it("renders the reset link and escapes user-provided values", () => {
    const url = "https://topicpulse.app/reset-password?token=abc123&x=1";
    const mail = passwordResetEmail({ name: "Aarav <Admin> & Co", url, ttlMin: 30 });
    expect(mail.subject).toContain("password");
    expect(mail.text).toContain(url);
    expect(mail.html).toContain("Aarav &lt;Admin&gt; &amp; Co");
    expect(mail.html).toContain("token=abc123&amp;x=1");
    expect(mail.html).toContain("30 minutes");
    expect(mail.html).not.toContain("<Admin>");
  });
});
