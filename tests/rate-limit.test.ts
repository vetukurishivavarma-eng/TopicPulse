import { beforeEach, describe, expect, it } from "vitest";
import { clearRateLimits, rateLimit } from "@/lib/rate-limit";

describe("rateLimit (in-memory fallback)", () => {
  beforeEach(() => {
    clearRateLimits();
  });

  it("allows requests up to the limit and blocks the next one", async () => {
    const first = await rateLimit("login:1.2.3.4", 3, 60);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(2);

    expect((await rateLimit("login:1.2.3.4", 3, 60)).allowed).toBe(true);
    const third = await rateLimit("login:1.2.3.4", 3, 60);
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);

    const fourth = await rateLimit("login:1.2.3.4", 3, 60);
    expect(fourth.allowed).toBe(false);
    expect(fourth.resetSec).toBeGreaterThan(0);
  });

  it("tracks separate buckets independently", async () => {
    await rateLimit("signup:user@example.com", 1, 60);
    expect((await rateLimit("signup:user@example.com", 1, 60)).allowed).toBe(false);
    expect((await rateLimit("signup:other@example.com", 1, 60)).allowed).toBe(true);
  });
});
