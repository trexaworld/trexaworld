import { RANKS } from "@/lib/career";
import { cn } from "@/lib/utils";

/** Bronze, silver and gold, two ranks each; the first one is plain. */
const METALS = [
  ["#9aa0a9", "#6d737d"],
  ["#e0a070", "#a05f33"],
  ["#e0a070", "#a05f33"],
  ["#eef1f5", "#9aa3b0"],
  ["#eef1f5", "#9aa3b0"],
  ["#ffdf7a", "#d9930f"],
  ["#ffdf7a", "#d9930f"],
] as const;

const STAR =
  "M0-5 1.47-2.02 4.76-1.55 2.38.77 2.94 4.05 0 2.5-2.94 4.05-2.38.77-4.76-1.55-1.47-2.02Z";

/** A shield with one stripe or star more for every rank. */
export function RankMedal({
  level,
  isLocked = false,
  className,
}: {
  /** Where it stands in RANKS. */
  level: number;
  isLocked?: boolean;
  className?: string;
}) {
  const [light, dark] = METALS[Math.min(level, METALS.length - 1)] ?? METALS[0];
  const id = `medal-${level}`;
  const isStarred = level >= 4;
  const marks = isStarred ? level - 3 : level;
  return (
    <svg
      viewBox="0 0 40 44"
      aria-hidden="true"
      className={cn("shrink-0", isLocked && "opacity-25 grayscale", className)}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <path d="M20 1 38 7v15c0 11-8 17.5-18 21C10 39.500 2 33 2 22V7Z" fill={`url(#${id})`} />
      <path d="M20 5 34.500 9.800V22c0 8.700-6.200 14-14.500 17C11.700 36 5.500 30.700 5.500 22V9.800Z" fill="#17181b" fillOpacity=".78" />
      {Array.from({ length: marks }, (_, i) =>
        isStarred ? (
          <path
            key={i}
            d={STAR}
            fill={light}
            transform={`translate(${20 + (i - (marks - 1) / 2) * 8.4} ${marks === 3 && i === 1 ? 17 : 21}) scale(${marks === 1 ? 1.7 : marks === 2 ? 0.95 : 0.85})`}
          />
        ) : (
          <path
            key={i}
            d="m11.500 0 8.500 5 8.500-5"
            fill="none"
            stroke={light}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform={`translate(0 ${19 + (i - (marks - 1) / 2) * 6.500})`}
          />
        ),
      )}
      {level === 0 ? <circle cx="20" cy="21" r="3.500" fill={light} /> : null}
    </svg>
  );
}

export const levelOf = (title: string) =>
  Math.max(0, RANKS.findIndex((rank) => rank.title === title));
