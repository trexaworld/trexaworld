import { Check, Star } from "lucide-react";

import { cn } from "@/lib/utils";

/** The mark on a message about a mission: a tick, and a star for the last one. */
export function MissionBadge({ isAll }: { isAll: boolean }) {
  const Icon = isAll ? Star : Check;
  return (
    <span
      className={cn(
        "badge-pop flex h-12 w-12 items-center justify-center rounded-[14px]",
        isAll ? "bg-gold text-black" : "bg-ink text-page",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn("h-7 w-7", isAll ? "fill-current" : "badge-draw")}
        strokeWidth={isAll ? 1.5 : 3.6}
      />
    </span>
  );
}

/** What was done, and how far along the day is. */
export function MissionSteps({ label, done, of }: { label: string; done: number; of: number }) {
  return (
    <span className="block">
      {label}
      <span aria-label={`${done}/${of}`} role="img" className="mt-2.5 flex gap-1.5">
        {Array.from({ length: of }, (_, index) => (
          <span key={index} className="h-1.5 flex-1 overflow-hidden rounded-full bg-fill-strong">
            {index < done ? (
              <span
                className={cn(
                  "block h-full rounded-full",
                  done === of ? "bg-gold" : "bg-ink",
                  index === done - 1 && "step-fill",
                )}
              />
            ) : null}
          </span>
        ))}
      </span>
    </span>
  );
}
