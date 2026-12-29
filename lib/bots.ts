import type { Attack } from "@/lib/war";

/**
 * Bots keep the map moving while few people are around. They are always labelled,
 * never score, never win and never count as online. Everything about them follows
 * from the clock, so everyone sees the same ones and no server is involved.
 */
const STEP_MS = 14_000;
const STEPS_SHOWN = 14;
/** With this many real attacks in two minutes, the bots rest. */
const ENOUGH_PEOPLE = 4;
const PEOPLE_WINDOW_MS = 120_000;

const BOTS = [
  ["martaa_", "ESP"], ["kaan34", "TUR"], ["lucasbr", "BRA"], ["emz", "GBR"],
  ["yukii", "JPN"], ["jonas.k", "DEU"], ["priya07", "IND"], ["chlo", "FRA"],
  ["bigmike", "USA"], ["sofi", "ITA"], ["piotrek", "POL"], ["dieguito", "MEX"],
  ["annushka", "UKR"], ["omar_x", "EGY"], ["liamm", "CAN"], ["mateo10", "ARG"],
  ["noortje", "NLD"], ["minho", "KOR"], ["erikk", "SWE"], ["ayuu", "IDN"],
  ["jacko", "AUS"], ["tunde9", "NGA"], ["eleni", "GRC"],
] as const;

/** A steady pseudo-random number for a step of the clock. */
function roll(step: number, salt: number): number {
  let x = Math.imul(step ^ Math.imul(salt, 0x9e3779b1), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}

/** The attack of one step, or null when nobody moves then. */
function botAttackAt(step: number): Attack | null {
  if (roll(step, 1) < 0.35) return null;
  // Walks through all of them, so no bot is back within a minute.
  const index = (step * 7) % BOTS.length;
  const [name, countryCode] = BOTS[index]!;
  const offset = 1 + Math.floor(roll(step, 2) * (BOTS.length - 1));
  const targetCode = BOTS[(index + offset) % BOTS.length]![1];
  return {
    // Below every real attack, so the two can never be mixed up.
    number: -step,
    countryCode,
    targetCode,
    name,
    originCode: null,
    at: new Date((step + roll(step, 3)) * STEP_MS).toISOString(),
    isBot: true,
  };
}

/** The bots' latest attacks, newest first; empty while people keep it busy. */
export function recentBotAttacks(now: number, real: readonly Attack[]): Attack[] {
  const people = real.filter(({ at }) => now - Date.parse(at) < PEOPLE_WINDOW_MS);
  if (people.length >= ENOUGH_PEOPLE) return [];
  const step = Math.floor(now / STEP_MS);
  return Array.from({ length: STEPS_SHOWN }, (_, back) =>
    botAttackAt(step - back),
  ).filter((attack) => attack !== null && Date.parse(attack.at) <= now) as Attack[];
}

/** How long until a bot moves again; the gaps are uneven, like people's. */
export function msToNextBot(now: number): number {
  for (let step = Math.floor(now / STEP_MS); ; step += 1) {
    const at = Date.parse(botAttackAt(step)?.at ?? "");
    if (at > now) return at - now;
  }
}
