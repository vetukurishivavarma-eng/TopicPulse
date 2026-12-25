import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getUsage } from "@/lib/account";
import { requireUser } from "@/lib/auth/guard";
import { getDb } from "@/lib/db";
import { holdings } from "@/lib/db/schema";
import { ApiError, enforceSameOrigin, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { holdingUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const data = await parseJson(req, holdingUpdateSchema);
    if (data.quantity === undefined && data.avgPrice === undefined) {
      throw new ApiError(400, "VALIDATION", "Provide quantity or average price to update.");
    }
    const db = getDb();
    const row = db
      .select({ id: holdings.id })
      .from(holdings)
      .where(and(eq(holdings.id, id), eq(holdings.userId, user.id)))
      .limit(1)
      .get();
    if (!row) throw new ApiError(404, "NOT_FOUND", "Holding not found.");
    db.update(holdings)
      .set({
        ...(data.quantity !== undefined ? { quantity: data.quantity } : {}),
        ...(data.avgPrice !== undefined ? { avgPrice: data.avgPrice } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(holdings.id, id), eq(holdings.userId, user.id)))
      .run();
    return jsonOk({ ok: true, usage: getUsage(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    enforceSameOrigin(req);
    const { id } = await params;
    const result = getDb()
      .delete(holdings)
      .where(and(eq(holdings.id, id), eq(holdings.userId, user.id)))
      .run();
    if (result.changes === 0) throw new ApiError(404, "NOT_FOUND", "Holding not found.");
    return jsonOk({ ok: true, usage: getUsage(user.id) });
  } catch (error) {
    return handleRouteError(error);
  }
}
