import { cn, formatCompactNumber } from "@/lib/utils";

/** The true number, however small. */
export const onlineLabel = (count: number) =>
  `${formatCompactNumber(count)} online`;

/** How many people are here now, with a light that breathes. */
export function OnlineCount({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-semibold whitespace-nowrap text-up tabular-nums",
        className,
      )}
    >
      <span aria-hidden="true" className="live-dot h-2 w-2 rounded-full bg-live" />
      {onlineLabel(count)}
    </span>
  );
}
