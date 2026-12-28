import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { getCountryByCode } from "@/data/countries";
import {
  COOLDOWN_HOURS,
  getComplaintReason,
  type ComplaintReasonId,
  type FiledComplaint,
  type ResolvedComplaint,
} from "@/lib/complaints";
import type { NetworkVoterIdentity } from "@/lib/networkIdentity";
import { getRedisClient, safeCache } from "@/lib/redis";
import { getSeasonWindow } from "@/lib/season";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const VOTE_COOLDOWN_SECONDS = COOLDOWN_HOURS * 60 * 60;
export const VOTE_COOLDOWN_MS = VOTE_COOLDOWN_SECONDS * 1_000;
const MAX_RECENT_VOTES = 50;
const GLOBAL_CACHE_SECONDS = 4;
const DISK_FLUSH_DEBOUNCE_MS = 120;
const LIMIT_ERROR =
  "You've reached your complaint limit. Please be mad again later.";

function getGlobalCacheKey(weekId: string): string {
  return `world-throne:global-snapshot:v4:${weekId}`;
}

function getCooldownKey(voterKey: string): string {
  return `world-throne:dns-cooldown-meta:${voterKey}`;
}

export interface VoteEvent {
  id: string;
  countryCode: string;
  /** Null for rows filed before complaints had a reason. */
  reason: ComplaintReasonId | null;
  note: string | null;
  name: string | null;
  number: number | null;
  votedAt: string;
}

export interface VoterCooldownStatus {
  canVote: boolean;
  nextVoteAt: string | null;
  lastVotedCountryCode: string | null;
}

interface GlobalWorldState {
  scoresByCode: Record<string, number>;
  reasonTotals: Record<string, number>;
  reasonsByCountry: Record<string, Record<string, number>>;
  recentVotes: VoteEvent[];
}

export interface WorldVoteSnapshot extends GlobalWorldState {
  totalVotes: number;
  votedCountriesCount: number;
  activeUsers: number;
  cooldown: VoterCooldownStatus;
}

export interface FileComplaintResult {
  status: number;
  error?: string;
  complaint?: FiledComplaint;
  snapshot: WorldVoteSnapshot;
}

interface CooldownEntry {
  expiresAtMs: number;
  lastCountryCode: string | null;
}

interface DiskStoreState extends GlobalWorldState {
  weekId: string;
  lastNumber: number;
  cooldownsByKey: Record<string, CooldownEntry>;
}

export function computeSnapshotEtag(snapshot: WorldVoteSnapshot): string {
  const scoresDigest = Object.keys(snapshot.scoresByCode)
    .sort()
    .map((code) => `${code}:${snapshot.scoresByCode[code]}`)
    .join(",");

  const seed = [
    snapshot.activeUsers,
    snapshot.recentVotes[0]?.id ?? "",
    // A moderator can remove a note without any count changing.
    snapshot.recentVotes.filter((event) => event.note || event.name).length,
    snapshot.cooldown.canVote ? "1" : "0",
    snapshot.cooldown.nextVoteAt ?? "",
    snapshot.cooldown.lastVotedCountryCode ?? "",
    scoresDigest,
  ].join("|");

  const hash = crypto
    .createHash("sha1")
    .update(seed)
    .digest("base64url")
    .slice(0, 16);
  return `W/"${hash}"`;
}

// ---------------------------------------------------------------------------
// Local fallback (development, or a single long-lived server without Supabase)
// ---------------------------------------------------------------------------

// Shared between route bundles, so pages and APIs see the same complaints.
const shared = globalThis as typeof globalThis & {
  __voteState?: Promise<DiskStoreState>;
};
let diskFlushTimer: ReturnType<typeof setTimeout> | null = null;

async function resolveStoreFilePath(): Promise<string> {
  const primaryDir = path.join(process.cwd(), ".data");
  try {
    await fs.mkdir(primaryDir, { recursive: true });
    return path.join(primaryDir, "world-votes.json");
  } catch {
    return path.join("/tmp", "world-throne-votes.json");
  }
}

