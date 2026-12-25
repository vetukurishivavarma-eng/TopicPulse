import type { NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { resetPasswordWithToken } from "@/lib/auth/reset";
import { createSession, getUserRowById, mapUser } from "@/lib/auth/session";
import { hashIp } from "@/lib/crypto";
import { ApiError, enforceRateLimit, getClientIp, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { resetPasswordSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const data = await parseJson(req, resetPasswordSchema);
    await enforceRateLimit(req, "password-reset", 10, 900);

    const result = resetPasswordWithToken(data.token, data.password);
    if (!result.ok) {
      throw new ApiError(400, "INVALID_TOKEN", "This reset link is invalid or has expired. Request a new one.");
    }

    const ip = getClientIp(req);
    await createSession(result.userId, { ipHash: hashIp(ip), userAgent: req.headers.get("user-agent") ?? undefined });
    audit({ userId: result.userId, action: "auth.password_reset", ip });

    const row = getUserRowById(result.userId);
    if (!row) throw new ApiError(404, "USER_NOT_FOUND", "Account not found.");
    return jsonOk({ user: mapUser(row) });
  } catch (error) {
    return handleRouteError(error);
  }
}
