"use client";

import { memo } from "react";
import { ChevronRight } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { PastWinners } from "@/components/PastWinners";
import { CooldownText } from "@/components/CooldownText";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { LAST_CALL_MS, type RoundWinner } from "@/lib/rounds";
import { cn, formatCompactNumber } from "@/lib/utils";

/** More than fits on any screen, less than would slow it down. */
const SCORES_SHOWN = 20;
const ROWS_SHOWN = 5;
/** A lower window gives up one row at a time, so two lines of attacks always fit below. */
const ROW_LEAVES =
  "[@media(max-height:629px)]:nth-[n+3]:hidden low:nth-[n+4]:hidden [@media(max-height:723px)]:nth-[n+4]:hidden [@media(max-height:759px)]:nth-[n+5]:hidden [@media(max-height:795px)]:nth-[n+6]:hidden";
/** The same number of rows, with the last one kept for the visitor's own side. */
const ROW_LEAVES_FOR_OWN =
  "[@media(max-height:629px)]:nth-[n+3]:hidden [@media(min-height:630px)_and_(max-height:723px)]:nth-[n+3]:hidden [@media(max-height:759px)]:nth-[n+4]:hidden [@media(max-height:795px)]:nth-[n+5]:hidden";

/** The race as it stands, and who won the last ones. */
function TopCountriesComponent({
  entries,
  homeCode,
  winners,
  endsAt,
  isLoading,
  onOpen,
  onOpenWinners,
}: {
  /** Best first: every country that attacked or was hit. */
  entries: readonly RankedCountryItem[];
  /** The visitor's own side, which never drops out of sight. */
  homeCode: string | null;
  /** Newest first. */
  winners: readonly RoundWinner[];
  endsAt: string | null;
  isLoading: boolean;
  onOpen: () => void;
  onOpenWinners: () => void;
}) {
  const t = useT();
  const topScore = Math.max(1, entries[0]?.votes ?? 1);

  // Below the first four, their own side takes the last row.
  const isHomeBelow = entries.slice(ROWS_SHOWN - 1).some(({ country }) => country.code === homeCode);
  const rows = isHomeBelow
    ? [
        ...entries.slice(0, ROWS_SHOWN - 1),
        ...entries.filter(({ country }) => country.code === homeCode),
      ]
    : entries.slice(0, ROWS_SHOWN);

  const timer = endsAt ? (
    <CooldownText endsAt={endsAt} urgentMs={LAST_CALL_MS} />
  ) : (
    <span aria-hidden="true" className="text-sub">--:--</span>
  );

  return (
    <>
      {/* A phone: the clock, and every country in the war, to swipe through. */}
      <div className="pointer-events-auto flex h-[62px] w-full shrink-0 items-end gap-3 short:ms-14 short:h-12 short:w-auto short:items-center lg:hidden flat:flex flat:h-12 flat:items-center">
        <button
          type="button"
          onClick={onOpen}
          className="press board shrink-0 text-start text-[44px] leading-none text-ink max-[350px]:text-[36px] flat:text-[38px]"
        >
          <span className="mb-1 block font-sans text-[12px] leading-none font-semibold tracking-normal text-sub normal-case short:sr-only flat:sr-only">
            {t("Winner in")}
          </span>
          {timer}
        </button>
        {entries.length === 0 ? (
          <span className="min-w-0 flex-1 text-[14px] leading-tight font-semibold text-balance text-sub">
            {isLoading
              ? t("Loading the war")
              : `${t("A new war just started.")} ${t("Strike first.")}`}
          </span>
        ) : (
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-end text-[12px] leading-none font-semibold text-sub short:sr-only flat:sr-only">
              {t("Points this hour")}
            </span>
            <span className="war-scores -me-4 flex overflow-x-auto pe-4 flat:me-0 flat:pe-0">
              <button
                type="button"
                onClick={onOpen}
                aria-label={t("Open the ranking")}
                className="ms-auto flex shrink-0 gap-1.5 flat:ms-0"
              >
                {entries.slice(0, SCORES_SHOWN).map(({ country, votes, rank }) => (
                  <span
                    key={country.code}
                    className={cn(
                      "flex h-11 items-center gap-1.5 rounded-[12px] px-2",
                      rank === 1 ? "bg-gold text-black" : "bg-cell text-ink",
                      country.code === homeCode && "own-score",
                    )}
                  >
                    <span className="text-[22px] leading-none"><Flag country={country} /></span>
                    <span className={cn("board text-[25px] leading-none", votes === 0 && "text-sub", votes < 0 && "text-accent-text")}>
                      {formatCompactNumber(votes)}
                    </span>
                  </span>
                ))}
              </button>
            </span>
          </span>
        )}
      </div>
      <div className="pointer-events-auto hidden shrink-0 lg:block flat:hidden">
        <button
          type="button"
          onClick={onOpen}
          aria-label={t("Open the ranking")}
          className="press block w-full rounded-[18px] text-start"
        >
          <span className="flex h-14 items-center justify-between px-3">
            <span className="board flex items-center text-[30px] leading-none text-ink">
              {t("Leaderboard")}
              <ChevronRight className="h-6 w-6 text-sub" strokeWidth={2.6} />
            </span>
            <span className="board text-[30px] leading-none text-ink">
              <span className="sr-only">{t("Winner in")} </span>
              {timer}
            </span>
          </span>
          {entries.length === 0 ? (
            <span className="block truncate px-3 pb-3 text-[15px] text-sub">
              {isLoading
                ? t("Loading the war")
                : `${t("A new war just started.")} ${t("Strike first.")}`}
            </span>
          ) : null}
          {rows.map(({ country, votes, rank }) => (
            <span
              key={country.code}
              className={cn(
                "relative flex h-9 items-center gap-2.5 overflow-hidden rounded-[10px] px-3 text-[15px] leading-none text-ink",
                !isHomeBelow
                  ? ROW_LEAVES
                  : country.code === homeCode
                    ? "[@media(max-height:629px)]:hidden"
                    : ROW_LEAVES_FOR_OWN,
                country.code === homeCode && "ring-2 ring-ink/50 ring-inset",
              )}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0.5 left-0 w-full origin-left rtl:origin-right rounded-[10px] bg-ink/8 transition-transform duration-500 ease-glide"
                style={{ transform: `translate3d(${(Math.max(0, votes) / topScore - 1) * 100}%, 0, 0)` }}
              />
              <span className={cn("board relative w-3 text-[20px]", rank === 1 ? "text-gold-text" : "text-sub")}>
                {rank || "–"}
              </span>
              <span className="relative text-[20px]"><Flag country={country} /></span>
              <span className="relative min-w-0 flex-1 truncate py-1 font-semibold">{country.name}</span>
              <span className={cn("board relative text-[22px]", votes < 0 && "text-accent-text")}>{formatCompactNumber(votes)}</span>
            </span>
          ))}
        </button>
        <PastWinners winners={winners} onOpen={onOpenWinners} className="w-full px-3 [@media(max-height:845px)]:hidden" />
      </div>
    </>
  );
}

export const TopCountries = memo(TopCountriesComponent);
