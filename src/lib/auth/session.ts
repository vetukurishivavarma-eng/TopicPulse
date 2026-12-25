import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "../db";
import { sessions, users } from "../db/schema";
import { env } from "../env";
import { randomToken, sha256Hex } from "../crypto";
import { effectivePlan } from "../plans";
import type { PublicUser } from "../types";

export const SESSION_COOKIE = "tp_session";
export type UserRow = typeof users.$inferSelect;

const SECURE_COOKIES = env.isProd && env.appUrl.startsWith("https://");

export function mapUser(row: UserRow, now = Date.now()): PublicUser {
  const planRenewsAt = row.planRenewsAt ? row.planRenewsAt.getTime() : null;
  const trialEndsAt = row.trialEndsAt ? row.trialEndsAt.getTime() : null;
  const effective = effectivePlan({ plan: row.plan, planStatus: row.planStatus, planRenewsAt, trialEndsAt }, now);
  const paidActive = row.plan !== "free" && effective === row.plan;
  const trialing = !paidActive && effective !== "free" && trialEndsAt !== null && trialEndsAt > now;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    timezone: row.timezone,
    plan: row.plan,
    effectivePlan: effective,
    planStatus: row.planStatus,
    planRenewsAt,
    trialEndsAt,
    trialing,
    notifyPush: row.notifyPush,
    notifyEmail: row.notifyEmail,
    notifyInapp: row.notifyInapp,
    minImpact: row.minImpact,
    onboarded: row.onboarded,
    createdAt: row.createdAt.getTime(),
  };
}

export async function createSession(userId: string, meta: { ipHash?: string; userAgent?: string } = {}): Promise<void> {
  const token = randomToken(32);
  const id = sha256Hex(token);
  const expiresAt = new Date(Date.now() + env.sessionDays * 24 * 3600 * 1000);
  getDb()
    .insert(sessions)
    .values({
      id,
      userId,
      expiresAt,
      createdAt: new Date(),
      ipHash: meta.ipHash ?? null,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
    })
    .run();
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: SECURE_COOKIES,
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      getDb().delete(sessions).where(eq(sessions.id, sha256Hex(token))).run();
    } catch {
      /* ignore */
    }
  }
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: SECURE_COOKIES,
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<PublicUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const db = getDb();
    const rows = db
      .select({ session: sessions, user: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.id, sha256Hex(token)))
      .limit(1)
      .all();
    const row = rows[0];
    if (!row) return null;
    if (row.session.expiresAt.getTime() <= Date.now()) {
      db.delete(sessions).where(eq(sessions.id, row.session.id)).run();
      return null;
    }
    return mapUser(row.user);
  } catch (error) {
    console.error("[session] lookup failed:", error);
    return null;
  }
}

export function getUserRowById(userId: string): UserRow | null {
  const rows = getDb().select().from(users).where(eq(users.id, userId)).limit(1).all();
  return rows[0] ?? null;
}
