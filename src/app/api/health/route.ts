import { NextResponse } from "next/server";
import { getSqlite } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    getSqlite().prepare("SELECT 1").get();
    return NextResponse.json(
      { ok: true, service: "topicpulse", db: "ok", time: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[health] db check failed:", error);
    return NextResponse.json(
      { ok: false, service: "topicpulse", db: "error", time: new Date().toISOString() },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
