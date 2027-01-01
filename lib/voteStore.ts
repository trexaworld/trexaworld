import fs from "node:fs/promises";
import path from "node:path";

import { withAmmo } from "@/lib/ammoStore";
import {
  COOLDOWN_SECONDS,
  getComplaintReason,
  type ComplaintReasonId,
  type ResolvedComplaint,
} from "@/lib/complaints";
import { HOLDER_COOLDOWN_SECONDS } from "@/lib/holder";
import { countLocalVisitors, ONLINE_SECONDS } from "@/lib/presenceStore";
import {
  getRound,
  getWeek,
  getWeekNumber,
  countsFrom,
  getRecounted,
  isRecounted,
  isVoided,
  rankWeek,
  ROUND_MS,
  WEEK_MS,
  type PastWeek,
  type RoundWinner,
  type WeekStanding,
  VOIDED,
} from "@/lib/rounds";
import { countLiveVisitors } from "@/lib/liveServer";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { getTiedLeaders, warScore, withAttack, type Attack, type WarTally,
  COUNTRY_ATTACKS_PER_MINUTE,
  PLAYER_ATTACKS_PER_ROUND,
} from "@/lib/war";
import { maskName, maskText } from "@/lib/maskName";

const MAX_RECENT_VOTES = 50;
const MAX_WINNERS = 24;
const MAX_RECENT_ATTACKS = 20;
const MAX_LOCAL_VOTES = 5_000;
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
  /** The weeks before this one that somebody won, newest first. */
  pastWeeks: PastWeek[];
  /** All complaints ever filed; they have nothing to do with the war. */
  reasonsByCountry: Record<string, Record<string, number>>;
  recentVotes: VoteEvent[];
  activeUsers: number;
  /** Real attacks in the last 24 hours. */
  attacksToday: number;
}

type Refusal =
  | { error: "waiting" | "network"; nextAt: string }
  | { error: "unavailable" };
export type AttackResult = { attack: Attack; nextAt: string } | Refusal;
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
    if (startsAt < before && attack.at >= countsFrom(startsAt) && !isVoided(attack)) {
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

const PAST_WEEKS_SHOWN = 8;
const PAST_WEEK_TOP = 3;

/** A moment in each of the last weeks the war was played, newest first. */
const listPastWeeks = () =>
  Array.from(
    { length: PAST_WEEKS_SHOWN },
    (_, index) => Date.now() - (index + 1) * WEEK_MS,
  ).filter((atMs) => getWeekNumber(atMs) >= 1);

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
    if (attack.at >= countsFrom(round.startsAt) && !isVoided(attack)) {
      war = withAttack(war, attack);
    }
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
    pastWeeks: listPastWeeks().flatMap((atMs) => {
      const top = rankWeekOf(atMs).slice(0, PAST_WEEK_TOP);
      return top.length > 0 ? [{ startsAt: getWeek(atMs).startsAt, top }] : [];
    }),
    reasonsByCountry,
    recentVotes: votes.slice(0, MAX_RECENT_VOTES),
    activeUsers: countLocalVisitors(),
    attacksToday: attacks.filter(
      ({ at }) => Date.parse(at) > Date.now() - DAY_MS,
    ).length,
  };
}

