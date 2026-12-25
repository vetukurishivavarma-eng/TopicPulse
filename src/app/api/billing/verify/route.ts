import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { verifyAndActivate } from "@/lib/billing";
import { enforceRateLimit, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { verifyPaymentSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    await enforceRateLimit(req, "billing-verify", 30, 60);
    const data = await parseJson(req, verifyPaymentSchema);
    const updated = await verifyAndActivate(user.id, data);
    return jsonOk({ user: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}
