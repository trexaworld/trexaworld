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
  { id: "about", label: "About", icon: Info },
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
      aria-label="Main"
      className="dock chrome pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-bottom)*0.6+0.75rem)] z-40 flex justify-center px-4 lg:inset-x-auto lg:bottom-6 lg:left-6 lg:w-[360px] lg:px-0"
    >
      <div className="surface pointer-events-auto w-full max-w-[26rem] rounded-full p-1">
        <div className="relative grid grid-cols-5">
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/5 rounded-full bg-fill transition-[transform,opacity] duration-[240ms] ease-glide"
            // The chat opens from the map and has no tab of its own.
            style={{
              transform: `translate3d(${Math.max(0, activeIndex) * 100}%, 0, 0)`,
              opacity: activeIndex < 0 ? 0 : 1,
            }}
          />
          {DOCK_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-current={activeTab === id ? "page" : undefined}
              className={cn(
                "press relative flex h-[54px] flex-col items-center justify-center gap-1 rounded-full text-[11px] leading-none font-semibold",
                activeTab === id ? "text-accent-text" : "text-ink",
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
