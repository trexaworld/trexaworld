"use client";

import { useT } from "@/components/LanguageProvider";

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
    <div role="tablist" aria-label={label} className="relative mb-4 flex rounded-full bg-fill p-1">
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-full bg-panel shadow-float transition-transform duration-[240ms] ease-glide dark:bg-fill-strong"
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
          className="relative min-h-[40px] flex-1 basis-0 cursor-pointer rounded-full text-[15px] font-semibold text-ink"
        >
          {t(option.label)}
        </button>
      ))}
    </div>
  );
}
