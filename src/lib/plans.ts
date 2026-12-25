import type { PlanId } from "./types";

export interface PlanSource {
  plan: string;
  planStatus: string;
  planRenewsAt: number | null;
  trialEndsAt?: number | null;
}

export const TRIAL_PLAN: PlanId = "pro";

export function isTrialActive(user: Pick<PlanSource, "trialEndsAt">, now = Date.now()): boolean {
  return typeof user.trialEndsAt === "number" && user.trialEndsAt > now;
}

export function effectivePlan(user: PlanSource, now = Date.now()): PlanId {
  if (user.plan === "pro" || user.plan === "elite") {
    const active =
      user.planStatus === "active" || user.planStatus === "trialing" || user.planStatus === "canceled";
    if (active && (user.planRenewsAt === null || user.planRenewsAt > now)) return user.plan;
  }
  if (isTrialActive(user, now)) return TRIAL_PLAN;
  return "free";
}

export function isPlanActive(user: PlanSource, now = Date.now()): boolean {
  return effectivePlan(user, now) !== "free";
}
