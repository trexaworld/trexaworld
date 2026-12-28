import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import {
  COOLDOWN_SECONDS,
  getComplaintReason,
  type ComplaintReasonId,
  type FiledComplaint,
  type ResolvedComplaint,
} from "@/lib/complaints";
import { countLocalVisitors, ONLINE_SECONDS } from "@/lib/presenceStore";
import {
  getRound,
  getWeek,
  rankWeek,
  WEEK_MS,
  type RoundWinner,
  type WeekStanding,
} from "@/lib/rounds";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { warScore, withAttack, type Attack, type WarTally } from "@/lib/war";
import { maskName } from "@/lib/maskName";

const MAX_RECENT_VOTES = 50;
const MAX_WINNERS = 24;
const MAX_RECENT_ATTACKS = 20;
const MAX_LOCAL_VOTES = 5_000;
/** An hour of four people playing non-stop from one connection. */
const MAX_PER_NETWORK_PER_ROUND = 240;
const CACHE_MS = 3_000;
const DISK_FLUSH_DEBOUNCE_MS = 120;

export interface VoteEvent {
  id: string;
  countryCode: string;
  /** Null for rows filed before complaints had a reason. */
  reason: ComplaintReasonId | null;
  note: string | null;
  name: string | null;
  /** Where the visitor was connected from, when that is another country. */
  originCode: string | null;
  number: number | null;
  votedAt: string;
}

/** The same for every visitor, so one answer serves all of them. */
export interface WorldSnapshot {
  roundStartsAt: string;
  roundEndsAt: string;
  /** This round's war, per country. */
  war: Record<string, WarTally>;
  /** Newest first. */
  recentAttacks: Attack[];
  /** Finished rounds, newest first. */
  winners: RoundWinner[];
  /** Hours won since Monday, best first. */
  week: WeekStanding[];
  /** Who won last week, if anybody did. */
  lastWeek: WeekStanding | null;
  /** All complaints ever filed; they have nothing to do with the war. */
  reasonsByCountry: Record<string, Record<string, number>>;
  recentVotes: VoteEvent[];
  activeUsers: number;
}

type Refusal =
  | { error: "waiting" | "network"; nextAt: string }
  | { error: "unavailable" };
export type AttackResult = { attack: Attack; nextAt: string } | Refusal;
export type FileComplaintResult =
  | { complaint: FiledComplaint; nextAt: string }
  | Refusal;

interface CooldownEntry {
  expiresAtMs: number;
}

interface LocalState {
  lastNumber: number;
  /** Newest first. */
  votes: VoteEvent[];
  /** Newest first. */
  attacks: Attack[];
  lastAttack: number;
  cooldownsByKey: Record<string, CooldownEntry>;
}

// ---------------------------------------------------------------------------
// Local fallback (development, or a single long-lived server without Supabase)
// ---------------------------------------------------------------------------

