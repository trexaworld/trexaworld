/**
 * Three small things to do, and a star for whoever does them all. Then three
 * harder ones, for as long as they like; every day begins with the easy ones.
 * Like the career, kept on the phone and worth nothing but the star.
 */
const KEY = "ms_missions_v1";

export const MISSIONS = [
  { id: "attacks", label: "Attack {n} times" },
  { id: "targets", label: "Hit {n} different countries" },
  { id: "leader", label: "Hit the country with the crown" },
] as const;
export type MissionId = (typeof MISSIONS)[number]["id"];

/** What a set asks for; the first one of a day is 0. */
const goalsOf = (level: number): Record<MissionId, number> => ({
  attacks: 5 + level * 5,
  targets: Math.min(3 + level, 8),
  leader: 1 + level * 2,
});

interface Saved {
  day: string;
  /** Sets done today. */
  level: number;
  attacks: number;
  targets: string[];
  leader: number;
  /** Sets done, ever. */
  stars: number;
}

/** The visitor's own calendar day. */
const today = () => new Date().toDateString();

function read(): Saved {
  let saved: Partial<Saved> = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
  } catch {
    // Private mode, or something else wrote there: a fresh day.
  }
  const stars = Number(saved.stars) || 0;
  if (saved.day !== today()) {
    return { day: today(), level: 0, attacks: 0, targets: [], leader: 0, stars };
  }
  const current: Saved = {
    day: saved.day,
    level: Number(saved.level) || 0,
    attacks: Number(saved.attacks) || 0,
    targets: Array.isArray(saved.targets) ? saved.targets.map(String) : [],
    leader: Number(saved.leader) || 0,
    stars,
  };
  // A finished set makes room for the next.
  return doneIn(current).length === MISSIONS.length
    ? { ...current, level: current.level + 1, attacks: 0, targets: [], leader: 0 }
    : current;
}

const progressOf = ({ attacks, targets, leader }: Saved): Record<MissionId, number> => ({
  attacks,
  targets: targets.length,
  leader,
});
const doneIn = (saved: Saved) => {
  const progress = progressOf(saved);
  const goals = goalsOf(saved.level);
  return MISSIONS.filter(({ id }) => progress[id] >= goals[id]);
};

export function readMissions() {
  const saved = read();
  return {
    progress: progressOf(saved),
    goals: goalsOf(saved.level),
    done: doneIn(saved).length,
    stars: saved.stars,
  };
}

/** Counts one attack. Says which missions it finished and how many are done. */
export function recordMissions(targetCode: string, isLeader: boolean) {
  const saved = read();
  const before = doneIn(saved);
  saved.attacks += 1;
  if (!saved.targets.includes(targetCode)) saved.targets.push(targetCode);
  if (isLeader) saved.leader += 1;
  const after = doneIn(saved);
  const finished = after.filter((mission) => !before.includes(mission));
  if (finished.length > 0 && after.length === MISSIONS.length) saved.stars += 1;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    return { finished: [], done: 0, goals: goalsOf(saved.level) };
  }
  return { finished, done: after.length, goals: goalsOf(saved.level) };
}
