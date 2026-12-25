import type { NextRequest } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";
import { ApiError, handleRouteError, jsonOk } from "@/lib/http";
import { runTick } from "@/lib/tick";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function providedSecret(req: NextRequest): string {
  const auth = req.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return req.headers.get("x-cron-secret")?.trim() ?? "";
}

async function handle(req: NextRequest) {
  try {
    if (!env.cronSecret) throw new ApiError(503, "CRON_UNAVAILABLE", "CRON_SECRET is not configured.");
    const provided = providedSecret(req);
    if (!provided || !safeEqual(provided, env.cronSecret)) {
      throw new ApiError(401, "UNAUTHORIZED", "Invalid cron secret.");
    }
    const force = req.nextUrl.searchParams.get("force") === "1";
    const summary = await runTick({ force });
    return jsonOk(summary);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  return handle(req);
}

export async function GET(req: NextRequest) {
  return handle(req);
}
