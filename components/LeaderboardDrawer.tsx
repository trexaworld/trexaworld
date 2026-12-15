"use client";

import {
  memo,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { Crown, Search, Trophy } from "lucide-react";

import {
  CONTINENTS,
  type Continent,
  type CountryDefinition,
} from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { getSeasonWindow } from "@/lib/season";
import { cn, formatCompactNumber } from "@/lib/utils";

export interface LeaderboardDrawerProps {
  open: boolean;
  onClose: () => void;
  entries?: readonly RankedCountryItem[];
  totalGlobalVotes?: number;
  onSelectCountry?: (country: CountryDefinition) => void;
}

const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

function subscribeDesktopMedia(listener: () => void): () => void {
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mql.addEventListener("change", listener);
  return () => mql.removeEventListener("change", listener);
}

function getDesktopMediaSnapshot(): boolean {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getDesktopMediaServerSnapshot(): boolean {
  return true;
}

const ChampionNote = memo(function ChampionNote() {
  const season = useMemo(() => getSeasonWindow(), []);

  return (
    <p className="px-5 pt-3 text-[12px] leading-snug text-[#86868B] dark:text-[#98989F]">
      {season.rangeLabel}
      {" · "}
      {season.championDecided
        ? "2026 champion is locked."
        : `Resets Monday · ${season.daysUntilChampion}d until December 30.`}
    </p>
  );
});

function getPodiumBadge(rank: number) {
  if (rank === 1) {
    return {
      box: "border-amber-400/40 bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-500/25 dark:to-amber-500/10",
      icon: "text-amber-500 dark:text-amber-400",
    };
  }
  if (rank === 2) {
    return {
      box: "border-slate-300/60 bg-gradient-to-br from-slate-100 to-white dark:border-slate-400/30 dark:from-slate-400/20 dark:to-white/5",
      icon: "text-slate-500 dark:text-slate-300",
    };
  }
  if (rank === 3) {
    return {
      box: "border-orange-300/50 bg-gradient-to-br from-orange-100/80 to-amber-50/60 dark:border-orange-400/30 dark:from-orange-500/20 dark:to-amber-500/10",
      icon: "text-amber-700 dark:text-orange-400",
    };
  }
  return null;
}

const LeaderboardRow = memo(function LeaderboardRow({
  entry,
  idx,
  topScore,
  onSelectCountry,
}: {
  entry: RankedCountryItem;
  idx: number;
  topScore: number;
  onSelectCountry?: (country: CountryDefinition) => void;
}) {
  const podium = entry.votes > 0 ? getPodiumBadge(entry.rank) : null;
  const barWidth =
    topScore > 0 && entry.votes > 0
      ? Math.max(6, Math.round((entry.votes / topScore) * 100))
      : 0;

  return (
    <li className="cv-row">
      <button
        type="button"
        onClick={() => onSelectCountry?.(entry.country)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white px-3.5 py-2.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all hover:border-black/[0.15] hover:bg-[#F5F5F7]/60 active:scale-[0.99] dark:border-white/[0.1] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-xs font-bold tabular-nums",
              podium
                ? podium.box
                : "border-black/[0.08] bg-[#F5F5F7] text-[#86868B] dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#98989F]",
            )}
          >
            {podium ? (
              <Crown
                className={cn("h-4 w-4", podium.icon)}
                strokeWidth={2.2}
              />
            ) : (
              <span>{entry.votes > 0 ? entry.rank : idx + 1}</span>
            )}
          </div>

          <span className="text-xl leading-none">{entry.country.flag}</span>

          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {entry.country.name}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#F5F5F7] dark:bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-[#007AFF] dark:bg-[#0A84FF]"
                  style={{ width: `${barWidth}%` }}
                />
              </div>
              <span className="font-mono text-[10px] text-[#86868B] dark:text-[#98989F]">
                {entry.country.code}
              </span>
            </div>
          </div>
        </div>

        <div className="shrink-0 text-right tabular-nums">
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold",
              entry.votes > 0
                ? "border-[#007AFF]/20 bg-[#007AFF]/10 text-[#007AFF] dark:text-[#64D2FF]"
                : "border-black/[0.08] bg-[#F5F5F7] text-[#86868B] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#98989F]",
            )}
          >
            {formatCompactNumber(entry.votes)}{" "}
            {entry.votes === 1 ? "Person" : "People"}
          </span>
        </div>
      </button>
    </li>
  );
});

