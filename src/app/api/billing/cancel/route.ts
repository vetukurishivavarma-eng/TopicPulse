import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { cancelSubscription } from "@/lib/billing";
import { enforceSameOrigin, handleRouteError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    enforceSameOrigin(req);
    const updated = cancelSubscription(user.id);
    return jsonOk({ user: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}
