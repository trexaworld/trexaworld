const DAY_MS = 86_400_000;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

export interface SeasonWindow {
  weekId: string;
  weekStartsAtMs: number;
  weekResetsAtMs: number;
  weekStartsAt: string;
  weekResetsAt: string;
  rangeLabel: string;
  daysUntilReset: number;
}

/** ISO weeks start Monday 00:00 UTC. */
export function startOfIsoWeekUtc(nowMs: number): number {
  const date = new Date(nowMs);
  const midnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  const day = new Date(midnight).getUTCDay() || 7;
  return midnight - (day - 1) * DAY_MS;
}

function formatUtcDay(ms: number): string {
  const date = new Date(ms);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

export function getSeasonWindow(nowMs = Date.now()): SeasonWindow {
  const weekStartsAtMs = startOfIsoWeekUtc(nowMs);
  const weekResetsAtMs = weekStartsAtMs + 7 * DAY_MS;

  return {
    weekId: new Date(weekStartsAtMs).toISOString().slice(0, 10),
    weekStartsAtMs,
    weekResetsAtMs,
    weekStartsAt: new Date(weekStartsAtMs).toISOString(),
    weekResetsAt: new Date(weekResetsAtMs).toISOString(),
    rangeLabel: `${formatUtcDay(weekStartsAtMs)} – ${formatUtcDay(weekResetsAtMs - 1)}`,
    daysUntilReset: Math.max(1, Math.ceil((weekResetsAtMs - nowMs) / DAY_MS)),
  };
}
