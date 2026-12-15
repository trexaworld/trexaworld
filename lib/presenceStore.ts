import { getRedisClient } from "@/lib/redis";

const ACTIVE_WINDOW_MS = 45_000;
const HEARTBEAT_DEBOUNCE_MS = 15_000;
const COUNT_CACHE_TTL_MS = 3_000;
const REDIS_PRESENCE_KEY = "world-throne:presence:active";
const MAX_LOCAL_SESSIONS = 25_000;

const localSessions = new Map<string, number>();
let cachedRedisCount: { value: number; expiresAt: number } | null = null;
let inflightRedisPresence: Promise<number> | null = null;

function pruneLocalSessions(nowMs: number) {
  if (localSessions.size === 0) return;
  const cutoff = nowMs - ACTIVE_WINDOW_MS;
  for (const [id, lastSeen] of localSessions.entries()) {
    if (lastSeen < cutoff) {
      localSessions.delete(id);
    }
  }
  if (localSessions.size > MAX_LOCAL_SESSIONS) {
    const excess = localSessions.size - MAX_LOCAL_SESSIONS;
    let removed = 0;
    for (const key of localSessions.keys()) {
      localSessions.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

/**
 * Records a real visitor session heartbeat and returns the count of active
 * users within the 45-second window, debouncing Redis writes per session to
 * keep polling traffic fast and scalable.
 */
export async function touchAndCountActiveUsers(
  sessionId: string | null | undefined,
): Promise<number> {
  const nowMs = Date.now();
  const cleanId = sessionId?.trim().slice(0, 64) || null;
  const lastLocalTouch = cleanId ? (localSessions.get(cleanId) ?? 0) : 0;
  const needsRemoteWrite =
    Boolean(cleanId) && nowMs - lastLocalTouch >= HEARTBEAT_DEBOUNCE_MS;

  if (localSessions.size > MAX_LOCAL_SESSIONS) {
    pruneLocalSessions(nowMs);
  }
  if (cleanId) {
    localSessions.set(cleanId, nowMs);
  }

  const redis = getRedisClient();
  if (redis) {
    if (
      !needsRemoteWrite &&
      cachedRedisCount &&
      cachedRedisCount.expiresAt > nowMs
    ) {
      return cleanId ? Math.max(1, cachedRedisCount.value) : cachedRedisCount.value;
    }

    if (!needsRemoteWrite && inflightRedisPresence) {
      const count = await inflightRedisPresence;
      return cleanId ? Math.max(1, count) : count;
    }

    const cutoff = nowMs - ACTIVE_WINDOW_MS;
    const task = (async () => {
      try {
        const pipeline = redis.pipeline();
        if (cleanId) {
          pipeline.zadd(REDIS_PRESENCE_KEY, { score: nowMs, member: cleanId });
        }
        pipeline.zremrangebyscore(REDIS_PRESENCE_KEY, 0, cutoff);
        pipeline.zcard(REDIS_PRESENCE_KEY);
        const results = await pipeline.exec();
        const count = Number(results[results.length - 1] ?? 0);
        if (Number.isFinite(count) && count >= 0) {
          cachedRedisCount = { value: count, expiresAt: Date.now() + COUNT_CACHE_TTL_MS };
          return count;
        }
      } catch {
        // Fall back to bounded in-memory presence map if Redis is unreachable.
      }
      pruneLocalSessions(Date.now());
      return localSessions.size;
    })();

    if (!needsRemoteWrite) {
      inflightRedisPresence = task.finally(() => {
        inflightRedisPresence = null;
      });
    }

    const count = await task;
    return cleanId ? Math.max(1, count) : count;
  }

  pruneLocalSessions(nowMs);
  return cleanId ? Math.max(1, localSessions.size) : localSessions.size;
}
