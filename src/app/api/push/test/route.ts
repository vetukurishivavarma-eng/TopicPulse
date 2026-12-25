import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { ApiError, enforceRateLimit, enforceSameOrigin, handleRouteError, jsonOk } from "@/lib/http";
import { sendPushToUser } from "@/lib/notify/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    enforceSameOrigin(req);
    if (user.effectivePlan === "free") {
      throw new ApiError(403, "PLAN_LIMIT", "Browser push alerts are available on Pro and Elite plans.");
    }
    await enforceRateLimit(req, "push-test", 3, 300);
    const sent = await sendPushToUser(user.id, {
      title: "TopicPulse test alert",
      body: "Push notifications are working. Real-time alerts will land here.",
      url: "/dashboard",
      tag: "topicpulse-test",
    });
    if (sent === 0) {
      throw new ApiError(400, "NO_SUBSCRIPTION", "No active push subscription found. Enable notifications in this browser first.");
    }
    return jsonOk({ ok: true, sent });
  } catch (error) {
    return handleRouteError(error);
  }
}
