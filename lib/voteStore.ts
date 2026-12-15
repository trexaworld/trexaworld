import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { getCountryByCode } from "@/data/countries";
import type { NetworkVoterIdentity } from "@/lib/networkIdentity";
import { getRedisClient, safeCache, setRedisKeyNx } from "@/lib/redis";
import { getSeasonWindow } from "@/lib/season";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const VOTE_COOLDOWN_HOURS = 4;
export const VOTE_COOLDOWN_SECONDS = VOTE_COOLDOWN_HOURS * 60 * 60;
export const VOTE_COOLDOWN_MS = VOTE_COOLDOWN_SECONDS * 1_000;
const MAX_RECENT_VOTES = 50;
const GLOBAL_SNAPSHOT_CACHE_TTL_MS = 4_000;
const GLOBAL_SNAPSHOT_CACHE_TTL_SECONDS = 4;
const DISK_FLUSH_DEBOUNCE_MS = 120;

function getGlobalCacheKey(weekId: string): string {
  return `world-throne:global-snapshot:v1:${weekId}`;
}

export function computeSnapshotEtag(snapshot: WorldVoteSnapshot): string {
  const scoresDigest = Object.keys(snapshot.scoresByCode)
    .sort()
    .map((code) => `${code}:${snapshot.scoresByCode[code]}`)
    .join(",");

  const seed = [
    snapshot.totalVotes,
    snapshot.votedCountriesCount,
    snapshot.activeUsers,
    snapshot.recentVotes[0]?.id ?? "",
    snapshot.cooldown.canVote ? "1" : "0",
    snapshot.cooldown.nextVoteAt ?? "",
    snapshot.cooldown.lastVotedCountryCode ?? "",
    snapshot.cooldown.shortTag,
    scoresDigest,
  ].join("|");

  const hash = crypto.createHash("sha1").update(seed).digest("base64url").slice(0, 16);
  return `W/"${hash}"`;
}

export function sanitizeNickname(raw?: string | null): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>"'&`\\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 20);
  return cleaned.length > 0 ? cleaned : null;
}

export interface VoteEvent {
  id: string;
  countryCode: string;
  voterTag: string;
  dnsLabel: string;
  nick?: string | null;
  votedAt: string;
}

export interface VoterCooldownStatus {
  canVote: boolean;
  remainingMs: number;
  nextVoteAt: string | null;
  lastVotedCountryCode: string | null;
  dnsLabel: string;
  shortTag: string;
  maskedIp: string;
  resolvedHost: string | null;
  cooldownHours: number;
}

export interface WorldVoteSnapshot {
  scoresByCode: Record<string, number>;
  totalVotes: number;
  votedCountriesCount: number;
  recentVotes: VoteEvent[];
  activeUsers: number;
  cooldown: VoterCooldownStatus;
}

export interface CastVoteResult {
  ok: boolean;
  status: number;
  error?: string;
  snapshot: WorldVoteSnapshot;
}

interface GlobalWorldState {
  scoresByCode: Record<string, number>;
  recentVotes: VoteEvent[];
  totalVotes: number;
  votedCountriesCount: number;
}

interface DiskStoreState {
  weekId?: string;
  scoresByCode: Record<string, number>;
  cooldownsByKey: Record<
    string,
    {
      expiresAtMs: number;
      lastCountryCode: string;
    }
  >;
  recentVotes: VoteEvent[];
}

// High-concurrency in-memory cache + debounced disk persistence
let inMemoryDiskState: DiskStoreState | null = null;
let diskLoadPromise: Promise<DiskStoreState> | null = null;
let diskFlushTimer: ReturnType<typeof setTimeout> | null = null;
let cachedSupabaseGlobal: {
  weekId: string;
  data: GlobalWorldState;
  expiresAt: number;
} | null = null;
let inflightSupabaseGlobal: Promise<GlobalWorldState | null> | null = null;

async function resolveStoreFilePath(): Promise<string> {
  const primaryDir = path.join(process.cwd(), ".data");
  try {
    await fs.mkdir(primaryDir, { recursive: true });
    return path.join(primaryDir, "world-votes.json");
  } catch {
    return path.join("/tmp", "world-throne-votes.json");
  }
}

