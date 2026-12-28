"use client";

import { memo, useMemo, useState } from "react";

import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import type { CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { X_HANDLE } from "@/lib/brand";
import { COMPLAINT_REASONS } from "@/lib/complaints";
import { getSeasonWindow } from "@/lib/season";
import { postOnX } from "@/lib/share";
import { cn, formatCompactNumber } from "@/lib/utils";

const LeaderboardRow = memo(function LeaderboardRow({
  country,
  votes,
  rank,
  share,
  onSelectCountry,
}: {
  country: CountryDefinition;
  votes: number;
  rank: number;
  share: number;
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  return (
    <li className="cv-row">
      <button
        type="button"
        onClick={() => onSelectCountry(country)}
        className="row"
      >
        <span
          className={cn(
            "w-5 shrink-0 text-center text-[17px] font-semibold tabular-nums",
            rank > 0 && rank <= 3 ? "text-accent-text" : "text-sub",
          )}
        >
          {rank || "–"}
        </span>
        <span className="text-2xl leading-none">{country.flag}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] leading-snug text-ink">
            {country.name}
          </span>
          <span className="mt-1 mb-0.5 block h-1 overflow-hidden rounded-full bg-fill">
            <span
              className="block h-full w-full origin-left rounded-full bg-accent transition-transform duration-500 ease-glide"
              style={{ transform: `scaleX(${share})` }}
            />
          </span>
        </span>
        <span className="w-12 shrink-0 text-right text-[17px] text-sub tabular-nums">
          {formatCompactNumber(votes)}
        </span>
      </button>
    </li>
  );
});

function LeaderboardDrawerComponent({
  open,
  instant,
  onClose,
  entries,
  reasonTotals,
  onSelectCountry,
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  entries: readonly RankedCountryItem[];
  reasonTotals: Readonly<Record<string, number>>;
  onSelectCountry: (country: CountryDefinition) => void;
}) {
  const [showCalm, setShowCalm] = useState(false);
  const season = useMemo(() => getSeasonWindow(), []);

  const angry = useMemo(
    () => entries.filter((entry) => entry.votes > 0),
    [entries],
  );
  const topReason = useMemo(
    () =>
      COMPLAINT_REASONS.filter((reason) => (reasonTotals[reason.id] ?? 0) > 0).sort(
        (a, b) => (reasonTotals[b.id] ?? 0) - (reasonTotals[a.id] ?? 0),
      )[0],
    [reasonTotals],
  );
  const topScore = angry[0]?.votes ?? 0;

  const shareRanking = () => {
    const top = angry
      .slice(0, 3)
      .map(({ country, rank }) => `${rank}. ${country.flag} ${country.name}`)
      .join("\n");
    postOnX(
      `Angriest countries at Anthropic this week:\n\n${top}\n\nWhere is yours? @${X_HANDLE}`,
    );
  };

  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label="Angriest countries this week"
      header={
        <div className="flex items-center justify-between gap-3">
          <SheetTitle
            title="Angriest"
            subtitle={`${season.rangeLabel}, resets Monday`}
          />
          {angry.length > 0 ? (
            <button
              type="button"
              onClick={shareRanking}
              aria-label="Post the ranking on X"
              className="press flex h-10 shrink-0 items-center gap-2 rounded-full bg-fill px-4 text-[15px] font-semibold text-ink hover:bg-fill-strong"
            >
              <XLogo className="h-4 w-4" />
              Post
            </button>
          ) : null}
        </div>
      }
    >
      <SheetBody isTab>
        {topReason ? (
          <div className="mb-4 flex items-center gap-3.5 rounded-[24px] bg-cell px-4 py-3.5">
            <span className="text-[30px] leading-none">{topReason.emoji}</span>
            <p className="min-w-0 text-[13px] text-sub">
              Complaint of the week
              <span className="block truncate text-[17px] font-semibold text-ink">
                {topReason.label}
              </span>
            </p>
          </div>
        ) : null}

        {angry.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
              World peace, apparently
            </p>
            <p className="mt-1 text-[15px] text-sub">
              The first complaint takes first place.
            </p>
          </div>
        ) : null}

        <ol className="group-list">
          {(showCalm ? entries : angry).map((entry) => (
            <LeaderboardRow
              key={entry.country.code}
              country={entry.country}
              votes={entry.votes}
              rank={entry.rank}
              share={topScore > 0 ? entry.votes / topScore : 0}
              onSelectCountry={onSelectCountry}
            />
          ))}
        </ol>

        {angry.length < entries.length ? (
          <button
            type="button"
            onClick={() => setShowCalm((prev) => !prev)}
            className="press mt-3 min-h-[52px] w-full rounded-full text-[17px] text-accent-text hover:bg-fill"
          >
            {showCalm ? "Hide calm countries" : "Show calm countries"}
          </button>
        ) : null}
      </SheetBody>
    </Sheet>
  );
}

export const LeaderboardDrawer = memo(LeaderboardDrawerComponent);
export default LeaderboardDrawer;