/** Returns when the next turn is, and whether this one was taken. */
function takeLocalTurn(
  state: LocalState,
  voterKey: string,
  cooldownSeconds = COOLDOWN_SECONDS,
) {
  const nowMs = Date.now();
  const waitsUntil = state.cooldownsByKey[voterKey]?.expiresAtMs ?? 0;
  const isTaken = waitsUntil <= nowMs;
  const expiresAtMs = isTaken ? nowMs + cooldownSeconds * 1_000 : waitsUntil;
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
interface RawWinner {
  round_start: string;
  country_code: string;
  score: number;
}
const toWinner = (row: RawWinner): RoundWinner => ({
  startsAt: new Date(row.round_start).toISOString(),
  countryCode: row.country_code,
  score: row.score,
});

interface RawTotal {
  country_code: string;
  attacks: number;
  hits: number;
  score: number;
  last_at: string | null;
}

/** An hour bots spoiled, counted only from when they were out. */
async function recount(startsAt: string): Promise<RawTotal[]> {
  const supabase = getSupabaseAdmin()!;
  const endsAt = new Date(Date.parse(startsAt) + ROUND_MS).toISOString();
  const entries = VOIDED.filter(({ from }) => from >= startsAt && from < endsAt);
  const [{ data, error }, hitsTaken, ...voided] = await Promise.all([
    supabase.rpc("war_totals", { p_from: countsFrom(startsAt), p_to: endsAt }),
    Promise.all(
      entries
        .filter(({ isReset }) => isReset)
        .map(async ({ countryCode, from, to }) => {
          const answer = await supabase
            .from("war_attacks")
            .select("id", { count: "exact", head: true })
            .eq("target_code", countryCode)
            .gte("created_at", from)
            .lt("created_at", to);
          if (answer.error) throw new Error(`[world] Recount failed: ${answer.error.message}`);
          return { countryCode, count: answer.count ?? 0 };
        }),
    ),
    ...entries.map((entry) => {
      const attacks = supabase
        .from("war_attacks")
        .select("country_code, target_code")
        .eq("country_code", entry.countryCode)
        .gte("created_at", entry.from)
        .lt("created_at", entry.to)
        .limit(1_000);
      return entry.names ? attacks.in("author_name", [...entry.names]) : attacks;
    }),
  ]);
  const problem = error ?? voided.find((answer) => answer.error)?.error;
  if (problem) throw new Error(`[world] Recount failed: ${problem.message}`);
  const undone = voided.flatMap((answer) => answer.data ?? []);
  return (data as RawTotal[]).map((total) => {
    const code = total.country_code;
    const attacks =
      total.attacks - undone.filter((row) => row.country_code === code).length;
    const hits =
      total.hits -
      undone.filter((row) => row.target_code === code).length -
      (hitsTaken.find(({ countryCode }) => countryCode === code)?.count ?? 0);
    return { ...total, attacks, hits, score: warScore({ attacks, hits }) };
  });
}

/** Hours that are over never change again. */
const recountedWinners = new Map<string, RoundWinner | null>();

async function getRecountedWinner(startsAt: string): Promise<RoundWinner | null> {
  const known = recountedWinners.get(startsAt);
  if (known !== undefined) return known;
  const isEmpty = Date.parse(countsFrom(startsAt)) >= Date.parse(startsAt) + ROUND_MS;
  const [best] = (isEmpty ? [] : await recount(startsAt))
    .filter(({ score }) => score > 0)
    // On a tie, whoever got there first, as in the database.
    .sort(
      (a, b) =>
        b.score - a.score || (a.last_at ?? "").localeCompare(b.last_at ?? ""),
    );
  const winner = best
    ? { startsAt, countryCode: best.country_code, score: best.score }
    : null;
  // An attack made at the bell may still be on its way.
  if (Date.now() > Date.parse(startsAt) + ROUND_MS + 10_000) {
    recountedWinners.set(startsAt, winner);
  }
  return winner;
}

/** Puts the real winners in place of the ones the bots made. */
async function correctWinners(
  winners: readonly RoundWinner[],
  span: { startsAt: string; endsAt: string },
): Promise<RoundWinner[]> {
  const recounted = await Promise.all(getRecounted(span).map(getRecountedWinner));
  return [
    ...winners.filter(({ startsAt }) => !isRecounted(startsAt)),
    ...recounted.filter((winner) => winner !== null),
  ].sort((a, b) => b.startsAt.localeCompare(a.startsAt));
}

/** The week the database cannot rank itself. Null when it can. */
async function rankCorrectedWeek(atMs: number): Promise<WeekStanding[] | null> {
  return getRecounted(getWeek(atMs)).length === 0 ? null : rankWeekAt(atMs);
}

async function rankWeekAt(atMs: number): Promise<WeekStanding[]> {
  const span = getWeek(atMs);
  const supabase = getSupabaseAdmin();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("rounds")
    .select("round_start, country_code, score")
    .gte("round_start", span.startsAt)
    .lt("round_start", span.endsAt);
  if (error) throw new Error(`[world] Week failed: ${error.message}`);
  return rankWeek(await correctWinners((data as RawWinner[]).map(toWinner), span));
}

const PAST_WEEKS_CACHE_MS = 60_000;
/** Its last hour is certainly written down by then. */
const WEEK_SETTLES_MS = 2 * ROUND_MS;
const settledWeeks = new Map<string, PastWeek>();
let pastWeeks = { value: [] as PastWeek[], expiresAt: 0 };

/** A finished week never changes, so each is read from the database once. */
async function getPastWeeks(): Promise<PastWeek[]> {
  if (pastWeeks.expiresAt > Date.now()) return pastWeeks.value;
  let { value } = pastWeeks;
  try {
    const weeks = await Promise.all(
      listPastWeeks().map(async (atMs) => {
        const { startsAt, endsAt } = getWeek(atMs);
        const known = settledWeeks.get(startsAt);
        if (known) return known;
        const top = (await rankWeekAt(atMs)).slice(0, PAST_WEEK_TOP);
        const week = { startsAt, top };
        if (Date.parse(endsAt) + WEEK_SETTLES_MS < Date.now()) {
          settledWeeks.set(startsAt, week);
        }
        return week;
      }),
    );
    value = weeks.filter(({ top }) => top.length > 0);
  } catch (problem) {
    // The war goes on without its history.
    console.error(problem);
  }
  pastWeeks = { value, expiresAt: Date.now() + PAST_WEEKS_CACHE_MS };
  return value;
}

const toStanding = ({ country_code, wins, score }: RawStanding): WeekStanding => ({
  countryCode: country_code,
  wins,
  score,
});

/** Says when those sharing first place last attacked, which decides between them. */
async function withTiesDated(
  war: Record<string, WarTally>,
  startsAt: string,
): Promise<Record<string, WarTally>> {
  const supabase = getSupabaseAdmin();
  const tied = supabase ? getTiedLeaders(war) : [];
  // A crowd of ones at the start of the hour is no race yet.
  if (!supabase || tied.length === 0 || tied.length > 6) return war;
  const dated = await Promise.all(
    tied.map(async (code) => {
      const { data, error } = await supabase
        .from("war_attacks")
        .select("created_at")
        .eq("country_code", code)
        .gte("created_at", startsAt)
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) console.error("[world] Tie failed:", error.message);
      return [code, { ...war[code], lastAt: data?.[0]?.created_at as string | undefined }] as const;
    }),
  );
  return { ...war, ...Object.fromEntries(dated) };
}

