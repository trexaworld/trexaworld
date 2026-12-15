import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind CSS utility classes deterministically with tailwind-merge.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats large numbers compactly (e.g. 1250000 -> "1.25M", 12400 -> "12.4K").
 */
export function formatCompactNumber(num: number): string {
  if (!Number.isFinite(num)) return "0";
  const sign = num < 0 ? "-" : "";
  const abs = Math.abs(num);

  const trimDecimal = (value: number, suffix: string) => {
    const fixed = value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2);
    return `${sign}${fixed.replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1")}${suffix}`;
  };

  if (abs >= 1_000_000_000) return trimDecimal(abs / 1_000_000_000, "B");
  if (abs >= 1_000_000) return trimDecimal(abs / 1_000_000, "M");
  if (abs >= 1_000) return trimDecimal(abs / 1_000, "K");

  return `${sign}${Math.round(abs).toLocaleString("en-US")}`;
}

/**
 * Formats a millisecond cooldown duration into HH:MM:SS.
 */
export function formatCooldownHMS(remainingMs: number): string {
  const clamped = Math.max(0, Math.floor(remainingMs / 1_000));
  const hours = Math.floor(clamped / 3_600);
  const minutes = Math.floor((clamped % 3_600) / 60);
  const seconds = clamped % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Maps a country's vote score relative to the current world leader to a crisp
 * Apple-inspired color scale (Sky -> Apple Blue -> Emerald -> Gold).
 */
export function scoreToHeatColor(
  score: number,
  maxScore: number,
  isDark: boolean,
): string | null {
  if (!Number.isFinite(score) || score <= 0 || maxScore <= 0) {
    return null;
  }
  const ratio = Math.min(1, score / maxScore);
  if (ratio >= 0.8) {
    return isDark ? "#FF9F0A" : "#FF9500"; // Leading Gold
  }
  if (ratio >= 0.5) {
    return isDark ? "#30D158" : "#34C759"; // High Emerald
  }
  if (ratio >= 0.22) {
    return isDark ? "#0A84FF" : "#007AFF"; // Strong Apple Blue
  }
  return isDark ? "#64D2FF" : "#32ADE6"; // Active Sky Cyan
}

export function formatVoterIdentity(params: {
  nick?: string | null;
  voterTag?: string | null;
  dnsLabel?: string | null;
}): { nick: string | null; ip: string; combined: string } {
  const rawNick =
    params.nick?.trim() ||
    (params.voterTag &&
    !/^(Voter #|DNS-)/.test(params.voterTag.trim()) &&
    params.voterTag.trim() !== (params.dnsLabel ?? "").trim()
      ? params.voterTag.trim()
      : "");
  const ip = params.dnsLabel?.trim() || "0.0.x.x";
  const nick = rawNick ? rawNick.slice(0, 20) : null;

  return {
    nick,
    ip,
    combined: nick ? `${nick} (${ip})` : ip,
  };
}
