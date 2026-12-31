"use client";

import { memo, type ComponentType } from "react";
import {
  Globe,
  Info,
  MessageCircleQuestion,
  Trophy,
} from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { cn } from "@/lib/utils";

export type DockTabId = "map" | "leaderboard" | "ask" | "chat" | "coin" | "about";

/** The one icon in colour, so the coin gets noticed without shouting. */
function CoinIcon({ className }: { className?: string }) {
  return (
    <BrandLogo className={cn(className, "rounded-full ring-2 ring-[#ffb347]")} />
  );
}

const DOCK_ITEMS: ReadonlyArray<{
  id: DockTabId;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: "map", label: "War", icon: Globe },
  { id: "leaderboard", label: "Ranking", icon: Trophy },
  { id: "ask", label: "Ask", icon: MessageCircleQuestion },
  { id: "coin", label: "Coin", icon: CoinIcon },
  { id: "about", label: "Rules", icon: Info },
];

/** The tab bar floats above tab pages, so switching never needs a detour. */
function FloatingDockComponent({
  activeTab,
  onTabChange,
}: {
  activeTab: DockTabId;
  onTabChange: (tab: DockTabId) => void;
}) {
  const t = useT();
  const activeIndex = DOCK_ITEMS.findIndex((item) => item.id === activeTab);

  return (
    <nav
      dir="ltr"
      aria-label="Main"
      className="dock chrome fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground pb-[calc(var(--safe-bottom)*0.6)] lg:right-auto lg:bottom-6 lg:left-6 lg:w-[360px] lg:rounded-[24px] lg:border-0 lg:bg-panel lg:px-2 lg:pb-0 lg:shadow-float"
    >
      <div className="mx-auto max-w-[26rem]">
        <div className="relative grid grid-cols-5">
          <span
            aria-hidden="true"
            className="absolute -top-px left-0 flex w-1/5 justify-center transition-[transform,opacity] duration-[240ms] ease-glide"
            // The chat opens from the map and has no tab of its own.
            style={{
              transform: `translate3d(${Math.max(0, activeIndex) * 100}%, 0, 0)`,
              opacity: activeIndex < 0 ? 0 : 1,
            }}
          >
            <span className="h-[3px] w-9 rounded-b-full bg-ink" />
          </span>
          {DOCK_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-current={activeTab === id ? "page" : undefined}
              className={cn(
                "press relative flex h-14 flex-col items-center justify-center gap-1 text-[11px] leading-none font-semibold",
                activeTab === id ? "text-ink" : "text-sub",
              )}
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={2} />
              {t(label)}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}

export const FloatingDock = memo(FloatingDockComponent);