async function readDiskState(): Promise<DiskStoreState> {
  let parsed: Partial<DiskStoreState> = {};
  try {
    const raw = await fs.readFile(await resolveStoreFilePath(), "utf8");
    parsed = JSON.parse(raw) as Partial<DiskStoreState>;
  } catch {
    // First run: start empty.
  }
  return {
    weekId: parsed.weekId ?? "",
    lastNumber: parsed.lastNumber ?? 0,
    scoresByCode: { ...parsed.scoresByCode },
    reasonTotals: { ...parsed.reasonTotals },
    reasonsByCountry: { ...parsed.reasonsByCountry },
    cooldownsByKey: { ...parsed.cooldownsByKey },
    recentVotes: (parsed.recentVotes ?? []).map((event) => ({
      id: event.id,
      countryCode: event.countryCode,
      reason: getComplaintReason(event.reason)?.id ?? null,
      note: event.note ?? null,
      name: event.name ?? null,
      number: event.number ?? null,
      votedAt: event.votedAt,
    })),
  };
}

function scheduleDiskFlush() {
  if (diskFlushTimer !== null) return;
  diskFlushTimer = setTimeout(() => {
    diskFlushTimer = null;
    void (async () => {
      try {
        const serialized = JSON.stringify(await shared.__voteState);
        const filePath = await resolveStoreFilePath();
        const tmpPath = `${filePath}.${process.pid}.tmp`;
        await fs.writeFile(tmpPath, serialized, "utf8");
        await fs.rename(tmpPath, filePath);
      } catch {
        // Memory stays authoritative if the filesystem is read-only.
      }
    })();
  }, DISK_FLUSH_DEBOUNCE_MS);
}

async function getLocalState(nowMs: number): Promise<DiskStoreState> {
  const state = await (shared.__voteState ??= readDiskState());

  for (const [key, entry] of Object.entries(state.cooldownsByKey)) {
    if (entry.expiresAtMs <= nowMs) delete state.cooldownsByKey[key];
  }

  const { weekId } = getSeasonWindow(nowMs);
  if (state.weekId !== weekId) {
    state.weekId = weekId;
    state.scoresByCode = {};
    state.reasonTotals = {};
    state.reasonsByCountry = {};
    state.recentVotes = [];
    scheduleDiskFlush();
  }
  return state;
}

function buildSnapshot(
  global: GlobalWorldState,
  cooldown: CooldownEntry | null,
  activeUsers: number,
  nowMs: number,
): WorldVoteSnapshot {
  const scores = Object.values(global.scoresByCode);
  const locked = cooldown !== null && cooldown.expiresAtMs > nowMs;

  return {
    scoresByCode: { ...global.scoresByCode },
    reasonTotals: { ...global.reasonTotals },
    reasonsByCountry: global.reasonsByCountry,
    recentVotes: global.recentVotes.slice(0, MAX_RECENT_VOTES),
    totalVotes: scores.reduce((sum, score) => sum + score, 0),
    votedCountriesCount: scores.filter((score) => score > 0).length,
    activeUsers,
    cooldown: {
      canVote: !locked,
      nextVoteAt: locked ? new Date(cooldown.expiresAtMs).toISOString() : null,
      lastVotedCountryCode: locked ? cooldown.lastCountryCode : null,
    },
  };
}

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------

let cachedGlobal: {
  weekId: string;
  data: GlobalWorldState;
  expiresAt: number;
} | null = null;
let inflightGlobal: Promise<GlobalWorldState | null> | null = null;

async function fetchSupabaseGlobal(
  skipSharedCache: boolean,
): Promise<GlobalWorldState | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const season = getSeasonWindow();
  const cacheKey = getGlobalCacheKey(season.weekId);
  let data = skipSharedCache
    ? null
    : await safeCache.get<GlobalWorldState>(cacheKey);

  if (!data) {
    // Totals are aggregated in Postgres: selecting rows would be cut off at the
    // API's row limit and undercount as soon as the site gets busy.
    const [summaryRes, historyRes] = await Promise.all([
      supabase.rpc("complaint_summary", { p_since: season.weekStartsAt }),
      supabase
        .from("vote_history")
        .select("id, country_code, reason, note, author_name, complaint_no, created_at")
        .gte("created_at", season.weekStartsAt)
        .order("created_at", { ascending: false })
        .limit(MAX_RECENT_VOTES),
    ]);

    const failure = summaryRes.error ?? historyRes.error;
    if (failure) {
      console.error("[complaints] Supabase read failed:", failure.message);
      return null;
    }

    const summary = (summaryRes.data ?? {}) as Partial<{
      scores: Record<string, number>;
      reasons: Record<string, number>;
      country_reasons: Record<string, Record<string, number>>;
    }>;
    data = {
      scoresByCode: summary.scores ?? {},
      reasonTotals: summary.reasons ?? {},
      reasonsByCountry: summary.country_reasons ?? {},
      recentVotes: (historyRes.data ?? []).map((row) => ({
        id: String(row.id),
        countryCode: String(row.country_code).trim().toUpperCase(),
        reason: getComplaintReason(row.reason)?.id ?? null,
        note: (row.note as string | null) ?? null,
        name: (row.author_name as string | null) ?? null,
        number: Number(row.complaint_no) || null,
        votedAt: String(row.created_at),
      })),
    };
    void safeCache.set(cacheKey, data, GLOBAL_CACHE_SECONDS);
  }

  cachedGlobal = {
    weekId: season.weekId,
    data,
    expiresAt: Date.now() + GLOBAL_CACHE_SECONDS * 1_000,
  };
  return data;
}

