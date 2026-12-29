import { Redis } from "@upstash/redis";
import { z } from "zod";

import { getServerEnv } from "@/lib/env";

export const COUNTRIES_CACHE_KEY = "world-throne:countries:snapshot:v1";

const MAX_MEMORY_CACHE_ENTRIES = 5_000;
const CLAIM_MEMORY_SECONDS = 60;

interface MemoryCacheEntry {
  value: string;
  expiresAt: number;
}

const globalForCache = globalThis as typeof globalThis & {
  __wtMemoryCache?: Map<string, MemoryCacheEntry>;
};

function getMemoryCache(): Map<string, MemoryCacheEntry> {
  if (!globalForCache.__wtMemoryCache) {
    globalForCache.__wtMemoryCache = new Map<string, MemoryCacheEntry>();
  }
  return globalForCache.__wtMemoryCache;
}

function pruneExpiredMemoryEntries(cache: Map<string, MemoryCacheEntry>, now: number) {
  for (const [key, entry] of cache.entries()) {
    if (entry.expiresAt <= now) {
      cache.delete(key);
    }
  }
}

function memoryGet(key: string): string | null {
  const cache = getMemoryCache();
  const entry = cache.get(key);
  if (!entry) return null;

  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }

  return entry.value;
}

function memorySet(key: string, value: string, ttlSeconds: number): void {
  const cache = getMemoryCache();
  const now = Date.now();

  if (cache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    pruneExpiredMemoryEntries(cache, now);
    if (cache.size >= MAX_MEMORY_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      }
    }
  }

  const safeTtlMs = Math.max(1, Math.floor(ttlSeconds)) * 1_000;
  cache.set(key, {
    value,
    expiresAt: now + safeTtlMs,
  });
}

function memorySetNx(key: string, value: string, ttlSeconds: number): boolean {
  if (memoryGet(key) !== null) {
    return false;
  }
  memorySet(key, value, ttlSeconds);
  return true;
}

function memoryDel(key: string): void {
  getMemoryCache().delete(key);
}

let cachedRedisClient: Redis | null = null;
let cachedRedisKey = "";

export function getRedisClient(): Redis | null {
  if (typeof window !== "undefined") {
    return null;
  }

  const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = getServerEnv();
  if (!UPSTASH_REDIS_REST_URL || !UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }

  const key = `${UPSTASH_REDIS_REST_URL}|${UPSTASH_REDIS_REST_TOKEN}`;
  if (cachedRedisClient && cachedRedisKey === key) {
    return cachedRedisClient;
  }

  cachedRedisClient = new Redis({
    url: UPSTASH_REDIS_REST_URL,
    token: UPSTASH_REDIS_REST_TOKEN,
  });
  cachedRedisKey = key;
  return cachedRedisClient;
}

export function isRedisConfigured(): boolean {
  return getRedisClient() !== null;
}

/**
 * Safe cache layer using Upstash Redis when configured, automatically falling back
 * to an in-memory TTL Map cache if credentials are absent or Redis is unreachable.
 */
export const safeCache = {
  async get<T>(key: string, schema?: z.ZodType<T>): Promise<T | null> {
    const redis = getRedisClient();

    if (redis) {
      try {
        const raw = await redis.get<unknown>(key);
        if (raw === null || raw === undefined) return null;
        const parsed =
          typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw;
        if (!schema) return parsed as T;
        const validated = schema.safeParse(parsed);
        return validated.success ? validated.data : null;
      } catch {
        // Fall back to in-memory cache if Redis is unreachable
      }
    }

    const memRaw = memoryGet(key);
    if (memRaw === null) return null;

    try {
      const parsed = JSON.parse(memRaw) as unknown;
      if (!schema) return parsed as T;
      const validated = schema.safeParse(parsed);
      return validated.success ? validated.data : null;
    } catch {
      return null;
    }
  },

  async set(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
    const serialized = JSON.stringify(value);
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    memorySet(key, serialized, safeTtl);

    const redis = getRedisClient();
    if (!redis) {
      return true;
    }

    try {
      await redis.set(key, serialized, { ex: safeTtl });
      return true;
    } catch {
      return true;
    }
  },

  async setNx(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    const redis = getRedisClient();

    if (redis) {
      try {
        const result = await redis.set(key, value, { ex: safeTtl, nx: true });
        return result === "OK";
      } catch {
        // Fall back to in-memory NX lock if Redis is unreachable
      }
    }

    return memorySetNx(key, value, safeTtl);
  },

  /**
   * Whoever asks first keeps the key until it expires. Says who has it, and
   * whether that was decided just now.
   */
  async claim(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<{ holder: string; isNew: boolean }> {
    // Known here already: somebody hammering the site costs no request.
    const known = memoryGet(key);
    if (known !== null) return { holder: known, isNew: false };
    const redis = getRedisClient();
    if (redis) {
      try {
        const isMine = await redis.set(key, value, { ex: ttlSeconds, nx: true });
        const holder =
          isMine === "OK" ? value : ((await redis.get<string>(key)) ?? value);
        memorySet(key, holder, CLAIM_MEMORY_SECONDS);
        return { holder, isNew: isMine === "OK" };
      } catch {
        // Unreachable: this server's own memory has to do.
      }
    }
    memorySet(key, value, ttlSeconds);
    return { holder: value, isNew: true };
  },

  /** Takes a claimed key away from whoever had it. */
  async reclaim(key: string, value: string, ttlSeconds: number): Promise<void> {
    memorySet(key, value, CLAIM_MEMORY_SECONDS);
    const redis = getRedisClient();
    if (!redis) return memorySet(key, value, ttlSeconds);
    await redis.set(key, value, { ex: ttlSeconds }).catch(() => undefined);
  },

  /** How often this was called for the key since it last expired. */
  async count(key: string, ttlSeconds: number): Promise<number> {
    const redis = getRedisClient();
    if (redis) {
      try {
        const total = await redis.incr(key);
        if (total === 1) await redis.expire(key, ttlSeconds);
        return total;
      } catch {
        // Unreachable: this server's own memory has to do.
      }
    }
    const total = Number(memoryGet(key) ?? 0) + 1;
    memorySet(key, String(total), ttlSeconds);
    return total;
  },

  async del(key: string): Promise<boolean> {
    memoryDel(key);

    const redis = getRedisClient();
    if (!redis) {
      return true;
    }

    try {
      await redis.del(key);
      return true;
    } catch {
      return true;
    }
  },

  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    fetcher: () => Promise<T>,
    schema?: z.ZodType<T>,
  ): Promise<{ value: T; cached: boolean }> {
    const existing = await safeCache.get<T>(key, schema);
    if (existing !== null) {
      return { value: existing, cached: true };
    }

    const fresh = await fetcher();
    await safeCache.set(key, fresh, ttlSeconds);
    return { value: fresh, cached: false };
  },
};

export async function getRedisJson<T>(
  key: string,
  schema: z.ZodType<T>,
): Promise<T | null> {
  return safeCache.get(key, schema);
}

export async function setRedisJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<boolean> {
  return safeCache.set(key, value, ttlSeconds);
}

export async function setRedisKeyNx(
  key: string,
  value: string,
  ttlSeconds: number,
): Promise<boolean> {
  return safeCache.setNx(key, value, ttlSeconds);
}

export async function deleteRedisKey(key: string): Promise<boolean> {
  return safeCache.del(key);
}
