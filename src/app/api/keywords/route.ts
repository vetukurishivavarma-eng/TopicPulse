import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getUsage } from "@/lib/account";
import { requireUser } from "@/lib/auth/guard";
import { PLANS } from "@/lib/catalog";
import { randomId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { userKeywords } from "@/lib/db/schema";
import { ApiError, handleRouteError, jsonOk, parseJson } from "@/lib/http";
import { keywordCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const rows = getDb().select().from(userKeywords).where(eq(userKeywords.userId, user.id)).all();
    return jsonOk({
      items: rows.map((row) => ({ id: row.id, keyword: row.keyword, createdAt: row.createdAt.getTime() })),
      usage: getUsage(user.id),
      limit: PLANS[user.effectivePlan].maxKeywords,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const data = await parseJson(req, keywordCreateSchema);
    const plan = PLANS[user.effectivePlan];
    if (plan.maxKeywords === 0) {
      throw new ApiError(403, "PLAN_LIMIT", "Custom keyword alerts are available on Pro and Elite plans.");
    }
    const db = getDb();
    const existing = db.select().from(userKeywords).where(eq(userKeywords.userId, user.id)).all();
    if (existing.some((row) => row.keyword === data.keyword)) {
      throw new ApiError(409, "KEYWORD_EXISTS", "You are already tracking that keyword.");
    }
    if (existing.length >= plan.maxKeywords) {
      throw new ApiError(403, "PLAN_LIMIT", `Your plan allows up to ${plan.maxKeywords} custom keywords. Upgrade for more.`);
    }
    const id = randomId();
    db.insert(userKeywords).values({ id, userId: user.id, keyword: data.keyword, createdAt: new Date() }).run();
    return jsonOk({ ok: true, id, keyword: data.keyword, usage: getUsage(user.id) }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
