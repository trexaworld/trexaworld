import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import { realNow } from "@/lib/clock";
import type { Translate } from "@/lib/languages/translate";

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
  const sign = num < 0 ? "−" : "";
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

/** Formats a wait as MM:SS. */
export function formatCooldown(remainingMs: number): string {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1_000));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

/** Below this many complaints even the leader is not at full heat yet. */
const FULL_HEAT_AT_LEAST = 12;
const HEAT_LIGHT = [[255, 211, 194], [244, 104, 63], [190, 38, 8]] as const;
const HEAT_DARK = [[142, 84, 78], [214, 78, 44], [255, 86, 36]] as const;

const DAMAGE_LIGHT = [[206, 213, 222], [92, 101, 114]] as const;
const DAMAGE_DARK = [[52, 61, 76], [14, 19, 27]] as const;
const FULL_DAMAGE_AT_LEAST = 10;

/** A country without points chars a little more with every hit it takes. */
export function hitsToDamageColor(
  hits: number,
  maxHits: number,
  isDark: boolean,
): string | null {
  if (!(hits > 0)) return null;
  const [light, charred] = isDark ? DAMAGE_DARK : DAMAGE_LIGHT;
  return mixToHex(
    light,
    charred,
    Math.min(1, (hits - 1) / Math.max(maxHits, FULL_DAMAGE_AT_LEAST)) ** 0.6,
  );
}

function mixToHex(
  from: readonly number[],
  to: readonly number[],
  mix: number,
): string {
  const hex = from.map((channel, index) =>
    Math.round(channel + ((to[index] ?? 0) - channel) * mix)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${hex.join("")}`;
}

/** Every point deepens the colour, and the leader is always the deepest. */
export function scoreToHeatColor(
  score: number,
  maxScore: number,
  isDark: boolean,
): string | null {
  if (!(score > 0)) return null;
  const [cool, warm, hot] = isDark ? HEAT_DARK : HEAT_LIGHT;
  const heat =
    2 * Math.min(1, score / Math.max(maxScore, FULL_HEAT_AT_LEAST)) ** 0.6;
  const [from, to] = heat < 1 ? [cool, warm] : [warm, hot];
  return mixToHex(from, to, heat < 1 ? heat : heat - 1);
}

export function formatRelativeTime(t: Translate, iso: string): string {
  const delta = realNow() - Date.parse(iso);
  if (!Number.isFinite(delta)) return "";
  if (delta < 45_000) return t("now");
  if (delta < 3_600_000) {
    return t("{minutes}m", { minutes: Math.max(1, Math.floor(delta / 60_000)) });
  }
  if (delta < 86_400_000) return t("{hours}h", { hours: Math.floor(delta / 3_600_000) });
  return t("{days}d", { days: Math.floor(delta / 86_400_000) });
}

/** Lowercase without accents, so "turkiye" finds "Türkiye". */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ı/g, "i");
}
