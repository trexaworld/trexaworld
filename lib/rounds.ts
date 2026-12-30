import type { Translate } from "@/lib/languages/translate";

/** The end of a round, when every attack counts. */
export const LAST_CALL_MS = 5 * 60 * 1_000;
/** Every hour, on the hour, the war starts over and one country has won. */
export const ROUND_MS = 60 * 60 * 1_000;
const DAY_MS = 24 * ROUND_MS;
export const WEEK_MS = 7 * DAY_MS;
/** Monday, January 5th 1970: weeks start on Monday at 00:00 UTC. */
const FIRST_MONDAY_MS = 4 * DAY_MS;

function getSpan(nowMs: number, lengthMs: number, originMs: number) {
  const startsAtMs =
    Math.floor((nowMs - originMs) / lengthMs) * lengthMs + originMs;
  return {
    startsAt: new Date(startsAtMs).toISOString(),
    endsAt: new Date(startsAtMs + lengthMs).toISOString(),
  };
}

export function getRound(nowMs = Date.now()) {
  return getSpan(nowMs, ROUND_MS, 0);
}

/** Monday, December 28th 2026: the first week the war was played. */
const FIRST_WEEK_MS = Date.UTC(2026, 11, 28);

/** 1 for the first week of the war. */
export const getWeekNumber = (atMs: number) =>
  Math.floor((atMs - FIRST_WEEK_MS) / WEEK_MS) + 1;

export function getWeek(nowMs = Date.now()) {
  return getSpan(nowMs, WEEK_MS, FIRST_MONDAY_MS);
}

/**
 * Hours that bots spoiled, and since when they count instead. Counting from the
 * end of the hour means nobody won it.
 */
const RECOUNTED: Record<string, string> = {
  "2026-12-29T22:00:00.000Z": "2026-12-29T23:00:00.000Z",
  "2026-12-29T23:00:00.000Z": "2026-12-29T23:06:00.000Z",
  // Counts from its start; only what is voided below is taken out.
  "2026-12-30T00:00:00.000Z": "2026-12-30T00:00:00.000Z",
};

/** Attacks that do not count, though everything around them does. */
export const VOIDED: ReadonlyArray<{
  countryCode: string;
  /** Only these players; everybody when left out. */
  names?: readonly string[];
  from: string;
  to: string;
  /** The hits they took are gone too, so they start over from zero. */
  isReset?: boolean;
}> = [
  { countryCode: "ROU", from: "2026-12-29T23:06:00.000Z", to: "2026-12-29T23:44:00.000Z" },
  // The same bot, trying other countries.
  { countryCode: "DEU", names: ["sorin"], from: "2026-12-29T23:06:00.000Z", to: "2026-12-30T00:00:00.000Z" },
  { countryCode: "TCD", names: ["tudor20", "adrian", "ionut"], from: "2026-12-29T23:06:00.000Z", to: "2026-12-30T00:00:00.000Z" },
  // Started over by the owner of the game, twice within the hour.
  { countryCode: "FRA", from: "2026-12-30T00:00:00.000Z", to: "2026-12-30T00:55:30.000Z", isReset: true },
];

export const isVoided = (attack: { countryCode: string; name: string | null; at: string }) =>
  VOIDED.some(
    ({ countryCode, names, from, to }) =>
      attack.countryCode === countryCode &&
      attack.at >= from &&
      attack.at < to &&
      (!names || names.includes(attack.name ?? "")),
  );

/** When the attacks of an hour start to count. */
export const countsFrom = (roundStartsAt: string) =>
  RECOUNTED[roundStartsAt] ?? roundStartsAt;

export const isRecounted = (roundStartsAt: string) => roundStartsAt in RECOUNTED;

/** The spoiled hours between two times that are over. */
export const getRecounted = (span: { startsAt: string; endsAt: string }) =>
  Object.keys(RECOUNTED).filter(
    (at) =>
      at >= span.startsAt &&
      at < span.endsAt &&
      Date.parse(at) + ROUND_MS <= Date.now(),
  );

export interface RoundWinner {
  startsAt: string;
  countryCode: string;
  score: number;
}

/** A week is won with hours, not points; points only break ties. */
export interface WeekStanding {
  countryCode: string;
  /** Hours this country won. */
  wins: number;
  /** The points it won them with. */
  score: number;
}

/** A week that is over, with its best countries first. */
export interface PastWeek {
  startsAt: string;
  top: WeekStanding[];
}

/** Best first. `week_standings` in supabase/schema.sql does the same. */
export function rankWeek(winners: readonly RoundWinner[]): WeekStanding[] {
  const byCode = new Map<string, WeekStanding>();
  for (const { countryCode, score } of winners) {
    const entry = byCode.get(countryCode) ?? { countryCode, wins: 0, score: 0 };
    byCode.set(countryCode, {
      countryCode,
      wins: entry.wins + 1,
      score: entry.score + score,
    });
  }
  return [...byCode.values()].sort(
    (a, b) =>
      b.wins - a.wins ||
      b.score - a.score ||
      a.countryCode.localeCompare(b.countryCode),
  );
}

export const hoursWon = (t: Translate, wins: number): string =>
  t("{n} hour won|{n} hours won", { n: wins });