const DAY_MS = 24 * 60 * 60 * 1_000;
const PACE_MS = 60_000;
const DAY_COUNT_CACHE_MS = 60_000;
let dayCount = { value: 0, expiresAt: 0 };

/** Changes slowly, so once a minute is plenty for the database. */
async function countAttacksToday(): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (!supabase || dayCount.expiresAt > Date.now()) return dayCount.value;
  const { count, error } = await supabase
    .from("war_attacks")
    .select("id", { count: "exact", head: true })
    .gte("created_at", new Date(Date.now() - DAY_MS).toISOString());
  if (error) console.error("[world] Day count failed:", error.message);
  dayCount = {
    value: count ?? dayCount.value,
    expiresAt: Date.now() + DAY_COUNT_CACHE_MS,
  };
  return dayCount.value;
}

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
      is_holder?: boolean;
      created_at: string;
    }>;
    winners: RawWinner[];
    week: RawStanding[];
    last_week: RawStanding | null;
    online: number;
  };
  const winners = raw.winners.map(toWinner);
  const corrected = await Promise.all([
    rankCorrectedWeek(Date.now()),
    rankCorrectedWeek(Date.now() - WEEK_MS),
    correctWinners(winners, {
      startsAt: winners.at(-1)?.startsAt ?? round.startsAt,
      endsAt: round.startsAt,
    }),
    isRecounted(round.startsAt) ? recount(round.startsAt) : null,
  ]).catch((problem) => {
    console.error(problem);
    return null;
  });
  // Better the last good numbers than the bots' for a moment.
  if (!corrected) return null;
  const [week, lastWeek, realWinners, recounted] = corrected;
  const war = recounted
    ? Object.fromEntries(
        recounted.map(({ country_code, attacks, hits }) => [country_code, { attacks, hits }]),
      )
    : raw.war;
  return {
    roundStartsAt: round.startsAt,
    roundEndsAt: round.endsAt,
    war: await withTiesDated(war, round.startsAt),
    recentAttacks: raw.attacks.map((row) => ({
      number: row.id,
      countryCode: row.country_code,
      targetCode: row.target_code,
      name: row.author_name,
      originCode: row.origin_code,
      isHolder: row.is_holder === true,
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
    winners: realWinners,
    week: week ?? raw.week.map(toStanding),
    lastWeek:
      lastWeek === null
        ? raw.last_week && toStanding(raw.last_week)
        : (lastWeek[0] ?? null),
    pastWeeks: await getPastWeeks(),
    activeUsers: raw.online,
    attacksToday: await countAttacksToday(),
  };
}

/** Masked on the way out, so older names and words are covered too. */
function withMaskedWords(snapshot: WorldSnapshot): WorldSnapshot {
  const mask = <T extends { name: string | null }>(entry: T): T =>
    entry.name ? { ...entry, name: maskName(entry.name) } : entry;
  return {
    ...snapshot,
    recentAttacks: snapshot.recentAttacks.map(mask),
    recentVotes: snapshot.recentVotes.map((vote) => ({
      ...mask(vote),
      note: vote.note && maskText(vote.note),
    })),
  };
}

/** Null when the database cannot answer and nothing recent is known. */
export async function getWorldSnapshot(): Promise<WorldSnapshot | null> {
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  inflight ??= fetchSnapshot()
    .then(async (read) => {
      const data = read && withMaskedWords(read);
      if (data) data.recentAttacks = await withAmmo(data.recentAttacks);
      if (data) data.activeUsers = (await countLiveVisitors()) ?? data.activeUsers;
      if (data) cached = { data, expiresAt: Date.now() + CACHE_MS };
      return data;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export interface TopAttacker {
  name: string;
  attacks: number;
}
const TOP_ATTACKERS = 3;

/** Who attacked most for a country this hour. Null when nobody can tell. */
export async function getTopAttackers(
  countryCode: string,
): Promise<TopAttacker[] | null> {
  const startsAt = countsFrom(getRound().startsAt);
  const supabase = getSupabaseAdmin();
  let names: Array<string | null>;
  if (supabase) {
    const { data, error } = await supabase
      .from("war_attacks")
      .select("author_name, created_at")
      .eq("country_code", countryCode)
      .gte("created_at", startsAt)
      .order("created_at", { ascending: false })
      .limit(1_000);
    if (error) {
      console.error("[world] Top attackers failed:", error.message);
      return null;
    }
    names = data
      .filter((row) => !isVoided({
        countryCode,
        name: row.author_name as string | null,
        at: new Date(row.created_at).toISOString(),
      }))
      .map((row) => row.author_name as string | null);
  } else {
    names = (await getLocalState()).attacks
      .filter((attack) => attack.countryCode === countryCode && attack.at >= startsAt && !isVoided(attack))
      .map(({ name }) => name);
  }
  const counts = new Map<string, number>();
  for (const name of names) {
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_ATTACKERS)
    .map(([name, attacks]) => ({ name: maskName(name), attacks }));
}

export interface TopPlayer extends TopAttacker {
  countryCode: string;
  originCode: string | null;
}
const TOP_PLAYERS = 25;
const MORE_PLAYERS = 500;
export interface PlayerStandings {
  players: TopPlayer[];
  /** Everyone after them, in order: name and attacks, so all can find themselves. */
  others: Array<[name: string, attacks: number]>;
}
/** The database hands out this many rows at a time. */
const PAGE = 1_000;
const PAGES = 4;

/** Who attacked most in the last day. Null when nobody can tell. */
export async function getTopPlayers(): Promise<PlayerStandings | null> {
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const supabase = getSupabaseAdmin();
  let attacks: Array<{ name: string | null; countryCode: string; originCode: string | null; at: string }>;
  if (supabase) {
    attacks = [];
    // One after the other: a quiet day needs only the first.
    for (let page = 0; page < PAGES; page += 1) {
      const { data, error } = await supabase
        .from("war_attacks")
        .select("author_name, country_code, origin_code, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .range(page * PAGE, (page + 1) * PAGE - 1);
      if (error) {
        console.error("[world] Top players failed:", error.message);
        return null;
      }
      attacks.push(
        ...data.map((row) => ({
          name: row.author_name as string | null,
          countryCode: row.country_code as string,
          originCode: row.origin_code as string | null,
          at: new Date(row.created_at as string).toISOString(),
        })),
      );
      if (data.length < PAGE) break;
    }
  } else {
    attacks = (await getLocalState()).attacks
      .filter(({ at }) => at >= since)
      .map(({ name, countryCode, originCode, at }) => ({ name, countryCode, originCode, at }))
      .sort((a, b) => b.at.localeCompare(a.at));
  }
  const players = new Map<string, TopPlayer>();
  for (const { name, countryCode, originCode, at } of attacks) {
    if (!name || isVoided({ countryCode, name, at })) continue;
    const player = players.get(name);
    if (player) player.attacks += 1;
    // Newest first, so this is the country they fight for now.
    else players.set(name, { name, countryCode, originCode, attacks: 1 });
  }
  const ranked = [...players.values()]
    .sort((a, b) => b.attacks - a.attacks)
    .slice(0, TOP_PLAYERS + MORE_PLAYERS)
    .map((player) => ({ ...player, name: maskName(player.name) }));
  return {
    players: ranked.slice(0, TOP_PLAYERS),
    others: ranked.slice(TOP_PLAYERS).map(({ name, attacks }) => [name, attacks]),
  };
}

/** When the country may attack again, or null when it may right now. */
export async function getCountryWait(countryCode: string): Promise<string | null> {
  const since = new Date(Date.now() - PACE_MS).toISOString();
  const supabase = getSupabaseAdmin();
  let latest: string[];
  if (supabase) {
    const { data, error } = await supabase
      .from("war_attacks")
      .select("created_at")
      .eq("country_code", countryCode)
      .gt("created_at", since)
      .order("created_at", { ascending: false })
      .limit(COUNTRY_ATTACKS_PER_MINUTE);
    if (error) {
      // Better one attack too many than a war that stands still.
      console.error("[world] Country pace failed:", error.message);
      return null;
    }
    latest = data.map((row) => String(row.created_at));
  } else {
    latest = (await getLocalState()).attacks
      .filter((attack) => attack.countryCode === countryCode && attack.at > since)
      .slice(0, COUNTRY_ATTACKS_PER_MINUTE)
      .map(({ at }) => at);
  }
  const oldest = latest[COUNTRY_ATTACKS_PER_MINUTE - 1];
  return oldest ? new Date(Date.parse(oldest) + PACE_MS).toISOString() : null;
}

/** How many attacks somebody has made in all. */
export async function countAttacks(name: string): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return (await getLocalState()).attacks.filter((attack) => attack.name === name).length;
  }
  const { count, error } = await supabase
    .from("war_attacks")
    .select("id", { count: "exact", head: true })
    .eq("author_name", name);
  if (error) throw new Error(`[world] ${error.message}`);
  return count ?? 0;
}

interface Player {
  countryCode: string;
  originCode: string | null;
  name: string;
  voterKey: string;
}

/**
 * The SQL functions take the turn and record what was done in one transaction, so
 * parallel requests cannot double up and a failure never burns the turn.
 */
async function callTurn(
  fn: "attack_country",
  player: Player,
  args: Record<string, string | number | boolean | null>,
): Promise<{ number: number; nextAt: string } | Refusal> {
  const { data, error } = await getSupabaseAdmin()!.rpc(fn, {
    p_voter_key: player.voterKey,
    // The hourly count is kept per player; a new nickname does not reset it.
    p_network_key: player.voterKey,
    p_country_code: player.countryCode,
    p_author_name: player.name,
    p_origin_code: player.originCode,
    p_cooldown_seconds: COOLDOWN_SECONDS,
    p_network_limit: PLAYER_ATTACKS_PER_ROUND,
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

async function getLastAttackAt(name: string): Promise<number | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const masked = maskName(name);
    const last = (await getLocalState()).attacks.find((attack) => attack.name === masked);
    return last ? Date.parse(last.at) : null;
  }
  const { data, error } = await supabase
    .from("war_attacks")
    .select("created_at")
    .eq("author_name", name)
    .gt("created_at", new Date(Date.now() - COOLDOWN_SECONDS * 1_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) throw new Error(`[world] ${error.message}`);
  return data[0] ? Date.parse(String(data[0].created_at)) : null;
}

/**
 * Makes a running wait as long as the faster pace, counted from their last
 * attack, so one that was short already gets no shorter. Says when it is over
 * now, or null when nobody was waiting.
 */
export async function shortenWait(
  { voterKey, name }: Pick<Player, "voterKey" | "name">,
  paceSeconds: number,
): Promise<string | null> {
  const now = Date.now();
  const attackedAt = await getLastAttackAt(name);
  const shorter = (until: number) =>
    attackedAt === null ? until : Math.min(until, Math.max(now, attackedAt + paceSeconds * 1_000));
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const wait = (await getLocalState()).cooldownsByKey[voterKey];
    if (!wait || wait.expiresAtMs <= now) return null;
    wait.expiresAtMs = shorter(wait.expiresAtMs);
    return new Date(wait.expiresAtMs).toISOString();
  }
  const table = () => supabase.from("network_cooldowns");
  const { data, error } = await table()
    .select("expires_at")
    .eq("voter_key", voterKey)
    .gt("expires_at", new Date(now).toISOString())
    .maybeSingle();
  if (error) throw new Error(`[world] ${error.message}`);
  if (!data) return null;
  const until = new Date(shorter(Date.parse(String(data.expires_at)))).toISOString();
  // Only the wait that was read: an attack made meanwhile has a new one.
  const { error: failed } = await table()
    .update({ expires_at: until })
    .eq("voter_key", voterKey)
    .eq("expires_at", data.expires_at);
  if (failed) throw new Error(`[world] ${failed.message}`);
  return until;
}

export async function attackCountry(
  input: Player & { targetCode: string; isHolder: boolean; boostPace: number | null },
): Promise<AttackResult> {
  const { countryCode, originCode, targetCode, isHolder } = input;
  const waitSeconds =
    isHolder ? HOLDER_COOLDOWN_SECONDS : (input.boostPace ?? COOLDOWN_SECONDS);
  const name = maskName(input.name);
  const describe = (number: number, at: string): Attack => ({
    number,
    countryCode,
    targetCode,
    originCode,
    isHolder,
    name,
    at,
  });
  if (getSupabaseAdmin()) {
    const turn = await callTurn("attack_country", input, {
      p_target_code: targetCode,
      p_cooldown_seconds: waitSeconds,
      ...(isHolder && { p_is_holder: true }),
    });
    if ("error" in turn) return turn;
    return {
      attack: describe(turn.number, new Date().toISOString()),
      nextAt: turn.nextAt,
    };
  }

  const state = await getLocalState();
  const { isTaken, at, nextAt } = takeLocalTurn(state, input.voterKey, waitSeconds);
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
