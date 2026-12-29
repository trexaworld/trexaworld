"use client";

import { useMemo } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import type { CountryDefinition } from "@/data/countries";
import { rankComplaints } from "@/lib/complaints";
import { cn, formatCompactNumber } from "@/lib/utils";

/** Complaints earn no points, but they do earn a place here. */
export function ComplaintRanking({
  reasonsByCountry,
  onSelectCountry,
}: {
  reasonsByCountry: Readonly<Record<string, Record<string, number>>>;
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const t = useT();
  const ranked = useMemo(() => rankComplaints(reasonsByCountry), [reasonsByCountry]);
  const most = ranked[0]?.count ?? 1;
  return (
    <>
      {ranked.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
            {t("Nobody has complained yet")}
          </p>
          <p className="mt-1 text-[15px] text-sub">{t("Suspicious. Go first.")}</p>
        </div>
      ) : (
        <ol className="group-list">
          {ranked.map(({ country, count, rank, topReason }) => (
            <li key={country.code} className="cv-row">
              <button
                type="button"
                onClick={() => onSelectCountry(country)}
                className="row"
              >
                <span
                  className={cn(
                    "w-5 shrink-0 text-center text-[17px] font-semibold tabular-nums",
                    rank <= 3 ? "text-accent-text" : "text-sub",
                  )}
                >
                  {rank}
                </span>
                <span className="text-2xl leading-none"><Flag country={country} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] leading-snug text-ink">
                    {country.name}
                  </span>
                  {topReason ? (
                    <span className="block truncate text-[13px] leading-snug text-sub">
                      {t("Mostly: {reason}", { reason: t(topReason.label) })}
                    </span>
                  ) : null}
                  <span className="mt-1 mb-0.5 block h-1 overflow-hidden rounded-full bg-fill">
                    <span
                      className="block h-full w-full origin-left rounded-full bg-accent"
                      style={{ transform: `scaleX(${count / most})` }}
                    />
                  </span>
                </span>
                <span className="shrink-0 text-[20px] font-bold text-ink tabular-nums">
                  {formatCompactNumber(count)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
