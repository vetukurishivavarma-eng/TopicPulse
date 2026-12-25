import { describe, expect, it } from "vitest";
import { hashPassword, validatePasswordStrength, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("stores a versioned scrypt hash with salt and verifies the right password", () => {
    const password = "CorrectHorse9Battery";
    const hash = hashPassword(password);
    expect(hash.startsWith("scrypt$16384$8$1$")).toBe(true);
    expect(hash).not.toContain(password);
    expect(verifyPassword(password, hash)).toBe(true);
    expect(verifyPassword("WrongPassword1", hash)).toBe(false);
  });

  it("uses a unique salt per hash", () => {
    const first = hashPassword("SamePassword1");
    const second = hashPassword("SamePassword1");
    expect(first).not.toBe(second);
    expect(verifyPassword("SamePassword1", first)).toBe(true);
    expect(verifyPassword("SamePassword1", second)).toBe(true);
  });

  it("rejects malformed stored hashes", () => {
    expect(verifyPassword("anything", "")).toBe(false);
    expect(verifyPassword("anything", "plain-text-password")).toBe(false);
    expect(verifyPassword("anything", "scrypt$1$2$3$bad")).toBe(false);
  });

  it("validates password strength rules", () => {
    expect(validatePasswordStrength("short1")).toMatch(/at least 8/);
    expect(validatePasswordStrength("onlyletters")).toMatch(/letter and one number/);
    expect(validatePasswordStrength("12345678")).toMatch(/letter and one number/);
    expect(validatePasswordStrength("GoodPass1")).toBeNull();
  });
});