async function ensureLocalStateLoaded(): Promise<DiskStoreState> {
  if (inMemoryDiskState) {
    return inMemoryDiskState;
  }
  if (diskLoadPromise) {
    return diskLoadPromise;
  }

  diskLoadPromise = (async () => {
    const filePath = await resolveStoreFilePath();
    try {
      const raw = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<DiskStoreState>;
      inMemoryDiskState = {
        weekId: typeof parsed.weekId === "string" ? parsed.weekId : undefined,
        scoresByCode:
          parsed.scoresByCode && typeof parsed.scoresByCode === "object"
            ? { ...parsed.scoresByCode }
            : {},
        cooldownsByKey:
          parsed.cooldownsByKey && typeof parsed.cooldownsByKey === "object"
            ? { ...parsed.cooldownsByKey }
            : {},
        recentVotes: Array.isArray(parsed.recentVotes)
          ? [...parsed.recentVotes]
          : [],
      };
    } catch {
      inMemoryDiskState = {
        scoresByCode: {},
        cooldownsByKey: {},
        recentVotes: [],
      };
    }
    return inMemoryDiskState;
  })();

  return diskLoadPromise;
}

function scheduleDiskFlush() {
  if (diskFlushTimer !== null) return;
  diskFlushTimer = setTimeout(() => {
    diskFlushTimer = null;
    if (!inMemoryDiskState) return;
    const snapshotToWrite = JSON.stringify(inMemoryDiskState);
    void (async () => {
      try {
        const filePath = await resolveStoreFilePath();
        const tmpPath = `${filePath}.${process.pid}.tmp`;
        await fs.writeFile(tmpPath, snapshotToWrite, "utf8");
        await fs.rename(tmpPath, filePath);
      } catch {
        // Keep inMemoryDiskState authoritative if filesystem is read-only.
      }
    })();
  }, DISK_FLUSH_DEBOUNCE_MS);
}

function pruneExpiredCooldowns(state: DiskStoreState, nowMs: number) {
  for (const [key, entry] of Object.entries(state.cooldownsByKey)) {
    if (!entry || entry.expiresAtMs <= nowMs) {
      delete state.cooldownsByKey[key];
    }
  }
}

function rollLocalWeek(state: DiskStoreState, nowMs: number) {
  const season = getSeasonWindow(nowMs);
  if (!state.weekId) {
    state.weekId = season.weekId;
    state.recentVotes = state.recentVotes.filter(
      (event) => Date.parse(event.votedAt) >= season.weekStartsAtMs,
    );
    return;
  }
  if (state.weekId === season.weekId) {
    return;
  }
  state.weekId = season.weekId;
  state.scoresByCode = {};
  state.recentVotes = [];
  scheduleDiskFlush();
}

function countScores(countryCodes: readonly string[]) {
  const scoresByCode: Record<string, number> = {};
  for (const rawCode of countryCodes) {
    if (typeof rawCode !== "string") continue;
    const code = rawCode.trim().toUpperCase();
    if (!code) continue;
    scoresByCode[code] = (scoresByCode[code] ?? 0) + 1;
  }
  return scoresByCode;
}

function summarizeScores(scoresByCode: Record<string, number>) {
  let totalVotes = 0;
  let votedCountriesCount = 0;
  for (const score of Object.values(scoresByCode)) {
    if (score > 0) {
      totalVotes += score;
      votedCountriesCount += 1;
    }
  }
  return { totalVotes, votedCountriesCount };
}

