/** ISO weeks start Monday 00:00 UTC. The 2026 champion locks at the end of December 30. */
export const CHAMPION_DECIDED_AT_MS = Date.UTC(2026, 11, 30, 23, 59, 59, 999);

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export interface SeasonWindow {
  weekId: string;
  weekStartsAtMs: number;
  weekResetsAtMs: number;
  weekStartsAt: string;
  weekResetsAt: string;
  rangeLabel: string;
  daysUntilChampion: number;
  championDecided: boolean;
}

export function startOfIsoWeekUtc(nowMs: number): number {
  const date = new Date(nowMs);
  const midnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  const day = new Date(midnight).getUTCDay() || 7;
  return midnight - (day - 1) * 86_400_000;
}

function formatUtcDay(ms: number): string {
  const date = new Date(ms);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

export function getSeasonWindow(nowMs = Date.now()): SeasonWindow {
  const weekStartsAtMs = startOfIsoWeekUtc(nowMs);
  const weekResetsAtMs = weekStartsAtMs + 7 * 86_400_000;
  const remainingMs = CHAMPION_DECIDED_AT_MS - nowMs;

  return {
    weekId: new Date(weekStartsAtMs).toISOString().slice(0, 10),
    weekStartsAtMs,
    weekResetsAtMs,
    weekStartsAt: new Date(weekStartsAtMs).toISOString(),
    weekResetsAt: new Date(weekResetsAtMs).toISOString(),
    rangeLabel: `${formatUtcDay(weekStartsAtMs)} – ${formatUtcDay(weekResetsAtMs - 1)}`,
    daysUntilChampion: remainingMs <= 0 ? 0 : Math.ceil(remainingMs / 86_400_000),
    championDecided: remainingMs <= 0,
  };
}
