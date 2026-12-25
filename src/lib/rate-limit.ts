import { getRedis } from "./cache";

interface Window {
  count: number;
  resetAt: number;
}

const store = globalThis as unknown as { __tpRate?: Map<string, Window> };

function windows(): Map<string, Window> {
  if (!store.__tpRate) store.__tpRate = new Map();
  return store.__tpRate;
}

function memoryLimit(key: string, limit: number, windowSec: number): { allowed: boolean; remaining: number; resetSec: number } {
  const map = windows();
  const now = Date.now();
  if (map.size > 10000) {
    for (const [k, w] of map) if (w.resetAt <= now) map.delete(k);
  }
  const existing = map.get(key);
  if (!existing || existing.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { allowed: true, remaining: limit - 1, resetSec: windowSec };
  }
  existing.count += 1;
  const resetSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return { allowed: existing.count <= limit, remaining: Math.max(0, limit - existing.count), resetSec };
}

export async function rateLimit(
  key: string,
  limit: number,
  windowSec: number,
): Promise<{ allowed: boolean; remaining: number; resetSec: number }> {
  const redis = getRedis();
  if (redis) {
    try {
      const bucket = `${key}:${Math.floor(Date.now() / (windowSec * 1000))}`;
      const count = await redis.incr(`rl:${bucket}`);
      if (count === 1) await redis.expire(`rl:${bucket}`, windowSec + 1);
      return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetSec: windowSec };
    } catch {
      /* fall back to memory */
    }
  }
  return memoryLimit(key, limit, windowSec);
}

export function clearRateLimits(): void {
  windows().clear();
}
