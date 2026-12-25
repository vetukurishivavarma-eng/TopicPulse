import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getUsage } from "@/lib/account";
import { requireUser } from "@/lib/auth/guard";
import { getDb } from "@/lib/db";
import { userKeywords } from "@/lib/db/schema";
import { ApiError, enforceSameOrigin, handleRouteError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    enforceSameOrigin(req);
    const { id } = await params;
    const result = getDb()
      .delete(userKeywords)
      .where(and(eq(userKeywords.id, id), eq(userKeywords.userId, user.id)))
      .run();
    if (result.changes === 0) throw new ApiError(404, "NOT_FOUND", "Keyword not found.");
    return jsonOk({ ok: true, usage: getUsage(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}
