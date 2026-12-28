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

/** Complaint heat, from mildly annoyed to furious, relative to the leader. */
export function scoreToHeatColor(
  score: number,
  maxScore: number,
  isDark: boolean,
): string | null {
  if (!(score > 0) || maxScore <= 0) return null;
  const ratio = Math.min(1, score / maxScore);
  if (ratio >= 0.8) return isDark ? "#FF4A1C" : "#E33A12";
  if (ratio >= 0.5) return isDark ? "#DB4A25" : "#F4683F";
  if (ratio >= 0.22) return isDark ? "#B0503A" : "#FB956F";
  return isDark ? "#875044" : "#FFC2AA";
}

export function formatRelativeTime(iso: string): string {
  const delta = Date.now() - Date.parse(iso);
  if (!Number.isFinite(delta)) return "";
  if (delta < 45_000) return "now";
  if (delta < 3_600_000) return `${Math.max(1, Math.floor(delta / 60_000))}m`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)}h`;
  return `${Math.floor(delta / 86_400_000)}d`;
}

/** Lowercase without accents, so "turkiye" finds "Türkiye". */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ı/g, "i");
}
