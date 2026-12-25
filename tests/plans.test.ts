import { describe, expect, it } from "vitest";
import { effectivePlan, isPlanActive } from "@/lib/plans";
import { PLANS } from "@/lib/catalog";

const NOW = 1_800_000_000_000;

describe("effectivePlan", () => {
  it("keeps the free plan free", () => {
    expect(effectivePlan({ plan: "free", planStatus: "active", planRenewsAt: null }, NOW)).toBe("free");
  });

  it("returns the paid plan while the period is active", () => {
    expect(effectivePlan({ plan: "pro", planStatus: "active", planRenewsAt: NOW + 1000 }, NOW)).toBe("pro");
    expect(effectivePlan({ plan: "elite", planStatus: "active", planRenewsAt: NOW + 1000 }, NOW)).toBe("elite");
  });

  it("treats a paid plan with no renewal date as active (lifetime/manual)", () => {
    expect(effectivePlan({ plan: "pro", planStatus: "active", planRenewsAt: null }, NOW)).toBe("pro");
  });

  it("downgrades to free once the period has ended", () => {
    expect(effectivePlan({ plan: "pro", planStatus: "active", planRenewsAt: NOW - 1 }, NOW)).toBe("free");
  });

  it("honours the paid period after cancellation until renewal date", () => {
    expect(effectivePlan({ plan: "pro", planStatus: "canceled", planRenewsAt: NOW + 1000 }, NOW)).toBe("pro");
    expect(effectivePlan({ plan: "pro", planStatus: "canceled", planRenewsAt: NOW - 1000 }, NOW)).toBe("free");
  });

  it("treats expired status as free", () => {
    expect(effectivePlan({ plan: "pro", planStatus: "expired", planRenewsAt: NOW + 1000 }, NOW)).toBe("free");
  });

  it("grants Pro during an active trial on the free plan", () => {
    expect(effectivePlan({ plan: "free", planStatus: "active", planRenewsAt: null, trialEndsAt: NOW + 1 }, NOW)).toBe("pro");
    expect(effectivePlan({ plan: "free", planStatus: "active", planRenewsAt: null, trialEndsAt: NOW }, NOW)).toBe("free");
    expect(effectivePlan({ plan: "free", planStatus: "active", planRenewsAt: null, trialEndsAt: NOW - 1 }, NOW)).toBe("free");
    expect(effectivePlan({ plan: "free", planStatus: "active", planRenewsAt: null, trialEndsAt: null }, NOW)).toBe("free");
  });

  it("prefers a live paid plan over the trial, and falls back to the trial when the paid period ends", () => {
    expect(effectivePlan({ plan: "elite", planStatus: "active", planRenewsAt: NOW + 1000, trialEndsAt: NOW + 5000 }, NOW)).toBe("elite");
    expect(effectivePlan({ plan: "pro", planStatus: "active", planRenewsAt: NOW - 1, trialEndsAt: NOW + 5000 }, NOW)).toBe("pro");
    expect(effectivePlan({ plan: "pro", planStatus: "expired", planRenewsAt: null, trialEndsAt: NOW + 5000 }, NOW)).toBe("pro");
  });

  it("isPlanActive mirrors effectivePlan", () => {
    expect(isPlanActive({ plan: "elite", planStatus: "active", planRenewsAt: NOW + 1 }, NOW)).toBe(true);
    expect(isPlanActive({ plan: "free", planStatus: "active", planRenewsAt: null, trialEndsAt: NOW + 1 }, NOW)).toBe(true);
    expect(isPlanActive({ plan: "free", planStatus: "active", planRenewsAt: null }, NOW)).toBe(false);
  });
});

describe("PLANS", () => {
  it("enforces the public pricing limits", () => {
    expect(PLANS.free).toMatchObject({ priceInr: 0, maxTopics: 3, maxHoldings: 0, maxKeywords: 0, delaySec: 900, push: false, email: false });
    expect(PLANS.pro).toMatchObject({ priceInr: 299, maxTopics: 30, maxHoldings: 10, maxKeywords: 2, delaySec: 0, push: true, email: true });
    expect(PLANS.elite).toMatchObject({ priceInr: 799, maxTopics: 200, maxHoldings: 100, maxKeywords: 10, delaySec: 0, push: true, email: true });
  });
});