function buildSnapshotFromParts(params: {
  scoresByCode: Record<string, number>;
  recentVotes: VoteEvent[];
  cooldownEntry: { expiresAtMs: number; lastCountryCode: string | null } | null;
  identity: NetworkVoterIdentity;
  activeUsers: number;
  nowMs: number;
}): WorldVoteSnapshot {
  const {
    scoresByCode,
    recentVotes,
    cooldownEntry,
    identity,
    activeUsers,
    nowMs,
  } = params;

  const { totalVotes, votedCountriesCount } = summarizeScores(scoresByCode);

  const remainingMs =
    cooldownEntry && cooldownEntry.expiresAtMs > nowMs
      ? cooldownEntry.expiresAtMs - nowMs
      : 0;

  return {
    scoresByCode,
    totalVotes,
    votedCountriesCount,
    recentVotes: recentVotes.slice(0, MAX_RECENT_VOTES),
    activeUsers,
    cooldown: {
      canVote: remainingMs <= 0,
      remainingMs,
      nextVoteAt:
        remainingMs > 0 && cooldownEntry
          ? new Date(cooldownEntry.expiresAtMs).toISOString()
          : null,
      lastVotedCountryCode:
        remainingMs > 0 && cooldownEntry ? cooldownEntry.lastCountryCode : null,
      dnsLabel: identity.dnsLabel,
      shortTag: identity.shortTag,
      maskedIp: identity.maskedIp,
      resolvedHost: identity.resolvedHost,
      cooldownHours: VOTE_COOLDOWN_HOURS,
    },
  };
}

async function getSupabaseGlobalState(
  forceRefresh = false,
): Promise<GlobalWorldState | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const nowMs = Date.now();
  const season = getSeasonWindow(nowMs);
  const cacheKey = getGlobalCacheKey(season.weekId);

  if (
    !forceRefresh &&
    cachedSupabaseGlobal &&
    cachedSupabaseGlobal.weekId === season.weekId &&
    cachedSupabaseGlobal.expiresAt > nowMs
  ) {
    return cachedSupabaseGlobal.data;
  }

  if (!forceRefresh && inflightSupabaseGlobal) {
    return inflightSupabaseGlobal;
  }

  const fetcher = (async (): Promise<GlobalWorldState | null> => {
    if (!forceRefresh) {
      const distributed = await safeCache.get<GlobalWorldState>(cacheKey);
      if (distributed) {
        cachedSupabaseGlobal = {
          weekId: season.weekId,
          data: distributed,
          expiresAt: Date.now() + GLOBAL_SNAPSHOT_CACHE_TTL_MS,
        };
        return distributed;
      }
    }

    const [votesRes, historyRes] = await Promise.all([
      supabase
        .from("vote_history")
        .select("country_code")
        .gte("created_at", season.weekStartsAt)
        .limit(20_000),
      supabase
        .from("vote_history")
        .select("id, country_code, voter_tag, dns_label, created_at")
        .gte("created_at", season.weekStartsAt)
        .order("created_at", { ascending: false })
        .limit(MAX_RECENT_VOTES),
    ]);

    if (votesRes.error || historyRes.error) {
      return null;
    }

    const scoresByCode = countScores(
      (votesRes.data ?? []).map((row) => String(row.country_code ?? "")),
    );

    const recentVotes: VoteEvent[] = (historyRes.data ?? []).map((row) => {
      const rawTag = String(row.voter_tag ?? "").trim();
      const cleanNick =
        rawTag && !/^(Voter #|DNS-)/.test(rawTag)
          ? sanitizeNickname(rawTag)
          : null;
      return {
        id: String(row.id),
        countryCode: String(row.country_code).trim().toUpperCase(),
        voterTag: cleanNick ?? "",
        dnsLabel: String(row.dns_label),
        nick: cleanNick,
        votedAt: String(row.created_at),
      };
    });

    const { totalVotes, votedCountriesCount } = summarizeScores(scoresByCode);
    const globalState: GlobalWorldState = {
      scoresByCode,
      recentVotes,
      totalVotes,
      votedCountriesCount,
    };

    cachedSupabaseGlobal = {
      weekId: season.weekId,
      data: globalState,
      expiresAt: Date.now() + GLOBAL_SNAPSHOT_CACHE_TTL_MS,
    };
    void safeCache.set(cacheKey, globalState, GLOBAL_SNAPSHOT_CACHE_TTL_SECONDS);

    return globalState;
  })();

  if (!forceRefresh) {
    inflightSupabaseGlobal = fetcher.finally(() => {
      inflightSupabaseGlobal = null;
    });
    return inflightSupabaseGlobal;
  }

  return fetcher;
}

