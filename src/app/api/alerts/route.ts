import type { NextRequest } from "next/server";
import { getAlertsFeed } from "@/lib/alerts/queries";
import { requireUser } from "@/lib/auth/guard";
import { ApiError, enforceRateLimit, handleRouteError, jsonOk } from "@/lib/http";
import { alertQuerySchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    await enforceRateLimit(req, "alerts-feed", 240, 60);
    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const parsed = alertQuerySchema.safeParse(raw);
    if (!parsed.success) {
      throw new ApiError(400, "VALIDATION", parsed.error.issues[0]?.message ?? "Invalid query.");
    }
    return jsonOk(getAlertsFeed(user.id, parsed.data));
  } catch (error) {
    return handleRouteError(error);
  }
}
