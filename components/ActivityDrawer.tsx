"use client";

import { memo, useEffect, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { Activity, ArrowUpRight, ShieldCheck } from "lucide-react";

import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import type { VoteEvent } from "@/lib/voteStore";
import { cn, formatVoterIdentity } from "@/lib/utils";

export interface ActivityDrawerProps {
  open: boolean;
  onClose: () => void;
  events?: readonly VoteEvent[];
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

function formatVoteTime(iso: string): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return "";
  const delta = Date.now() - parsed;
  if (delta < 45_000) return "Just now";
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)}m`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)}h`;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(parsed));
}

const ActivityRow = memo(function ActivityRow({
  item,
  onSelectCountry,
}: {
  item: VoteEvent;
  onSelectCountry?: (country: CountryDefinition) => void;
}) {
  const country = getCountryByCode(item.countryCode);
  if (!country) return null;

  const voter = formatVoterIdentity({
    nick: item.nick,
    voterTag: item.voterTag,
    dnsLabel: item.dnsLabel,
  });

  return (
    <li className="cv-row">
      <button
        type="button"
        onClick={() => onSelectCountry?.(country)}
        className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white px-3.5 py-3 text-left transition-all hover:bg-[#F5F5F7]/70 dark:border-white/[0.1] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="text-2xl leading-none">{country.flag}</span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {country.name}
              <span className="ml-1.5 rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                +1 Person
              </span>
            </p>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#86868B] tabular-nums dark:text-[#98989F]">
              <ShieldCheck
                className="h-3 w-3 shrink-0 text-[#007AFF] dark:text-[#64D2FF]"
                strokeWidth={2}
              />
              {voter.nick ? (
                <span className="truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {voter.nick}
                </span>
              ) : null}
              <span className="truncate font-mono">{voter.ip}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-[#86868B] tabular-nums dark:text-[#98989F]">
          <span>{formatVoteTime(item.votedAt)}</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </button>
    </li>
  );
});

function ActivityDrawerComponent({
  open,
  onClose,
  events = [],
  onSelectCountry,
}: ActivityDrawerProps) {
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

  return (
    <AnimatePresence>
      {open ? (
        <>
          {!isDesktop ? (
            <motion.div
              key="activity-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={onClose}
              className="fixed inset-0 z-30 bg-black/20 lg:hidden dark:bg-black/55"
            />
          ) : null}

          <motion.aside
            key={isDesktop ? "activity-desktop" : "activity-mobile"}
            role="complementary"
            aria-label="Live Global Vote Feed"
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
              "inset-x-2.5 bottom-[calc(env(safe-area-inset-bottom)+0.625rem)] mx-auto max-h-[min(62dvh,calc(100dvh-env(safe-area-inset-top)-5.5rem))] max-w-xl rounded-3xl",
              "lg:inset-x-auto lg:top-[calc(env(safe-area-inset-top)+5.5rem)] lg:bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] lg:left-4 lg:mx-0 lg:max-h-none lg:w-[400px]",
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
              <div className="flex items-center gap-3 border-b border-black/[0.08] px-5 pt-2.5 pb-3.5 lg:pt-5 dark:border-white/[0.1]">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#007AFF] text-white shadow-xs dark:bg-[#0A84FF]">
                  <Activity className="h-5 w-5" strokeWidth={2.1} />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Live Vote Activity
                  </h2>
                  <p className="text-xs font-medium text-[#86868B] dark:text-[#98989F]">
                    Real-time verified global votes
                  </p>
                </div>
              </div>
            </div>

            {/* Feed */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4">
              {events.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-black/15 bg-[#F5F5F7]/70 px-6 py-12 text-center dark:border-white/15 dark:bg-white/[0.04]">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/[0.08] bg-white shadow-xs dark:border-white/[0.12] dark:bg-white/[0.08]">
                    <Activity
                      className="h-6 w-6 text-[#86868B] dark:text-[#98989F]"
                      strokeWidth={1.8}
                    />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    No votes recorded yet
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#86868B] dark:text-[#98989F]">
                    Click any country on the map to cast the very first vote.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {events.map((item) => (
                    <ActivityRow
                      key={item.id}
                      item={item}
                      onSelectCountry={onSelectCountry}
                    />
                  ))}
                </ul>
              )}
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

export const ActivityDrawer = memo(ActivityDrawerComponent);
export default ActivityDrawer;
