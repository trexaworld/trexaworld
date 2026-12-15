"use client";

import { memo, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, ArrowUpRight } from "lucide-react";

import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import type { VoteEvent } from "@/lib/voteStore";
import { cn, formatVoterIdentity } from "@/lib/utils";

export interface LiveTickerProps {
  events?: readonly VoteEvent[];
  intervalMs?: number;
  onEventClick?: (country: CountryDefinition, event: VoteEvent) => void;
  className?: string;
}

function LiveTickerComponent({
  events = [],
  intervalMs = 6_000,
  onEventClick,
  className,
}: LiveTickerProps) {
  const headId = events[0]?.id ?? null;
  const [cycleState, setCycleState] = useState<{
    headId: string | null;
    step: number;
  }>({ headId: null, step: 0 });
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (events.length <= 1 || isPaused) return;

    const timer = setInterval(() => {
      setCycleState((prev) =>
        prev.headId === headId
          ? { headId, step: prev.step + 1 }
          : { headId, step: 1 },
      );
    }, Math.max(2_000, intervalMs));

    return () => clearInterval(timer);
  }, [events.length, headId, intervalMs, isPaused]);

  if (events.length === 0) {
    return null;
  }

  const activeIndex =
    cycleState.headId === headId ? cycleState.step % events.length : 0;
  const currentEvent = events[activeIndex] ?? events[0];
  if (!currentEvent) return null;

  const country = getCountryByCode(currentEvent.countryCode);
  if (!country) return null;

  const voterIdentity = formatVoterIdentity({
    nick: currentEvent.nick,
    voterTag: currentEvent.voterTag,
    dnsLabel: currentEvent.dnsLabel,
  });

  return (
    <div
      className={cn(
        "pointer-events-none fixed top-[calc(env(safe-area-inset-top)+4.55rem)] right-3 left-3 z-20 flex justify-center sm:top-[calc(env(safe-area-inset-top)+4.85rem)]",
        className,
      )}
    >
      <div
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        className="pointer-events-auto max-w-full"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.button
            key={currentEvent.id}
            type="button"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 32,
              mass: 0.85,
            }}
            whileTap={{ scale: 0.99 }}
            onClick={() => onEventClick?.(country, currentEvent)}
            className="group flex min-h-[44px] max-w-full cursor-pointer items-center gap-2 rounded-full border border-black/[0.08] bg-white/[0.96] px-3.5 py-2 text-left shadow-xs transition-colors hover:bg-white dark:border-white/[0.1] dark:bg-[#0D121B]/[0.96] dark:hover:bg-[#131926]"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />

            <Activity
              className="hidden h-3.5 w-3.5 shrink-0 text-[#86868B] sm:block dark:text-[#98989F]"
              strokeWidth={2}
            />

            <p className="truncate text-[11px] font-medium text-[#1D1D1F] tabular-nums sm:text-xs dark:text-[#F5F5F7]">
              {voterIdentity.nick ? (
                <>
                  <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {voterIdentity.nick}
                  </span>{" "}
                  <span className="font-mono text-[#86868B] dark:text-[#98989F]">
                    ({voterIdentity.ip})
                  </span>
                </>
              ) : (
                <span className="font-mono text-[#86868B] dark:text-[#98989F]">
                  {voterIdentity.ip}
                </span>
              )}{" "}
              <span className="text-[#86868B] dark:text-[#98989F]">
                voted for
              </span>{" "}
              <span className="font-semibold">
                {country.flag} {country.name}
              </span>{" "}
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                (+1 Person)
              </span>
            </p>

            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 text-[#86868B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1D1D1F] dark:text-[#98989F] dark:group-hover:text-[#F5F5F7]"
              strokeWidth={2}
            />
          </motion.button>
        </AnimatePresence>
      </div>
    </div>
  );
}

export const LiveTicker = memo(LiveTickerComponent);
export default LiveTicker;
