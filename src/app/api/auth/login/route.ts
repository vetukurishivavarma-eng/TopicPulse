import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { createSession, mapUser } from "@/lib/auth/session";
import { dummyVerify, verifyPassword } from "@/lib/auth/password";
import { audit } from "@/lib/audit";
import { hashIp } from "@/lib/crypto";
import { ApiError, enforceRateLimit, getClientIp, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const data = await parseJson(req, loginSchema);
    await enforceRateLimit(req, "login", 10, 600, data.email);
    const ip = getClientIp(req);
    const db = getDb();
    const row = db.select().from(users).where(eq(users.email, data.email)).limit(1).get();

    if (!row) {
      dummyVerify(data.password);
      audit({ action: "auth.login_failed", meta: { reason: "unknown_email" }, ip });
      throw new ApiError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    }
    if (!verifyPassword(data.password, row.passwordHash)) {
      audit({ userId: row.id, action: "auth.login_failed", meta: { reason: "bad_password" }, ip });
      throw new ApiError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    }

    await createSession(row.id, { ipHash: hashIp(ip), userAgent: req.headers.get("user-agent") ?? undefined });
    audit({ userId: row.id, action: "auth.login", ip });
    return jsonOk({ user: mapUser(row) });
  } catch (error) {
    return handleRouteError(error);
  }
}
