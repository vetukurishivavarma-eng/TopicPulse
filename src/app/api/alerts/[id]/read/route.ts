import { and, eq, isNull } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getAlertForUser, getUnreadCount } from "@/lib/alerts/queries";
import { requireUser } from "@/lib/auth/guard";
import { getDb } from "@/lib/db";
import { userAlerts } from "@/lib/db/schema";
import { ApiError, enforceSameOrigin, handleRouteError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    enforceSameOrigin(req);
    const { id } = await params;
    if (!getAlertForUser(user.id, id)) throw new ApiError(404, "NOT_FOUND", "Alert not found.");
    getDb()
      .update(userAlerts)
      .set({ readAt: new Date() })
      .where(and(eq(userAlerts.userId, user.id), eq(userAlerts.alertId, id), isNull(userAlerts.readAt)))
      .run();
    return jsonOk({ ok: true, unreadCount: getUnreadCount(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}
