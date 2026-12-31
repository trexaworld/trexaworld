"use client";

import { useT } from "@/components/LanguageProvider";
import { cn } from "@/lib/utils";

/** One choice out of a few, as on iOS. */
export function Segments<Id extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: Id; label: string }[];
  value: Id;
  onChange: (id: Id) => void;
}) {
  const t = useT();
  // The longest word sets the size for all: a third of a small phone is not much room.
  const longest = Math.max(
    ...options.flatMap((option) => t(option.label).split(" ").map((word) => word.length)),
  );
  const index = options.findIndex(({ id }) => id === value);
  return (
    <div role="tablist" dir="ltr" aria-label={label} className="@container relative mb-4 flex rounded-[16px] bg-cell p-1">
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-[12px] bg-ink transition-transform duration-[240ms] ease-glide"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translate3d(${index * 100}%, 0, 0)`,
        }}
      />
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={option.id === value}
          onClick={() => onChange(option.id)}
          style={{ fontSize: `min(21px, calc((100cqw - 2rem) / ${options.length * longest * 0.5}))` }}
          className={cn("board relative min-h-[40px] flex-1 basis-0 cursor-pointer leading-none", option.id === value ? "text-page" : "text-sub")}
        >
          {t(option.label)}
        </button>
      ))}
    </div>
  );
}
