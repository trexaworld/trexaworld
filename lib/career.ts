/**
 * What this phone's owner has done so far: attacks the server accepted, and days
 * in a row. Kept on the phone and shown to nobody else, so it costs the server
 * nothing and there is no point in cheating.
 */
const CAREER_KEY = "ms_career_v1";

export const RANKS = [
  { title: "Recruit", from: 0 },
  { title: "Private", from: 5 },
  { title: "Corporal", from: 20 },
  { title: "Sergeant", from: 60 },
  { title: "Captain", from: 150 },
  { title: "Colonel", from: 400 },
  { title: "General", from: 1_000 },
] as const;

export interface Career {
  attacks: number;
  /** Days in a row with an attack; 0 once a day was missed. */
  days: number;
}

/** The visitor's own calendar day, as a number that grows by one. */
function dayNumber(date = new Date()): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

function readSaved(): { attacks: number; days: number; lastDay: number } {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CAREER_KEY) ?? "{}");
    return {
      attacks: Number(saved.attacks) || 0,
      days: Number(saved.days) || 0,
      lastDay: Number(saved.lastDay) || 0,
    };
  } catch {
    return { attacks: 0, days: 0, lastDay: 0 };
  }
}

export function readCareer(): Career {
  const { attacks, days, lastDay } = readSaved();
  return { attacks, days: dayNumber() - lastDay <= 1 ? days : 0 };
}

export const rankOf = (attacks: number) =>
  RANKS.findLast(({ from }) => attacks >= from) ?? RANKS[0];
export const nextRankOf = (attacks: number) =>
  RANKS.find(({ from }) => from > attacks) ?? null;

/** Counts one attack. Returns the new rank when this one earned it. */
export function recordAttack(): (typeof RANKS)[number] | null {
  const { attacks, days, lastDay } = readSaved();
  const today = dayNumber();
  const next = {
    attacks: attacks + 1,
    days: lastDay === today ? days : lastDay === today - 1 ? days + 1 : 1,
    lastDay: today,
  };
  try {
    window.localStorage.setItem(CAREER_KEY, JSON.stringify(next));
  } catch {
    return null; // Private mode: nothing to count with.
  }
  return RANKS.find(({ from }) => from === next.attacks) ?? null;
}