// Shared between route bundles, so pages and APIs see the same complaints.
const shared = globalThis as typeof globalThis & {
  __voteState?: Promise<LocalState>;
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

async function readDiskState(): Promise<LocalState> {
  let parsed: Partial<LocalState> & { recentVotes?: VoteEvent[] } = {};
  try {
    parsed = JSON.parse(await fs.readFile(await resolveStoreFilePath(), "utf8"));
  } catch {
    // First run: start empty.
  }
  return {
    lastNumber: parsed.lastNumber ?? 0,
    cooldownsByKey: { ...parsed.cooldownsByKey },
    attacks: parsed.attacks ?? [],
    lastAttack: parsed.lastAttack ?? 0,
    votes: (parsed.votes ?? parsed.recentVotes ?? []).map((event) => ({
      id: event.id,
      countryCode: event.countryCode,
      reason: getComplaintReason(event.reason)?.id ?? null,
      note: event.note ?? null,
      name: event.name ?? null,
      originCode: event.originCode ?? null,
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

function getLocalState(): Promise<LocalState> {
  return (shared.__voteState ??= readDiskState());
}

function findLocalWinners(attacks: readonly Attack[], before: string) {
  const rounds = new Map<string, Record<string, WarTally>>();
  for (const attack of attacks) {
    const { startsAt } = getRound(Date.parse(attack.at));
    if (startsAt < before) {
      rounds.set(startsAt, withAttack(rounds.get(startsAt) ?? {}, attack));
    }
  }
  const winners: RoundWinner[] = [];
  for (const [startsAt, war] of rounds) {
    const [best] = Object.entries(war)
      .map(([countryCode, tally]) => ({
        startsAt,
        countryCode,
        score: warScore(tally),
      }))
      .sort((a, b) => b.score - a.score);
    if (best && best.score > 0) winners.push(best);
  }
  return winners;
}

async function getLocalSnapshot(): Promise<WorldSnapshot> {
  const { votes, attacks } = await getLocalState();
  const round = getRound();
  const winners = findLocalWinners(attacks, round.startsAt);
  const rankWeekOf = (atMs: number) => {
    const { startsAt, endsAt } = getWeek(atMs);
    return rankWeek(
      winners.filter((won) => won.startsAt >= startsAt && won.startsAt < endsAt),
    );
  };
  let war: Record<string, WarTally> = {};
  for (const attack of attacks) {
    if (attack.at >= round.startsAt) war = withAttack(war, attack);
  }
  const reasonsByCountry: Record<string, Record<string, number>> = {};
  for (const { countryCode, reason } of votes) {
    const reasons = (reasonsByCountry[countryCode] ??= {});
    reasons[reason ?? ""] = (reasons[reason ?? ""] ?? 0) + 1;
  }
  return {
    roundStartsAt: round.startsAt,
    roundEndsAt: round.endsAt,
    war,
    recentAttacks: attacks.slice(0, MAX_RECENT_ATTACKS),
    winners: winners.slice(0, MAX_WINNERS),
    week: rankWeekOf(Date.now()),
    lastWeek: rankWeekOf(Date.now() - WEEK_MS)[0] ?? null,
    reasonsByCountry,
    recentVotes: votes.slice(0, MAX_RECENT_VOTES),
    activeUsers: countLocalVisitors(),
  };
}

/** Returns when the next turn is, and whether this one was taken. */
function takeLocalTurn(state: LocalState, voterKey: string) {
  const nowMs = Date.now();
  const waitsUntil = state.cooldownsByKey[voterKey]?.expiresAtMs ?? 0;
  const isTaken = waitsUntil <= nowMs;
  const expiresAtMs = isTaken ? nowMs + COOLDOWN_SECONDS * 1_000 : waitsUntil;
  if (isTaken) state.cooldownsByKey[voterKey] = { expiresAtMs };
  return {
    isTaken,
    at: new Date(nowMs).toISOString(),
    nextAt: new Date(expiresAtMs).toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

let cached: { data: WorldSnapshot; expiresAt: number } | null = null;
let inflight: Promise<WorldSnapshot | null> | null = null;

interface RawStanding {
  country_code: string;
  wins: number;
  score: number;
}
const toStanding = ({ country_code, wins, score }: RawStanding): WeekStanding => ({
  countryCode: country_code,
  wins,
  score,
});

async function fetchSnapshot(): Promise<WorldSnapshot | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return getLocalSnapshot();

  const round = getRound();
  const { data, error } = await supabase.rpc("world_snapshot", {
    p_round_start: round.startsAt,
    p_online_seconds: ONLINE_SECONDS,
  });
  if (error) {
    console.error("[complaints] Supabase read failed:", error.message);
    return null;
  }
  const raw = data as {
    country_reasons: Record<string, Record<string, number>>;
    recent: Array<{
      id: string;
      country_code: string;
      reason: string | null;
      note: string | null;
      author_name: string | null;
      origin_code: string | null;
      complaint_no: number | null;
      created_at: string;
    }>;
    war: Record<string, WarTally>;
    attacks: Array<{
      id: number;
      country_code: string;
      target_code: string;
      author_name: string | null;
      origin_code: string | null;
      created_at: string;
    }>;
    winners: Array<{ round_start: string; country_code: string; score: number }>;
    week: RawStanding[];
    last_week: RawStanding | null;
    online: number;
  };
  return {
    roundStartsAt: round.startsAt,
    roundEndsAt: round.endsAt,
    war: raw.war,
    recentAttacks: raw.attacks.map((row) => ({
      number: row.id,
      countryCode: row.country_code,
      targetCode: row.target_code,
      name: row.author_name,
      originCode: row.origin_code,
      at: row.created_at,
    })),
    reasonsByCountry: raw.country_reasons,
    recentVotes: raw.recent.map((row) => ({
      id: row.id,
      countryCode: row.country_code,
      reason: getComplaintReason(row.reason)?.id ?? null,
      note: row.note,
      name: row.author_name,
      originCode: row.origin_code,
      number: row.complaint_no,
      votedAt: row.created_at,
    })),
    winners: raw.winners.map((row) => ({
      startsAt: new Date(row.round_start).toISOString(),
      countryCode: row.country_code,
      score: row.score,
    })),
    week: raw.week.map(toStanding),
    lastWeek: raw.last_week ? toStanding(raw.last_week) : null,
    activeUsers: raw.online,
  };
}

/** Names are masked on the way out, so older ones are covered too. */
function withMaskedNames(snapshot: WorldSnapshot): WorldSnapshot {
  const mask = <T extends { name: string | null }>(entry: T): T =>
    entry.name ? { ...entry, name: maskName(entry.name) } : entry;
  return {
    ...snapshot,
    recentAttacks: snapshot.recentAttacks.map(mask),
    recentVotes: snapshot.recentVotes.map(mask),
  };
}

/** Null when the database cannot answer and nothing recent is known. */
export async function getWorldSnapshot(): Promise<WorldSnapshot | null> {
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  inflight ??= fetchSnapshot()
    .then((read) => {
      const data = read && withMaskedNames(read);
      if (data) cached = { data, expiresAt: Date.now() + CACHE_MS };
      return data;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

interface Player {
  countryCode: string;
  originCode: string | null;
  name: string;
  voterKey: string;
  networkKey: string;
}

/**
 * The SQL functions take the turn and record what was done in one transaction, so
 * parallel requests cannot double up and a failure never burns the turn.
 */
async function callTurn(
  fn: "file_round_complaint" | "attack_country",
  player: Player,
  args: Record<string, string | null>,
): Promise<{ number: number; nextAt: string } | Refusal> {
  const { data, error } = await getSupabaseAdmin()!.rpc(fn, {
    p_voter_key: player.voterKey,
    p_network_key: player.networkKey,
    p_country_code: player.countryCode,
    p_author_name: player.name,
    p_origin_code: player.originCode,
    p_cooldown_seconds: COOLDOWN_SECONDS,
    p_network_limit: MAX_PER_NETWORK_PER_ROUND,
    ...args,
  });
  if (error) {
    console.error(`[world] ${fn} failed:`, error.message);
    return { error: "unavailable" };
  }
  const turn = data as {
    error?: "waiting" | "network";
    number?: number;
    next_at: string;
  };
  if (turn.error || !turn.number) {
    return { error: turn.error ?? "waiting", nextAt: turn.next_at };
  }
  return { number: turn.number, nextAt: turn.next_at };
}

export async function fileComplaint(
  input: Player & { reason: ComplaintReasonId; note: string | null },
): Promise<FileComplaintResult> {
  const { countryCode, originCode, reason, note } = input;
  const name = maskName(input.name);
  if (getSupabaseAdmin()) {
    const turn = await callTurn("file_round_complaint", input, {
      p_reason: reason,
      p_note: note,
    });
    if ("error" in turn) return turn;
    return {
      complaint: { number: turn.number, countryCode, originCode, reason, note, name },
      nextAt: turn.nextAt,
    };
  }

  const state = await getLocalState();
  const { isTaken, at, nextAt } = takeLocalTurn(state, input.voterKey);
  if (!isTaken) return { error: "waiting", nextAt };
  state.lastNumber += 1;
  const complaint = {
    number: state.lastNumber,
    countryCode,
    originCode,
    reason,
    note,
    name,
  };
  state.votes = [
    { ...complaint, id: crypto.randomUUID(), votedAt: at },
    ...state.votes,
  ].slice(0, MAX_LOCAL_VOTES);
  scheduleDiskFlush();
  return { complaint, nextAt };
}

export async function attackCountry(
  input: Player & { targetCode: string },
): Promise<AttackResult> {
  const { countryCode, originCode, targetCode } = input;
  const name = maskName(input.name);
  const describe = (number: number, at: string): Attack => ({
    number,
    countryCode,
    targetCode,
    originCode,
    name,
    at,
  });
  if (getSupabaseAdmin()) {
    const turn = await callTurn("attack_country", input, {
      p_target_code: targetCode,
    });
    if ("error" in turn) return turn;
    return {
      attack: describe(turn.number, new Date().toISOString()),
      nextAt: turn.nextAt,
    };
  }

  const state = await getLocalState();
  const { isTaken, at, nextAt } = takeLocalTurn(state, input.voterKey);
  if (!isTaken) return { error: "waiting", nextAt };
  state.lastAttack += 1;
  const attack = describe(state.lastAttack, at);
  state.attacks = [attack, ...state.attacks].slice(0, MAX_LOCAL_VOTES);
  scheduleDiskFlush();
  return { attack, nextAt };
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

type Written = Pick<VoteEvent, "note" | "name" | "originCode">;

/** The words behind a certificate link. Empty when it matches no complaint. */
export async function getComplaintWords(
  complaint: Pick<ResolvedComplaint, "number" | "country" | "reason">,
): Promise<Written> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data } = await supabase
      .from("vote_history")
      .select("note, author_name, origin_code")
      .eq("complaint_no", complaint.number)
      .eq("country_code", complaint.country.code)
      .eq("reason", complaint.reason.id)
      .maybeSingle();
    return {
      note: (data?.note as string | null | undefined) ?? null,
      name: data?.author_name ? maskName(String(data.author_name)) : null,
      originCode: (data?.origin_code as string | null | undefined) ?? null,
    };
  }
  const state = await getLocalState();
  const event = state.votes.find(
    (entry) =>
      entry.number === complaint.number &&
      entry.countryCode === complaint.country.code &&
      entry.reason === complaint.reason.id,
  );
  return {
    note: event?.note ?? null,
    name: event?.name ? maskName(event.name) : null,
    originCode: event?.originCode ?? null,
  };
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
  const state = await getLocalState();
  return state.votes
    .filter((event) => event.note || event.name)
    .map(({ id, countryCode, note, name, votedAt }) => ({
      id,
      countryCode,
      note,
      name,
      votedAt,
    }));
}

/** Reattacks nickname and words; the complaint itself still counts. */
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
    cached = null;
    return true;
  }
  const state = await getLocalState();
  state.votes = state.votes.map((event) =>
    event.id === id ? { ...event, note: null, name: null } : event,
  );
  scheduleDiskFlush();
  return true;
}