async function getSupabaseUserCooldown(
  voterKey: string,
  nowMs: number,
): Promise<{ expiresAtMs: number; lastCountryCode: string | null } | null> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const raw = await redis.get<{
        expiresAtMs: number;
        lastCountryCode: string | null;
      }>(`world-throne:dns-cooldown-meta:${voterKey}`);
      if (raw && raw.expiresAtMs > nowMs) {
        return raw;
      }
    } catch {
      // Fallback to Supabase check below.
    }
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const { data } = await supabase
    .from("network_cooldowns")
    .select("last_country_code, expires_at")
    .eq("voter_key", voterKey)
    .maybeSingle();

  const expiresAtMs = data?.expires_at ? Date.parse(String(data.expires_at)) : 0;
  if (Number.isFinite(expiresAtMs) && expiresAtMs > nowMs) {
    return {
      expiresAtMs,
      lastCountryCode:
        typeof data?.last_country_code === "string"
          ? data.last_country_code
          : null,
    };
  }
  return null;
}

export async function getWorldVoteSnapshot(
  identity: NetworkVoterIdentity,
  activeUsers = 1,
): Promise<WorldVoteSnapshot> {
  const nowMs = Date.now();
  const supaGlobal = await getSupabaseGlobalState();
  if (supaGlobal) {
    const cooldownEntry = await getSupabaseUserCooldown(
      identity.voterKey,
      nowMs,
    );
    return buildSnapshotFromParts({
      scoresByCode: supaGlobal.scoresByCode,
      recentVotes: supaGlobal.recentVotes,
      cooldownEntry,
      identity,
      activeUsers,
      nowMs,
    });
  }

  const state = await ensureLocalStateLoaded();
  pruneExpiredCooldowns(state, nowMs);
  rollLocalWeek(state, nowMs);
  const activeCooldown = state.cooldownsByKey[identity.voterKey] ?? null;

  return buildSnapshotFromParts({
    scoresByCode: { ...state.scoresByCode },
    recentVotes: [...state.recentVotes],
    cooldownEntry: activeCooldown
      ? {
          expiresAtMs: activeCooldown.expiresAtMs,
          lastCountryCode: activeCooldown.lastCountryCode,
        }
      : null,
    identity,
    activeUsers,
    nowMs,
  });
}