function LeaderboardDrawerComponent({
  open,
  onClose,
  entries = [],
  totalGlobalVotes = 0,
  onSelectCountry,
}: LeaderboardDrawerProps) {
  const [search, setSearch] = useState("");
  const [browseAll, setBrowseAll] = useState(false);
  const [continentFilter, setContinentFilter] = useState<Continent | "ALL">(
    "ALL",
  );

  const dragControls = useDragControls();
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopMediaSnapshot,
    getDesktopMediaServerSnapshot,
  );

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const topScore = entries[0]?.votes ?? 0;

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase();
    const browsing =
      browseAll || query.length > 0 || continentFilter !== "ALL";

    return entries.filter((item) => {
      if (
        continentFilter !== "ALL" &&
        item.country.continent !== continentFilter
      ) {
        return false;
      }
      if (query) {
        return (
          item.country.name.toLowerCase().includes(query) ||
          item.country.code.toLowerCase().includes(query)
        );
      }
      return browsing || item.votes > 0;
    });
  }, [browseAll, entries, continentFilter, search]);

  const rankedCount = useMemo(
    () => entries.reduce((count, item) => count + (item.votes > 0 ? 1 : 0), 0),
    [entries],
  );

  return (
    <AnimatePresence>
      {open ? (
        <>
          {!isDesktop ? (
            <motion.div
              key="leaderboard-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={onClose}
              className="fixed inset-0 z-30 bg-black/20 lg:hidden dark:bg-black/55"
            />
          ) : null}

          <motion.aside
            key={isDesktop ? "leaderboard-desktop" : "leaderboard-mobile"}
            role="complementary"
            aria-label="Weekly country leaderboard"
            drag={isDesktop ? false : "y"}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.5 }}
            onDragEnd={(_, info) => {
              if (!isDesktop && (info.offset.y > 85 || info.velocity.y > 380)) {
                onClose();
              }
            }}
            initial={
              isDesktop ? { x: "-105%", opacity: 0 } : { y: "105%", opacity: 0 }
            }
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={
              isDesktop ? { x: "-105%", opacity: 0 } : { y: "105%", opacity: 0 }
            }
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
            className={cn(
              "fixed z-40 flex flex-col overflow-hidden border border-black/[0.08] bg-white/[0.97] shadow-[0_20px_60px_rgba(0,0,0,0.14)] dark:border-white/[0.1] dark:bg-[#0D121B]/[0.97] dark:shadow-[0_24px_70px_rgba(0,0,0,0.75)]",
              "inset-x-2.5 bottom-[calc(env(safe-area-inset-bottom)+0.625rem)] mx-auto max-h-[min(64dvh,calc(100dvh-env(safe-area-inset-top)-5.5rem))] max-w-xl rounded-3xl",
              "lg:inset-x-auto lg:top-[calc(env(safe-area-inset-top)+5.5rem)] lg:bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] lg:left-4 lg:mx-0 lg:max-h-none lg:w-[420px]",
            )}
          >
            {/* Swipeable grabber & header */}
            <div
              onPointerDown={(event) => {
                if (!isDesktop) {
                  dragControls.start(event);
                }
              }}
              className="touch-none lg:touch-auto"
            >
              <div className="flex justify-center pt-2.5 pb-1 lg:hidden">
                <span className="h-1 w-10 rounded-full bg-black/15 dark:bg-white/20" />
              </div>

              {/* Header */}
              <div className="border-b border-black/[0.08] px-5 pt-2.5 pb-3.5 lg:pt-5 dark:border-white/[0.1]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-50 to-white shadow-xs dark:from-amber-500/20 dark:to-white/[0.06]">
                    <Trophy className="h-5 w-5 text-amber-500" strokeWidth={2} />
                  </div>
                  <div>
                    <h2 className="text-base font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Weekly Leaderboard
                    </h2>
                    <p className="text-xs font-medium text-[#86868B] tabular-nums dark:text-[#98989F]">
                      Resets every Monday ·{" "}
                      <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {formatCompactNumber(totalGlobalVotes)}
                      </span>{" "}
                      this week
                    </p>
                  </div>
                </div>

                {/* Search Input */}
                <div className="relative mt-3" onPointerDown={(e) => e.stopPropagation()}>
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#86868B] dark:text-[#98989F]"
                    strokeWidth={2}
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search countries"
                    className="min-h-[44px] w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] py-2.5 pr-3 pl-10 text-base text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#007AFF]/50 focus:bg-white focus:outline-none sm:text-xs dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#F5F5F7] dark:placeholder:text-[#98989F] dark:focus:bg-white/[0.1]"
                  />
                </div>

                {/* Continent Pills */}
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar"
                >
                  <button
                    type="button"
                    onClick={() => setContinentFilter("ALL")}
                    className={cn(
                      "inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-full px-3.5 text-xs font-semibold transition-colors lg:min-h-[32px] lg:px-2.5 lg:text-[11px]",
                      continentFilter === "ALL"
                        ? "bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]"
                        : "bg-[#F5F5F7] text-[#86868B] hover:text-[#1D1D1F] dark:bg-white/[0.06] dark:text-[#98989F] dark:hover:text-[#F5F5F7]",
                    )}
                  >
                    All
                  </button>
                  {CONTINENTS.map((continent) => (
                    <button
                      key={continent}
                      type="button"
                      onClick={() => setContinentFilter(continent)}
                      className={cn(
                        "inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-full px-3.5 text-xs font-semibold transition-colors lg:min-h-[32px] lg:px-2.5 lg:text-[11px]",
                        continentFilter === continent
                          ? "bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]"
                          : "bg-[#F5F5F7] text-[#86868B] hover:text-[#1D1D1F] dark:bg-white/[0.06] dark:text-[#98989F] dark:hover:text-[#F5F5F7]",
                      )}
                    >
                      {continent}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <ChampionNote />

            <div className="flex-1 overflow-y-auto overscroll-contain p-4">
              {filteredEntries.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-black/15 bg-[#F5F5F7]/70 px-6 py-10 text-center dark:border-white/15 dark:bg-white/[0.04]">
                  <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {rankedCount === 0 && !search.trim()
                      ? "No votes this week"
                      : "No matching countries"}
                  </p>
                  <p className="mt-1 text-xs text-[#86868B] dark:text-[#98989F]">
                    {rankedCount === 0 && !search.trim()
                      ? "The first real vote will open the board."
                      : "Try another name or continent."}
                  </p>
                  {rankedCount === 0 && !browseAll && !search.trim() ? (
                    <button
                      type="button"
                      onClick={() => setBrowseAll(true)}
                      className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full px-4 text-[12px] font-semibold text-[#007AFF] hover:bg-[#007AFF]/10 dark:text-[#0A84FF]"
                    >
                      Browse every country
                    </button>
                  ) : null}
                </div>
              ) : (
                <>
                {!browseAll &&
                !search.trim() &&
                continentFilter === "ALL" &&
                rankedCount > 0 &&
                rankedCount < entries.length ? (
                  <button
                    type="button"
                    onClick={() => setBrowseAll(true)}
                    className="mb-2 flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-2xl px-3 py-2 text-[12px] font-medium text-[#007AFF] hover:bg-[#007AFF]/8 dark:text-[#0A84FF]"
                  >
                    Show countries with no votes
                  </button>
                ) : null}
                <ol className="space-y-1.5">
                  {filteredEntries.map((entry, idx) => (
                    <LeaderboardRow
                      key={entry.country.code}
                      entry={entry}
                      idx={idx}
                      topScore={topScore}
                      onSelectCountry={onSelectCountry}
                    />
                  ))}
                </ol>
                </>
              )}
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

export const LeaderboardDrawer = memo(LeaderboardDrawerComponent);
export default LeaderboardDrawer;