async function getSupabaseGlobal(): Promise<GlobalWorldState | null> {
  if (
    cachedGlobal &&
    cachedGlobal.expiresAt > Date.now() &&
    cachedGlobal.weekId === getSeasonWindow().weekId
  ) {
    return cachedGlobal.data;
  }
  inflightGlobal ??= fetchSupabaseGlobal(false).finally(() => {
    inflightGlobal = null;
  });
  return inflightGlobal;
}

async function getSupabaseCooldown(
  voterKey: string,
  nowMs: number,
): Promise<CooldownEntry | null> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const entry = await redis.get<CooldownEntry>(getCooldownKey(voterKey));
      if (entry && entry.expiresAtMs > nowMs) return entry;
    } catch {
      // Fall through to the database.
    }
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return null;
  const { data } = await supabase
    .from("network_cooldowns")
    .select("last_country_code, expires_at")
    .eq("voter_key", voterKey)
    .maybeSingle();

  const expiresAtMs = Date.parse(String(data?.expires_at ?? ""));
  if (!(expiresAtMs > nowMs)) return null;
  return {
    expiresAtMs,
    lastCountryCode: (data?.last_country_code as string | null) ?? null,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function getWorldVoteSnapshot(
  identity: NetworkVoterIdentity,
  activeUsers = 1,
): Promise<WorldVoteSnapshot> {
  const nowMs = Date.now();
  const global = await getSupabaseGlobal();
  if (global) {
    const cooldown = await getSupabaseCooldown(identity.voterKey, nowMs);
    return buildSnapshot(global, cooldown, activeUsers, nowMs);
  }

  const state = await getLocalState(nowMs);
  return buildSnapshot(
    state,
    state.cooldownsByKey[identity.voterKey] ?? null,
    activeUsers,
    nowMs,
  );
}

export async function fileComplaint(
  rawCountryCode: string,
  reason: ComplaintReasonId,
  note: string | null,
  name: string,
  identity: NetworkVoterIdentity,
  activeUsers = 1,
): Promise<FileComplaintResult> {
  const { voterKey } = identity;
  const country = getCountryByCode(rawCountryCode);
  if (!country) {
    return {
      status: 404,
      error: "Selected country was not found.",
      snapshot: await getWorldVoteSnapshot(identity, activeUsers),
    };
  }

  const nowMs = Date.now();
  const supabase = getSupabaseAdmin();

  if (supabase) {
    // One atomic statement claims the 4-hour slot and records the complaint, so
    // parallel requests cannot double-file and a failure never burns the slot.
    const { data, error } = await supabase.rpc("file_complaint", {
      p_voter_key: voterKey,
      p_country_code: country.code,
      p_reason: reason,
      p_cooldown_seconds: VOTE_COOLDOWN_SECONDS,
      p_note: note,
      p_author_name: name,
    });
    if (error) {
      console.error("[complaints] Supabase write failed:", error.message);
      return {
        status: 503,
        error: "The complaint desk is overwhelmed. Try again in a moment.",
        snapshot: await getWorldVoteSnapshot(identity, activeUsers),
      };
    }

    const filed = data as { ok: boolean; complaint_no?: number };
    if (!filed.ok || !filed.complaint_no) {
      return {
        status: 429,
        error: LIMIT_ERROR,
        snapshot: await getWorldVoteSnapshot(identity, activeUsers),
      };
    }

    const cooldown: CooldownEntry = {
      expiresAtMs: nowMs + VOTE_COOLDOWN_MS,
      lastCountryCode: country.code,
    };
    void getRedisClient()
      ?.set(getCooldownKey(voterKey), cooldown, { ex: VOTE_COOLDOWN_SECONDS })
      .catch(() => undefined);

    const global = (await fetchSupabaseGlobal(true)) ??
      cachedGlobal?.data ?? {
        scoresByCode: { [country.code]: 1 },
        reasonTotals: { [reason]: 1 },
        reasonsByCountry: { [country.code]: { [reason]: 1 } },
        recentVotes: [],
      };
    return {
      status: 200,
      complaint: {
        number: Number(filed.complaint_no),
        countryCode: country.code,
        reason,
        note,
        name,
      },
      snapshot: buildSnapshot(global, cooldown, activeUsers, nowMs),
    };
  }

  const state = await getLocalState(nowMs);
  const existing = state.cooldownsByKey[voterKey];
  if (existing) {
    return {
      status: 429,
      error: LIMIT_ERROR,
      snapshot: buildSnapshot(state, existing, activeUsers, nowMs),
    };
  }

  const cooldown: CooldownEntry = {
    expiresAtMs: nowMs + VOTE_COOLDOWN_MS,
    lastCountryCode: country.code,
  };
  state.lastNumber += 1;
  state.scoresByCode[country.code] = (state.scoresByCode[country.code] ?? 0) + 1;
  state.reasonTotals[reason] = (state.reasonTotals[reason] ?? 0) + 1;
  const countryReasons = state.reasonsByCountry[country.code] ?? {};
  state.reasonsByCountry = {
    ...state.reasonsByCountry,
    [country.code]: {
      ...countryReasons,
      [reason]: (countryReasons[reason] ?? 0) + 1,
    },
  };
  state.cooldownsByKey[voterKey] = cooldown;
  state.recentVotes = [
    {
      id: crypto.randomUUID(),
      countryCode: country.code,
      reason,
      note,
      name,
      number: state.lastNumber,
      votedAt: new Date(nowMs).toISOString(),
    },
    ...state.recentVotes,
  ].slice(0, MAX_RECENT_VOTES);
  scheduleDiskFlush();

  return {
    status: 200,
    complaint: {
      number: state.lastNumber,
      countryCode: country.code,
      reason,
      note,
      name,
    },
    snapshot: buildSnapshot(state, cooldown, activeUsers, nowMs),
  };
}

// ---------------------------------------------------------------------------
// What visitors wrote themselves
// ---------------------------------------------------------------------------

export interface WrittenComplaint {
  id: string;
  countryCode: string;
  note: string | null;
  name: string | null;
  votedAt: string;
}

type Written = Pick<WrittenComplaint, "note" | "name">;

/** The words behind a certificate link. Empty when it matches no complaint. */
export async function getComplaintWords(
  complaint: Pick<ResolvedComplaint, "number" | "country" | "reason">,
): Promise<Written> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data } = await supabase
      .from("vote_history")
      .select("note, author_name")
      .eq("complaint_no", complaint.number)
      .eq("country_code", complaint.country.code)
      .eq("reason", complaint.reason.id)
      .maybeSingle();
    return {
      note: (data?.note as string | null | undefined) ?? null,
      name: (data?.author_name as string | null | undefined) ?? null,
    };
  }
  const state = await getLocalState(Date.now());
  const event = state.recentVotes.find(
    (entry) =>
      entry.number === complaint.number &&
      entry.countryCode === complaint.country.code &&
      entry.reason === complaint.reason.id,
  );
  return { note: event?.note ?? null, name: event?.name ?? null };
}

export async function listWrittenComplaints(): Promise<WrittenComplaint[]> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("vote_history")
      .select("id, country_code, note, author_name, created_at")
      .or("note.not.is.null,author_name.not.is.null")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) console.error("[complaints] Words read failed:", error.message);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      countryCode: String(row.country_code),
      note: row.note as string | null,
      name: row.author_name as string | null,
      votedAt: String(row.created_at),
    }));
  }
  const state = await getLocalState(Date.now());
  return state.recentVotes
    .filter((event) => event.note || event.name)
    .map(({ id, countryCode, note, name, votedAt }) => ({
      id,
      countryCode,
      note,
      name,
      votedAt,
    }));
}

/** Removes nickname and words; the complaint itself still counts. */
export async function removeComplaintWords(id: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase
      .from("vote_history")
      .update({ note: null, author_name: null })
      .eq("id", id);
    if (error) {
      console.error("[complaints] Words removal failed:", error.message);
      return false;
    }
    await fetchSupabaseGlobal(true);
    return true;
  }
  const state = await getLocalState(Date.now());
  state.recentVotes = state.recentVotes.map((event) =>
    event.id === id ? { ...event, note: null, name: null } : event,
  );
  scheduleDiskFlush();
  return true;
}
