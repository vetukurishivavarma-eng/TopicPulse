import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { createSession, getUserRowById, mapUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { audit } from "@/lib/audit";
import { hashIp, randomId } from "@/lib/crypto";
import { env } from "@/lib/env";
import { sendWelcomeEmail } from "@/lib/notify/lifecycle";
import { TRIAL_PLAN } from "@/lib/plans";
import { ApiError, enforceRateLimit, getClientIp, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { signupSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const data = await parseJson(req, signupSchema);
    await enforceRateLimit(req, "signup", 5, 600, data.email);

    const db = getDb();
    const existing = db.select({ id: users.id }).from(users).where(eq(users.email, data.email)).limit(1).get();
    if (existing) {
      throw new ApiError(409, "EMAIL_TAKEN", "An account with this email already exists. Try signing in.");
    }

    const id = randomId();
    const now = new Date();
    const trialEndsAt = env.trialDays > 0 ? new Date(now.getTime() + env.trialDays * 24 * 3600 * 1000) : null;
    try {
      db.insert(users)
        .values({
          id,
          email: data.email,
          passwordHash: hashPassword(data.password),
          name: data.name,
          plan: "free",
          planStatus: "active",
          trialEndsAt,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    } catch (error) {
      if (String((error as Error).message ?? "").toUpperCase().includes("UNIQUE")) {
        throw new ApiError(409, "EMAIL_TAKEN", "An account with this email already exists. Try signing in.");
      }
      throw error;
    }

    const ip = getClientIp(req);
    await createSession(id, { ipHash: hashIp(ip), userAgent: req.headers.get("user-agent") ?? undefined });
    audit({
      userId: id,
      action: "auth.signup",
      ip,
      meta: trialEndsAt ? { trialPlan: TRIAL_PLAN, trialEndsAt: trialEndsAt.getTime() } : undefined,
    });
    await sendWelcomeEmail({
      id,
      email: data.email,
      name: data.name,
      trialDays: trialEndsAt ? env.trialDays : 0,
      upgradeUrl: `${env.appUrl}/pricing`,
    });

    const row = getUserRowById(id);
    if (!row) throw new ApiError(500, "INTERNAL", "Could not create your account.");
    return jsonOk({ user: mapUser(row) }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
