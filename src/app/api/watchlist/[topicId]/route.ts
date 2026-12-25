import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getUsage } from "@/lib/account";
import { requireUser } from "@/lib/auth/guard";
import { getDb } from "@/lib/db";
import { watchlistItems } from "@/lib/db/schema";
import { enforceSameOrigin, handleRouteError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ topicId: string }> }) {
  try {
    const user = await requireUser();
    enforceSameOrigin(req);
    const { topicId } = await params;
    getDb()
      .delete(watchlistItems)
      .where(and(eq(watchlistItems.userId, user.id), eq(watchlistItems.topicId, topicId)))
      .run();
    return jsonOk({ ok: true, topicId, usage: getUsage(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}
