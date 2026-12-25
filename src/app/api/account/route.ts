import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getUsage } from "@/lib/account";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/guard";
import { verifyPassword } from "@/lib/auth/password";
import { destroySession, mapUser } from "@/lib/auth/session";
import { getDb, getSqlite } from "@/lib/db";
import { users } from "@/lib/db/schema";
import {
  ApiError,
  enforceRateLimit,
  getClientIp,
  handleRouteError,
  jsonOk,
  parseJson,
} from "@/lib/http";
import { accountUpdateSchema, deleteAccountSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, accountUpdateSchema);
    if (data.timezone) {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: data.timezone }).format(new Date());
      } catch {
        throw new ApiError(400, "INVALID_TIMEZONE", "Choose a valid timezone.");
      }
    }
    const changes: Record<string, unknown> = { updatedAt: new Date() };
    if (data.name !== undefined) changes.name = data.name;
    if (data.timezone !== undefined) changes.timezone = data.timezone;
    if (data.notifyPush !== undefined) changes.notifyPush = data.notifyPush;
    if (data.notifyEmail !== undefined) changes.notifyEmail = data.notifyEmail;
    if (data.notifyInapp !== undefined) changes.notifyInapp = data.notifyInapp;
    if (data.minImpact !== undefined) changes.minImpact = data.minImpact;
    if (data.onboarded !== undefined) changes.onboarded = data.onboarded;

    const db = getDb();
    db.update(users).set(changes).where(eq(users.id, user.id)).run();
    const row = db.select().from(users).where(eq(users.id, user.id)).limit(1).get();
    if (!row) throw new ApiError(404, "USER_NOT_FOUND", "Account not found.");
    return jsonOk({ user: mapUser(row), usage: getUsage(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireUser();
    await enforceRateLimit(req, "account-delete", 5, 600);
    const data = await parseJson(req, deleteAccountSchema);
    const db = getDb();
    const row = db.select().from(users).where(eq(users.id, user.id)).limit(1).get();
    if (!row) throw new ApiError(404, "USER_NOT_FOUND", "Account not found.");
    if (!verifyPassword(data.password, row.passwordHash)) {
      audit({ userId: user.id, action: "account.delete_failed", ip: getClientIp(req) });
      throw new ApiError(400, "INVALID_PASSWORD", "Password is incorrect.");
    }

    const plan = user.effectivePlan;
    const sqlite = getSqlite();
    sqlite.transaction(() => {
      sqlite.prepare("UPDATE payments SET user_id = NULL WHERE user_id = ?").run(user.id);
      sqlite.prepare("DELETE FROM audit_logs WHERE user_id = ?").run(user.id);
      sqlite.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    })();
    audit({ action: "account.deleted", meta: { previousPlan: plan }, ip: getClientIp(req) });
    await destroySession();
    return jsonOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
