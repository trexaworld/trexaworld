"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { Activity, Globe, Trophy, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type DockTabId = "map" | "leaderboard" | "activity";

export interface FloatingDockProps {
  activeTab: DockTabId;
  onTabChange: (tab: DockTabId) => void;
  votedCountriesCount?: number;
  recentVotesCount?: number;
  className?: string;
}

interface DockItemConfig {
  id: DockTabId;
  label: string;
  icon: LucideIcon;
}

const DOCK_ITEMS: readonly DockItemConfig[] = [
  {
    id: "map",
    label: "Map",
    icon: Globe,
  },
  {
    id: "leaderboard",
    label: "Week",
    icon: Trophy,
  },
  {
    id: "activity",
    label: "Live",
    icon: Activity,
  },
] as const;

function FloatingDockComponent({
  activeTab,
  onTabChange,
  votedCountriesCount = 0,
  recentVotesCount = 0,
  className,
}: FloatingDockProps) {
  return (
    <nav
      aria-label="Primary navigation dock"
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-30 flex justify-center px-3 sm:bottom-[calc(env(safe-area-inset-bottom)+1rem)]",
        className,
      )}
    >
      <div className="pointer-events-auto inline-flex max-w-full items-center gap-1 rounded-full border border-black/10 bg-white/[0.96] p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.1)] dark:border-white/[0.1] dark:bg-[#0D121B]/[0.96] dark:shadow-[0_16px_44px_rgba(0,0,0,0.6)]">
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const badgeCount =
            item.id === "leaderboard"
              ? votedCountriesCount
              : item.id === "activity"
                ? recentVotesCount
                : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:px-4.5",
                isActive
                  ? "text-white dark:text-[#1D1D1F]"
                  : "text-[#1D1D1F]/75 hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#F5F5F7]/75 dark:hover:bg-white/[0.08] dark:hover:text-[#F5F5F7]",
              )}
            >
              {isActive ? (
                <motion.span
                  layoutId="floating-dock-active-pill"
                  transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
                  className="absolute inset-0 rounded-full bg-[#1D1D1F] shadow-sm dark:bg-white"
                />
              ) : null}

              <span className="relative z-10 flex items-center gap-1.5">
                <Icon
                  className={cn(
                    "h-4 w-4 transition-transform duration-150",
                    isActive && "scale-105",
                  )}
                  strokeWidth={isActive ? 2.1 : 1.85}
                />
                <span>{item.label}</span>

                {badgeCount > 0 ? (
                  <span
                    className={cn(
                      "inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold tabular-nums",
                      isActive
                        ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#1D1D1F]"
                        : "bg-[#1D1D1F]/10 text-[#1D1D1F] dark:bg-white/15 dark:text-[#F5F5F7]",
                    )}
                  >
                    {badgeCount > 99 ? "99+" : badgeCount}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export const FloatingDock = memo(FloatingDockComponent);
export default FloatingDock;
