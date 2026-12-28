"use client";

import { memo, type ComponentType } from "react";
import {
  Globe,
  Megaphone,
  MessageCircle,
  Trophy,
} from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { cn } from "@/lib/utils";

export type DockTabId = "map" | "leaderboard" | "activity" | "chat" | "coin";

/** The one icon in colour, so the coin gets noticed without shouting. */
function CoinIcon({ className }: { className?: string }) {
  return (
    <BrandLogo className={cn(className, "rounded-full ring-2 ring-[#ffb347]")} />
  );
}

/** The middle of the bar, filled in: this is where people talk. */
function ChatIcon() {
  return (
    <span className="-mt-1 flex h-[30px] w-[44px] items-center justify-center rounded-full bg-accent text-white">
      <MessageCircle className="h-[19px] w-[19px]" strokeWidth={2.4} />
    </span>
  );
}

const DOCK_ITEMS: ReadonlyArray<{
  id: DockTabId;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: "map", label: "War", icon: Globe },
  { id: "leaderboard", label: "Ranking", icon: Trophy },
  { id: "chat", label: "Chat", icon: ChatIcon },
  { id: "activity", label: "Complaints", icon: Megaphone },
  { id: "coin", label: "Coin", icon: CoinIcon },
];

/** The tab bar floats above tab pages, so switching never needs a detour. */
function FloatingDockComponent({
  activeTab,
  hasNewChat,
  onTabChange,
}: {
  activeTab: DockTabId;
  /** A dot while there is something they have not read. */
  hasNewChat: boolean;
  onTabChange: (tab: DockTabId) => void;
}) {
  const activeIndex = DOCK_ITEMS.findIndex((item) => item.id === activeTab);

  return (
    <nav
      aria-label="Main"
      className="dock chrome pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)*0.6+0.75rem)] z-40 flex justify-center px-5"
    >
      <div className="surface pointer-events-auto w-full max-w-[24rem] rounded-full p-1">
        <div className="relative grid grid-cols-5">
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/5 rounded-full bg-fill transition-transform duration-[240ms] ease-glide"
            style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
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
              {id === "chat" && hasNewChat ? (
                <span className="absolute top-0.5 left-1/2 ml-3.5 h-3 w-3 rounded-full bg-live ring-2 ring-panel" />
              ) : null}
              {label}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}

export const FloatingDock = memo(FloatingDockComponent);
