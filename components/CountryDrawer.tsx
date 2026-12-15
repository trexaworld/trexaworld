"use client";

import { memo, useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { CheckCircle2, Loader2, Sparkles, Timer } from "lucide-react";

import { CooldownText } from "@/components/CooldownText";
import type { CountryDefinition } from "@/data/countries";
import { cn, formatCompactNumber } from "@/lib/utils";

const NICK_STORAGE_KEY = "wt_voter_nick_v1";

export interface CountryDrawerProps {
  country: CountryDefinition | null;
  votes: number;
  rank: number;
  totalGlobalVotes: number;
  votesToNextRank?: number | null;
  nextRankCountryName?: string | null;
  leadMargin?: number | null;
  canVote: boolean;
  nextVoteAt: string | null;
  ipAddress: string;
  lastVotedCountryCode?: string | null;
  isSubmitting?: boolean;
  onClose: () => void;
  onVote?: (country: CountryDefinition, nick?: string) => void;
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

function CountryDrawerComponent({
  country,
  votes,
  rank,
  totalGlobalVotes,
  votesToNextRank = null,
  nextRankCountryName = null,
  leadMargin = null,
  canVote,
  nextVoteAt,
  ipAddress,
  lastVotedCountryCode = null,
  isSubmitting = false,
  onClose,
  onVote,
}: CountryDrawerProps) {
  const [nick, setNick] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem(NICK_STORAGE_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const dragControls = useDragControls();
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopMediaSnapshot,
    getDesktopMediaServerSnapshot,
  );

  useEffect(() => {
    if (!country) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [country, onClose]);

  const voteSharePercent =
    totalGlobalVotes > 0 && votes > 0
      ? Math.min(100, Number(((votes / totalGlobalVotes) * 100).toFixed(1)))
      : 0;

  const isJustVotedForThis =
    Boolean(country && lastVotedCountryCode === country.code) && !canVote;

  return (
    <AnimatePresence>
      {country ? (
        <>
          {!isDesktop ? (
            <motion.div
              key="country-drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={onClose}
              className="fixed inset-0 z-30 bg-black/20 lg:hidden dark:bg-black/55"
            />
          ) : null}

          <motion.aside
            key={isDesktop ? "desktop-country-sheet" : "mobile-country-sheet"}
            role="complementary"
            aria-label={`${country.name} country details`}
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
              isDesktop ? { x: "105%", opacity: 0 } : { y: "105%", opacity: 0 }
            }
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={
              isDesktop ? { x: "105%", opacity: 0 } : { y: "105%", opacity: 0 }
            }
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
            className={cn(
              "fixed z-40 flex flex-col overflow-hidden border border-black/[0.08] bg-white/[0.97] shadow-[0_20px_60px_rgba(0,0,0,0.14)] dark:border-white/[0.1] dark:bg-[#0D121B]/[0.97] dark:shadow-[0_24px_70px_rgba(0,0,0,0.75)]",
              "inset-x-2.5 bottom-[calc(env(safe-area-inset-bottom)+0.625rem)] mx-auto max-h-[min(74dvh,calc(100dvh-env(safe-area-inset-top)-5rem))] max-w-xl rounded-3xl",
              "lg:inset-x-auto lg:top-[calc(env(safe-area-inset-top)+5.5rem)] lg:right-16 lg:bottom-auto lg:mx-0 lg:max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-7rem)] lg:w-[376px]",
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
              <div className="flex items-center gap-3.5 border-b border-black/[0.08] px-5 pt-2.5 pb-3.5 lg:pt-5 dark:border-white/[0.1]">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-black/[0.08] bg-white text-3xl shadow-xs sm:h-14 sm:w-14 sm:text-4xl dark:border-white/[0.12] dark:bg-white/[0.08]">
                  <span role="img" aria-label={country.name}>
                    {country.flag}
                  </span>
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#F5F5F7] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#1D1D1F] uppercase dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#F5F5F7]">
                      {country.continent}
                    </span>
                    <span className="font-mono text-[11px] font-medium text-[#86868B] dark:text-[#98989F]">
                      {country.code}
                    </span>
                  </div>
                  <h2 className="mt-1 truncate text-lg font-bold tracking-tight text-[#1D1D1F] sm:text-xl dark:text-[#F5F5F7]">
                    {country.name}
                  </h2>
                </div>
              </div>
            </div>

            <div className="space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium text-[#86868B] dark:text-[#98989F]">
                    This week
                  </p>
                  <p className="mt-0.5 text-[34px] leading-none font-semibold tracking-tight text-[#1D1D1F] tabular-nums dark:text-[#F5F5F7]">
                    {formatCompactNumber(votes)}
                  </p>
                  <p className="mt-1 text-[12px] text-[#86868B] dark:text-[#98989F]">
                    {votes === 1 ? "person" : "people"}
                    {voteSharePercent > 0 ? ` · ${voteSharePercent}%` : ""}
                  </p>
                </div>
                <div className="pb-1 text-right">
                  <p className="text-[11px] font-medium text-[#86868B] dark:text-[#98989F]">
                    Rank
                  </p>
                  <p className="mt-0.5 text-[28px] leading-none font-semibold tracking-tight text-[#1D1D1F] tabular-nums dark:text-[#F5F5F7]">
                    {rank > 0 ? `#${rank}` : "—"}
                  </p>
                </div>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F5F5F7] dark:bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-[#007AFF] transition-[width] duration-500 ease-out dark:bg-[#0A84FF]"
                  style={{
                    width: `${Math.max(voteSharePercent, votes > 0 ? 4 : 0)}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-black/[0.06] bg-black/[0.025] px-3 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.035]">
                  <p className="text-[10px] font-semibold tracking-[0.06em] text-[#86868B] uppercase dark:text-[#98989F]">
                    Standing
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#1D1D1F] tabular-nums dark:text-[#F5F5F7]">
                    {rank === 1
                      ? leadMargin && leadMargin > 0
                        ? `Leading by +${formatCompactNumber(leadMargin)}`
                        : "World #1"
                      : rank > 1 && votesToNextRank && votesToNextRank > 0
                        ? `+${formatCompactNumber(votesToNextRank)} to pass ${nextRankCountryName ?? `#${rank - 1}`}`
                        : votes > 0
                          ? `Ranked #${rank}`
                          : "Unclaimed (+1 opens)"}
                  </p>
                </div>

                <div className="rounded-2xl border border-black/[0.06] bg-black/[0.025] px-3 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.035]">
                  <p className="text-[10px] font-semibold tracking-[0.06em] text-[#86868B] uppercase dark:text-[#98989F]">
                    Your IP
                  </p>
                  <p className="mt-1 truncate font-mono text-xs font-semibold text-[#1D1D1F] tabular-nums dark:text-[#F5F5F7]">
                    {ipAddress} · 1/4h
                  </p>
                </div>
              </div>

              {canVote ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor="wt-voter-nick"
                      className="font-medium text-[#86868B] dark:text-[#98989F]"
                    >
                      Nickname (optional)
                    </label>
                    <span className="font-mono text-[10px] text-[#86868B] dark:text-[#98989F]">
                      Shown next to {ipAddress}
                    </span>
                  </div>
                  <input
                    id="wt-voter-nick"
                    type="text"
                    maxLength={20}
                    value={nick}
                    onChange={(event) => {
                      const val = event.target.value;
                      setNick(val);
                      try {
                        window.localStorage.setItem(NICK_STORAGE_KEY, val);
                      } catch {
                        // Ignore private storage errors.
                      }
                    }}
                    placeholder="Add nickname (e.g. Alex)"
                    className="min-h-[44px] w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-3.5 py-2.5 text-base text-[#1D1D1F] placeholder:text-[#86868B] focus:border-[#007AFF]/50 focus:bg-white focus:outline-none sm:text-xs dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#F5F5F7] dark:placeholder:text-[#98989F] dark:focus:bg-white/[0.1]"
                  />
                </div>
              ) : null}
            </div>

            {/* Bottom Tactile Vote Button */}
            <div className="border-t border-black/[0.08] bg-white/60 px-5 py-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
              <motion.button
                type="button"
                whileHover={canVote && !isSubmitting ? { scale: 1.01 } : undefined}
                whileTap={canVote && !isSubmitting ? { scale: 0.97 } : undefined}
                transition={{ type: "spring", stiffness: 520, damping: 28 }}
                disabled={!canVote || isSubmitting}
                onClick={() => onVote?.(country, nick)}
                className={cn(
                  "flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold shadow-sm transition-colors",
                  canVote
                    ? "cursor-pointer bg-[#007AFF] text-white hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#3399FF]"
                    : isJustVotedForThis
                      ? "cursor-default border border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : "cursor-not-allowed border border-black/[0.08] bg-[#F5F5F7] text-[#86868B] dark:border-white/[0.1] dark:bg-white/[0.08] dark:text-[#98989F]",
                  isSubmitting && "cursor-wait opacity-80",
                )}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.2} />
                    <span>Recording Vote...</span>
                  </>
                ) : canVote ? (
                  <>
                    <Sparkles className="h-4 w-4" strokeWidth={2.2} />
                    <span>Vote for {country.name} · +1 Person</span>
                  </>
                ) : isJustVotedForThis ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" strokeWidth={2.2} />
                    <span className="tabular-nums">
                      Voted · next in <CooldownText endsAt={nextVoteAt} />
                    </span>
                  </>
                ) : (
                  <>
                    <Timer className="h-4 w-4" strokeWidth={2.1} />
                    <span className="tabular-nums">
                      Next vote in <CooldownText endsAt={nextVoteAt} />
                    </span>
                  </>
                )}
              </motion.button>
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

export const CountryDrawer = memo(CountryDrawerComponent);
export default CountryDrawer;
