import type { PlanId } from "./types";

export interface PlanSource {
  plan: string;
  planStatus: string;
  planRenewsAt: number | null;
}

export function effectivePlan(user: PlanSource, now = Date.now()): PlanId {
  if (user.plan === "pro" || user.plan === "elite") {
    const active =
      user.planStatus === "active" || user.planStatus === "trialing" || user.planStatus === "canceled";
    if (active && (user.planRenewsAt === null || user.planRenewsAt > now)) return user.plan;
  }
  return "free";
}

export function isPlanActive(user: PlanSource, now = Date.now()): boolean {
  return effectivePlan(user, now) !== "free";
}
