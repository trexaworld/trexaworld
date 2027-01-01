import type { Ammo } from "@/lib/ammo";

/**
 * One hour of war for one country. The score only adds and subtracts totals, so
 * it comes out the same whatever order a crowd's attacks arrive in. `war_totals`
 * in supabase/schema.sql crowns winners with the same formula, from zero up.
 */
export interface WarTally {
  attacks: number;
  /** Attacks aimed at this country. */
  hits: number;
  /** Its own last attack. Only filled in where it decides who is first. */
  lastAt?: string;
}

export interface Attack {
  number: number;
  countryCode: string;
  targetCode: string;
  name: string | null;
  /** Where the attacker is connected from, when that is another country. */
  originCode: string | null;
  /** Attacks more often, for holding the coin. Everyone sees why. */
  isHolder?: boolean;
  /** What they threw. Only known while it flies, nothing keeps it. */
  ammo?: Ammo;
  at: string;
}

/** What an attack earns, and what it costs the target. */
export const ATTACK_POINTS = 2;
export const HIT_POINTS = 1;
/** However many play for it, so a crowd or a row of bots cannot run away with the hour. */
export const COUNTRY_ATTACKS_PER_MINUTE = 8;
/**
 * More than the shortest wait leaves room for, so nobody ever meets it. Only
 * there in case something finds a way around the waits.
 */
export const PLAYER_ATTACKS_PER_ROUND = 260;

/** Every country that attacked or was hit this hour. */
export type WarTallies = Readonly<Record<string, WarTally>>;

/** Below zero for whoever is hit more than they strike. Only points above it win. */
export function warScore({ attacks, hits }: WarTally): number {
  return attacks * ATTACK_POINTS - hits * HIT_POINTS;
}

/**
 * Most points first. On a tie whoever got there first, which is how the hour is
 * won; without a time, a country attacked longer ago than the ones that have one.
 */
export function compareInRace(a: WarTally, b: WarTally): number {
  const [aAt, bAt] = [Date.parse(a.lastAt ?? "") || 0, Date.parse(b.lastAt ?? "") || 0];
  return warScore(b) - warScore(a) || aAt - bAt;
}

/** The countries sharing first place, if more than one does. */
export function getTiedLeaders(war: WarTallies): string[] {
  const top = Math.max(0, ...Object.values(war).map(warScore));
  const leaders = Object.keys(war).filter((code) => warScore(war[code]) === top);
  return top > 0 && leaders.length > 1 ? leaders : [];
}

/** Adds one attack to the totals, without touching the original. */
export function withAttack(
  war: Readonly<Record<string, WarTally>>,
  { countryCode, targetCode, at }: Pick<Attack, "countryCode" | "targetCode" | "at">,
): Record<string, WarTally> {
  const own = war[countryCode] ?? { attacks: 0, hits: 0 };
  const target = war[targetCode] ?? { attacks: 0, hits: 0 };
  return {
    ...war,
    [countryCode]: { ...own, attacks: own.attacks + 1, lastAt: at },
    [targetCode]: { ...target, hits: target.hits + 1 },
  };
}
