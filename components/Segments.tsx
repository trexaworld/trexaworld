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
  const index = options.findIndex(({ id }) => id === value);
  return (
    <div role="tablist" dir="ltr" aria-label={label} className="relative mb-4 flex rounded-[16px] bg-cell p-1">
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
          className={cn("board relative min-h-[40px] flex-1 basis-0 cursor-pointer text-[21px] leading-none", option.id === value ? "text-page" : "text-sub")}
        >
          {t(option.label)}
        </button>
      ))}
    </div>
  );
}
