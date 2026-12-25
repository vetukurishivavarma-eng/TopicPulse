import { and, eq, isNull, lte } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { getDb } from "@/lib/db";
import { userAlerts } from "@/lib/db/schema";
import { enforceSameOrigin, handleRouteError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    enforceSameOrigin(req);
    const result = getDb()
      .update(userAlerts)
      .set({ readAt: new Date() })
      .where(and(eq(userAlerts.userId, user.id), isNull(userAlerts.readAt), lte(userAlerts.visibleAt, new Date())))
      .run();
    return jsonOk({ ok: true, updated: result.changes, unreadCount: 0 });
  } catch (error) {
    return handleRouteError(error);
  }
}
