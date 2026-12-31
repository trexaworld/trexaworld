/**
 * Three small things to do every day, and a star for whoever does them all.
 * Like the career, kept on the phone and worth nothing but the star.
 */
const KEY = "ms_missions_v1";

export const MISSIONS = [
  { id: "attacks", label: "Attack {n} times", goal: 5 },
  { id: "targets", label: "Hit {n} different countries", goal: 3 },
  { id: "leader", label: "Hit the country with the crown", goal: 1 },
] as const;
export type MissionId = (typeof MISSIONS)[number]["id"];

interface Saved {
  day: string;
  attacks: number;
  targets: string[];
  leader: number;
  /** Days on which all three were done. */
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
    return { day: today(), attacks: 0, targets: [], leader: 0, stars };
  }
  return {
    day: saved.day,
    attacks: Number(saved.attacks) || 0,
    targets: Array.isArray(saved.targets) ? saved.targets.map(String) : [],
    leader: Number(saved.leader) || 0,
    stars,
  };
}

const progressOf = ({ attacks, targets, leader }: Saved): Record<MissionId, number> => ({
  attacks,
  targets: targets.length,
  leader,
});
const doneIn = (saved: Saved) => {
  const progress = progressOf(saved);
  return MISSIONS.filter(({ id, goal }) => progress[id] >= goal);
};

export function readMissions() {
  const saved = read();
  return { progress: progressOf(saved), done: doneIn(saved).length, stars: saved.stars };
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
    return { finished: [], done: 0 };
  }
  return { finished, done: after.length };
}
