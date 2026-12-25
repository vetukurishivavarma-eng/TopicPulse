import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { createPasswordReset, RESET_TOKEN_TTL_MIN } from "@/lib/auth/reset";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { enforceRateLimit, getClientIp, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { sendEmail } from "@/lib/notify/email";
import { passwordResetEmail } from "@/lib/notify/templates";
import { forgotPasswordSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GENERIC_MESSAGE =
  "If an account exists for that email, we've sent a password reset link. Check your inbox and spam folder.";

export async function POST(req: NextRequest) {
  try {
    const data = await parseJson(req, forgotPasswordSchema);
    await enforceRateLimit(req, "forgot-password", 5, 900);
    await enforceRateLimit(req, "forgot-password-email", 3, 900, data.email);

    const db = getDb();
    const row = db.select().from(users).where(eq(users.email, data.email)).limit(1).get();
    const ip = getClientIp(req);
    let devResetUrl: string | undefined;

    if (row) {
      const { token } = createPasswordReset(row.id);
      const url = `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
      const mail = passwordResetEmail({ name: row.name, url, ttlMin: RESET_TOKEN_TTL_MIN });
      await sendEmail(row.email, mail.subject, mail.text, mail.html);
      audit({ userId: row.id, action: "auth.password_reset_requested", ip });
      if (!env.isProd) devResetUrl = url;
    } else {
      audit({ action: "auth.password_reset_unknown_email", ip });
    }

    return jsonOk({ ok: true, message: GENERIC_MESSAGE, ...(devResetUrl ? { devResetUrl } : {}) });
  } catch (error) {
    return handleRouteError(error);
  }
}
