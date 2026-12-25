import Redis from "ioredis";
import { env } from "./env";

interface Entry {
  value: unknown;
  expiresAt: number;
}

const store = globalThis as unknown as {
  __tpCache?: Map<string, Entry>;
  __tpRedis?: Redis | null;
  __tpRedisTried?: boolean;
};

const MAX_ENTRIES = 5000;

function memory(): Map<string, Entry> {
  if (!store.__tpCache) store.__tpCache = new Map();
  return store.__tpCache;
}

export function getRedis(): Redis | null {
  if (!env.redisUrl) return null;
  if (store.__tpRedisTried) return store.__tpRedis ?? null;
  store.__tpRedisTried = true;
  try {
    const client = new Redis(env.redisUrl, {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      lazyConnect: false,
    });
    client.on("error", () => {
      /* fall back to in-memory cache silently */
    });
    store.__tpRedis = client;
    return client;
  } catch {
    store.__tpRedis = null;
    return null;
  }
}

function prune(): void {
  const map = memory();
  if (map.size <= MAX_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of map) {
    if (entry.expiresAt <= now) map.delete(key);
  }
  while (map.size > MAX_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch {
      /* fall back to memory */
    }
  }
  const entry = memory().get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memory().delete(key);
    return null;
  }
  return entry.value as T;
}

export async function cacheSet(key: string, value: unknown, ttlSec: number): Promise<void> {
  memory().set(key, { value, expiresAt: Date.now() + ttlSec * 1000 });
  prune();
  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(value), "EX", Math.max(1, Math.floor(ttlSec)));
    } catch {
      /* memory already updated */
    }
  }
}

export async function cacheDel(key: string): Promise<void> {
  memory().delete(key);
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(key);
    } catch {
      /* ignore */
    }
  }
}

export async function cacheRemember<T>(key: string, ttlSec: number, loader: () => Promise<T> | T): Promise<T> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) return cached;
  const value = await loader();
  await cacheSet(key, value, ttlSec);
  return value;
}

export function clearMemoryCache(): void {
  memory().clear();
}
