import type { NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/guard";
import { createCheckout } from "@/lib/billing";
import { enforceRateLimit, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { checkoutSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    await enforceRateLimit(req, "billing-checkout", 15, 60);
    const data = await parseJson(req, checkoutSchema);
    const result = await createCheckout(user, data.plan);
    audit({ userId: user.id, action: "billing.checkout_started", meta: { plan: data.plan, provider: result.mode } });
    return jsonOk(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
