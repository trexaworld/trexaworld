"use client";

import { memo } from "react";

import { CooldownText } from "@/components/CooldownText";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { LAST_CALL_MS } from "@/lib/rounds";
import { formatCompactNumber } from "@/lib/utils";

function Points({ votes }: { votes: number }) {
  return (
    <span className="text-center text-[17px] leading-none">
      {formatCompactNumber(votes)}
      <span className="mt-1 block text-[11px] leading-none font-medium text-sub">
        {votes === 1 ? "point" : "points"}
      </span>
    </span>
  );
}

/** The two strongest countries, pulling one bar between them. */
function CountryRaceComponent({
  leader,
  rival,
  endsAt,
  onOpen,
}: {
  leader: RankedCountryItem;
  rival: RankedCountryItem;
  endsAt: string | null;
  onOpen: () => void;
}) {
  const share = leader.votes / (leader.votes + rival.votes);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${leader.country.name} ${leader.votes}, ${rival.country.name} ${rival.votes}. Open the ranking`}
      className="press surface rise-in pointer-events-auto flex h-[52px] w-full max-w-[24rem] items-center gap-2.5 rounded-full px-4 text-[15px] font-semibold text-ink tabular-nums"
    >
      <span className="text-[22px] leading-none">{leader.country.flag}</span>
      <Points votes={leader.votes} />
      <span className="flex-1 text-center">
        <span className="block text-[13px] leading-none font-medium text-sub">
          Winner in <CooldownText endsAt={endsAt} urgentMs={LAST_CALL_MS} />
        </span>
        <span className="relative mt-1.5 block h-1.5 overflow-hidden rounded-full bg-fill-strong">
          <span
            className="absolute inset-0 origin-left rounded-full bg-accent transition-transform duration-500 ease-glide"
            style={{ transform: `scaleX(${share})` }}
          />
        </span>
      </span>
      <Points votes={rival.votes} />
      <span className="text-[22px] leading-none">{rival.country.flag}</span>
    </button>
  );
}

export const CountryRace = memo(CountryRaceComponent);
