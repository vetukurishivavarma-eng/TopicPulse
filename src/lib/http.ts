import { NextRequest, NextResponse } from "next/server";
import type { ZodType } from "zod";
import { ApiError } from "./errors";
import { env } from "./env";

export { ApiError };

const NO_STORE = { "Cache-Control": "no-store" };

export function jsonOk<T>(data: T, init?: { status?: number; headers?: Record<string, string> }): NextResponse {
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers: { ...NO_STORE, ...(init?.headers ?? {}) },
  });
}

export function jsonError(status: number, code: string, message: string, headers?: Record<string, string>): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status, headers: { ...NO_STORE, ...(headers ?? {}) } });
}

export function handleRouteError(error: unknown): NextResponse {
  if (error instanceof ApiError) return jsonError(error.status, error.code, error.message);
  console.error("[api] unhandled error:", error);
  return jsonError(500, "INTERNAL", "Something went wrong. Please try again.");
}

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) return env.trustProxy ? parts[0] : parts[parts.length - 1];
  }
  return req.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export function enforceSameOrigin(req: NextRequest): void {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;
  if (req.headers.get("x-requested-with") !== "topicpulse") {
    throw new ApiError(403, "CSRF", "Missing required request header.");
  }
  const origin = req.headers.get("origin");
  if (!origin) return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError(403, "CSRF", "Invalid request origin.");
  }
  if (!host || originHost !== host) {
    throw new ApiError(403, "CSRF", "Cross-origin request blocked.");
  }
}

export async function parseJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  enforceSameOrigin(req);
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, "VALIDATION", parsed.error.issues[0]?.message ?? "Invalid input.");
  }
  return parsed.data;
}

export async function enforceRateLimit(
  req: NextRequest,
  scope: string,
  limit: number,
  windowSec: number,
  extraKey = "",
): Promise<void> {
  const { rateLimit } = await import("./rate-limit");
  const ip = getClientIp(req);
  const key = `${scope}:${ip}${extraKey ? `:${extraKey}` : ""}`;
  const result = await rateLimit(key, limit, windowSec);
  if (!result.allowed) {
    throw new ApiError(429, "RATE_LIMITED", `Too many requests. Try again in ${result.resetSec}s.`);
  }
}