export async function castCountryVote(
  rawCountryCode: string,
  identity: NetworkVoterIdentity,
  activeUsers = 1,
  rawNick?: string | null,
): Promise<CastVoteResult> {
  const cleanNick = sanitizeNickname(rawNick);
  const country = getCountryByCode(rawCountryCode);
  if (!country) {
    const snapshot = await getWorldVoteSnapshot(identity, activeUsers);
    return {
      ok: false,
      status: 404,
      error: "Selected country was not found.",
      snapshot,
    };
  }

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const nowMs = Date.now();
    const expiresAtMs = nowMs + VOTE_COOLDOWN_MS;
    const expiresAtIso = new Date(expiresAtMs).toISOString();

    const existingCooldown = await getSupabaseUserCooldown(
      identity.voterKey,
      nowMs,
    );
    if (existingCooldown && existingCooldown.expiresAtMs > nowMs) {
      const snapshot = await getWorldVoteSnapshot(identity, activeUsers);
      return {
        ok: false,
        status: 429,
        error:
          "You already voted from this IP. Only 1 vote is allowed every 4 hours.",
        snapshot,
      };
    }

    const redisLockOk = await setRedisKeyNx(
      `world-throne:dns-vote:${identity.voterKey}`,
      country.code,
      VOTE_COOLDOWN_SECONDS,
    );
    if (!redisLockOk) {
      const snapshot = await getWorldVoteSnapshot(identity, activeUsers);
      return {
        ok: false,
        status: 429,
        error:
          "You already voted from this IP within the last 4 hours.",
        snapshot,
      };
    }

    const { data: currentVoteRow } = await supabase
      .from("countries_votes")
      .select("vote_count")
      .eq("country_code", country.code)
      .maybeSingle();

    const nextCount = (Number(currentVoteRow?.vote_count ?? 0) || 0) + 1;

    await Promise.all([
      supabase.from("countries_votes").upsert(
        {
          country_code: country.code,
          vote_count: nextCount,
          last_voted_at: new Date(nowMs).toISOString(),
        },
        { onConflict: "country_code" },
      ),
      supabase.from("network_cooldowns").upsert(
        {
          voter_key: identity.voterKey,
          last_country_code: country.code,
          expires_at: expiresAtIso,
        },
        { onConflict: "voter_key" },
      ),
      supabase.from("vote_history").insert({
        country_code: country.code,
        voter_tag: cleanNick ?? "",
        dns_label: identity.maskedIp,
      }),
    ]);

    const redis = getRedisClient();
    if (redis) {
      void redis
        .set(
          `world-throne:dns-cooldown-meta:${identity.voterKey}`,
          { expiresAtMs, lastCountryCode: country.code },
          { ex: VOTE_COOLDOWN_SECONDS },
        )
        .catch(() => undefined);
    }

    cachedSupabaseGlobal = null;
    void safeCache.del(getGlobalCacheKey(getSeasonWindow(nowMs).weekId));
    const freshGlobal = await getSupabaseGlobalState(true);

    return {
      ok: true,
      status: 200,
      snapshot: buildSnapshotFromParts({
        scoresByCode: freshGlobal?.scoresByCode ?? { [country.code]: nextCount },
        recentVotes: freshGlobal?.recentVotes ?? [],
        cooldownEntry: { expiresAtMs, lastCountryCode: country.code },
        identity,
        activeUsers,
        nowMs,
      }),
    };
  }

  const nowMs = Date.now();
  const state = await ensureLocalStateLoaded();
  pruneExpiredCooldowns(state, nowMs);
  rollLocalWeek(state, nowMs);

  const activeCooldown = state.cooldownsByKey[identity.voterKey];
  if (activeCooldown && activeCooldown.expiresAtMs > nowMs) {
    return {
      ok: false,
      status: 429,
      error:
        "You already voted from this IP. Only 1 vote is allowed every 4 hours.",
      snapshot: buildSnapshotFromParts({
        scoresByCode: { ...state.scoresByCode },
        recentVotes: [...state.recentVotes],
        cooldownEntry: {
          expiresAtMs: activeCooldown.expiresAtMs,
          lastCountryCode: activeCooldown.lastCountryCode,
        },
        identity,
        activeUsers,
        nowMs,
      }),
    };
  }

  const redisLockOk = await setRedisKeyNx(
    `world-throne:dns-vote:${identity.voterKey}`,
    country.code,
    VOTE_COOLDOWN_SECONDS,
  );
  if (!redisLockOk) {
    return {
      ok: false,
      status: 429,
      error:
        "You already voted from this IP within the last 4 hours.",
      snapshot: buildSnapshotFromParts({
        scoresByCode: { ...state.scoresByCode },
        recentVotes: [...state.recentVotes],
        cooldownEntry: activeCooldown
          ? {
              expiresAtMs: activeCooldown.expiresAtMs,
              lastCountryCode: activeCooldown.lastCountryCode,
            }
          : null,
        identity,
        activeUsers,
        nowMs,
      }),
    };
  }

  const nextExpiresAtMs = nowMs + VOTE_COOLDOWN_MS;
  state.scoresByCode[country.code] = (state.scoresByCode[country.code] ?? 0) + 1;
  state.cooldownsByKey[identity.voterKey] = {
    expiresAtMs: nextExpiresAtMs,
    lastCountryCode: country.code,
  };

  const event: VoteEvent = {
    id: crypto.randomUUID(),
    countryCode: country.code,
    voterTag: cleanNick ?? "",
    dnsLabel: identity.maskedIp,
    nick: cleanNick,
    votedAt: new Date(nowMs).toISOString(),
  };

  state.recentVotes = [event, ...state.recentVotes].slice(0, MAX_RECENT_VOTES);
  scheduleDiskFlush();

  return {
    ok: true,
    status: 200,
    snapshot: buildSnapshotFromParts({
      scoresByCode: { ...state.scoresByCode },
      recentVotes: [...state.recentVotes],
      cooldownEntry: {
        expiresAtMs: nextExpiresAtMs,
        lastCountryCode: country.code,
      },
      identity,
      activeUsers,
      nowMs,
    }),
  };
}
