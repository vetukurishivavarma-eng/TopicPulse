import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/guard";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { hashIp } from "@/lib/crypto";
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
import { changePasswordSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    await enforceRateLimit(req, "password-change", 5, 600);
    const data = await parseJson(req, changePasswordSchema);
    const db = getDb();
    const row = db.select().from(users).where(eq(users.id, user.id)).limit(1).get();
    if (!row) throw new ApiError(404, "USER_NOT_FOUND", "Account not found.");
    if (!verifyPassword(data.currentPassword, row.passwordHash)) {
      throw new ApiError(400, "INVALID_PASSWORD", "Current password is incorrect.");
    }
    db.update(users)
      .set({ passwordHash: hashPassword(data.newPassword), updatedAt: new Date() })
      .where(eq(users.id, user.id))
      .run();
    getSqlite().prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
    const ip = getClientIp(req);
    await createSession(user.id, { ipHash: hashIp(ip), userAgent: req.headers.get("user-agent") ?? undefined });
    audit({ userId: user.id, action: "auth.password_changed", ip });
    return jsonOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
