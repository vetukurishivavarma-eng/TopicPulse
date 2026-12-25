import type { NextRequest } from "next/server";
import { destroySession, getSessionUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { enforceSameOrigin, getClientIp, handleRouteError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    enforceSameOrigin(req);
    const user = await getSessionUser();
    await destroySession();
    if (user) audit({ userId: user.id, action: "auth.logout", ip: getClientIp(req) });
    return jsonOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
