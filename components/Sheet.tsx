"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Flag, flagPosition } from "@/components/Flag";
import { useT } from "@/components/LanguageProvider";
import type { CountryDefinition } from "@/data/countries";

const DISMISS_VELOCITY = 0.45; // px per ms
const DRAG_SLOP_PX = 6;
const PRESS_SLOP_PX = 8;
/** These act on their own when pressed, or belong to something on top. */
const OWN_PRESS =
  ".sheet, .scrim, button, a, input, select, textarea, [role=dialog], [data-sonner-toast]";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  label: string;
  /** A tab's page: the tab bar stays on top so you can switch directly. */
  isTab?: boolean;
  /** Leaves what is behind it bright and in reach, like a place card in Maps. */
  isClear?: boolean;
  /** Swap content without sliding, when moving from one tab to another. */
  instant?: boolean;
  header: ReactNode;
  /** Whose flag fills the top, behind a header in white. */
  banner?: CountryDefinition | undefined;
  /** A full row under the header, for a search field. */
  toolbar?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * iOS-style sheet on phones, side panel on desktop. Pull it down from the
 * header, or from anywhere in the content once that is scrolled to its top.
 * Dragging writes straight to the element, so React never renders per frame.
 */
export function Sheet({
  open,
  onClose,
  label,
  isTab = false,
  isClear = false,
  instant = false,
  header,
  banner,
  toolbar,
  children,
  className,
}: SheetProps) {
  const t = useT();
  const sheetRef = useRef<HTMLElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  // On a phone a message would lie over the title of what was just opened.
  useEffect(() => {
    if (open && !isClear && !window.matchMedia("(min-width: 700px)").matches) toast.dismiss();
  }, [open, isClear]);

  // Desktop has no scrim, so a press anywhere else on the page closes it too.
  // Turning the globe does not count, and a place card leaves the globe alone:
  // there a press picks the next country, or closes the card by itself.
  useEffect(() => {
    if (!open) return;
    let from: { x: number; y: number } | null = null;
    const handleDown = (event: PointerEvent) => {
      const target = event.target as Element;
      const isOutside =
        event.button === 0 &&
        !target.closest(OWN_PRESS) &&
        !(isClear && target.closest("canvas"));
      from = isOutside ? { x: event.clientX, y: event.clientY } : null;
    };
    const handleUp = (event: PointerEvent) => {
      if (!from) return;
      const moved = Math.hypot(event.clientX - from.x, event.clientY - from.y);
      from = null;
      if (moved < PRESS_SLOP_PX) onClose();
    };
    document.addEventListener("pointerdown", handleDown);
    document.addEventListener("pointerup", handleUp);
    return () => {
      document.removeEventListener("pointerdown", handleDown);
      document.removeEventListener("pointerup", handleUp);
    };
  }, [open, onClose, isClear]);

  useEffect(() => {
    const sheet = sheetRef.current;
    const scrim = scrimRef.current;
    if (!open || !sheet || !scrim) return;

    let start: { x: number; y: number; scroller: Element | null } | null = null;
    let isDragging = false;
    let last = { y: 0, time: 0, velocity: 0 };

    const handleStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      const target = event.target as Element;
      if (
        !touch ||
        event.touches.length > 1 ||
        target.closest("input, select, textarea") ||
        window.matchMedia("(min-width: 700px)").matches
      ) {
        start = null;
        return;
      }
      start = {
        x: touch.clientX,
        y: touch.clientY,
        scroller: target.closest("[data-scroll]"),
      };
      last = { y: touch.clientY, time: event.timeStamp, velocity: 0 };
    };

    const handleMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      if (!isDragging) {
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.hypot(dx, dy) < DRAG_SLOP_PX) return;
        const atTop = !start.scroller || start.scroller.scrollTop <= 0;
        if (!atTop || dy <= 0 || Math.abs(dx) > dy) {
          start = null; // a normal scroll
          return;
        }
        isDragging = true;
        start.y = touch.clientY;
        sheet.style.transition = "none";
        scrim.style.transition = "none";
      }
      if (event.cancelable) event.preventDefault();
      const elapsed = Math.max(1, event.timeStamp - last.time);
      last = {
        y: touch.clientY,
        time: event.timeStamp,
        velocity: 0.6 * ((touch.clientY - last.y) / elapsed) + 0.4 * last.velocity,
      };
      const offset = Math.max(0, touch.clientY - start.y);
      sheet.style.transform = `translate3d(0, ${offset}px, 0)`;
      scrim.style.opacity = String(1 - offset / sheet.offsetHeight);
    };

    const handleEnd = (event: TouchEvent) => {
      if (isDragging && start) {
        const offset = last.y - start.y;
        const isFresh = event.timeStamp - last.time < 80;
        // Handing back to CSS glides on from wherever the finger let go.
        sheet.style.transition = "";
        sheet.style.transform = "";
        scrim.style.transition = "";
        scrim.style.opacity = "";
        if (
          event.type === "touchend" &&
          (offset > sheet.offsetHeight * 0.35 ||
            (isFresh && last.velocity > DISMISS_VELOCITY))
        ) {
          onClose();
        }
      }
      start = null;
      isDragging = false;
    };

    sheet.addEventListener("touchstart", handleStart, { passive: true });
    sheet.addEventListener("touchmove", handleMove, { passive: false });
    sheet.addEventListener("touchend", handleEnd);
    sheet.addEventListener("touchcancel", handleEnd);
    return () => {
      sheet.removeEventListener("touchstart", handleStart);
      sheet.removeEventListener("touchmove", handleMove);
      sheet.removeEventListener("touchend", handleEnd);
      sheet.removeEventListener("touchcancel", handleEnd);
      sheet.style.transition = sheet.style.transform = "";
      scrim.style.transition = scrim.style.opacity = "";
    };
  }, [open, onClose]);

  // iOS lays the keyboard over the page; shrink the sheet's content instead.
  useEffect(() => {
    const viewport = window.visualViewport;
    const sheet = sheetRef.current;
    if (!open || !viewport || !sheet) return;
    const update = () => {
      const covered = Math.round(window.innerHeight - viewport.height);
      sheet.style.paddingBottom = covered > 80 ? `${covered}px` : "";
      if (covered > 80) {
        window.scrollTo(0, 0);
        document.activeElement?.scrollIntoView({ block: "nearest" });
      }
    };
    viewport.addEventListener("resize", update);
    return () => {
      viewport.removeEventListener("resize", update);
      sheet.style.paddingBottom = "";
    };
  }, [open]);

  return (
    <>
      <div
        ref={scrimRef}
        aria-hidden="true"
        data-open={open}
        data-instant={instant}
        onClick={onClose}
        className={cn(
          "scrim fixed inset-0 lg:hidden",
          isClear ? "pointer-events-none bg-transparent" : "bg-black/40",
          isTab ? "z-30" : "z-50",
        )}
      />
      <aside
        ref={sheetRef}
        aria-label={label}
        data-open={open}
        data-instant={instant}
        inert={!open}
        className={cn(
          isClear && "shadow-float",
          "sheet fixed flex flex-col overflow-hidden bg-page",
          "inset-x-0 bottom-0 mx-auto max-w-xl rounded-t-[24px] pb-[var(--safe-bottom)]",
          "max-h-[calc(100dvh-var(--safe-top)-1rem)]",
          "lg:inset-x-auto lg:top-[92px] lg:left-(--side-left) lg:mx-0 lg:max-h-[calc(100dvh-196px)] lg:w-[360px] lg:rounded-[24px] lg:border lg:border-line lg:pb-0 lg:shadow-float",
          // On its side a phone has no rows to spare for the logo above.
          "flat:!top-2 flat:!max-h-[calc(100dvh-1rem)]",
          // Pages and country cards fill the panel's place, small sheets float on it.
          isTab || isClear ? "lg:bottom-[6.5rem]" : "lg:bottom-auto",
          isTab
            ? "z-30 h-[calc(100dvh-var(--safe-top)-4.5rem)] lg:h-auto"
            : "z-50",
          // Nor for the tab bar below: closing the page brings it back.
          (isTab || isClear) && "flat:!bottom-[max(0.5rem,var(--safe-bottom))] flat:!z-50 flat:w-[400px]",
          className,
        )}
      >
        <div className={cn("relative shrink-0 px-5 pt-2 pb-3 lg:pt-5 flat:pt-3 flat:pb-2", banner && "mb-3 pb-4 text-white")}>
          {banner ? (
            <div aria-hidden="true" className="banner">
              <span className="soft-flag" style={{ backgroundPosition: flagPosition(banner) }} />
              <span className="duel-shade" />
            </div>
          ) : null}
          <div
            className={cn(
              "relative mx-auto mb-3 h-[5px] w-9 rounded-full lg:hidden",
              banner ? "bg-white/70" : "bg-ink/20",
            )}
          />
          <div className={cn("relative flex gap-3", banner ? "items-end" : "items-start")}>
            <div className="min-w-0 flex-1">
              {/* All of it, nothing cut off and nothing written across. */}
              {banner ? (
                <span className="mb-3 block text-[76px] leading-none drop-shadow-lg [&>.flag]:rounded-[10px] flat:text-[48px]">
                  <Flag country={banner} isLarge />
                </span>
              ) : null}
              {header}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Close {what}", { what: label })}
              className={cn(
                "press flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[14px]",
                banner ? "absolute end-0 top-0 bg-black/55 text-white" : "bg-fill text-ink",
              )}
            >
              <X className="h-6 w-6" strokeWidth={2.8} />
            </button>
          </div>
          {toolbar}
        </div>
        {children}
        {isTab ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-linear-to-t from-page from-35% to-transparent lg:hidden"
          />
        ) : null}
      </aside>
    </>
  );
}

/** Scrolling body. On phones a tab page leaves room for the floating tab bar. */
export function SheetBody({
  children,
  isTab = false,
  className,
}: {
  children: ReactNode;
  isTab?: boolean;
  className?: string;
}) {
  return (
    <div
      data-scroll
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4",
        isTab && "pb-[5.75rem] lg:pb-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Where a line may end: these scripts wrap between any two letters. */
const BREAKS = /[\s\p{Script=Thai}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/u;

/** As big as titles get, or as big as the longest word fits on one line. */
export function titleSize(title: string): string {
  const longest = Math.max(
    ...title.split(BREAKS).map((word) => word.replace(/\p{M}/gu, "").length),
  );
  return `clamp(20px, calc(100cqw / (${Math.max(longest, 1)} * var(--letter, 0.5))), var(--title))`;
}

export function SheetTitle({
  title,
  isName = false,
  subtitle,
}: {
  title: string;
  /** Somebody's own spelling, left as it is. */
  isName?: boolean;
  subtitle: ReactNode;
}) {
  return (
    <div className="@container min-w-0 flex-1">
      <h2
        style={{ fontSize: titleSize(title) }}
        className={cn(
          "board [--title:46px] leading-[0.88] text-balance break-words text-ink lg:[--title:38px] flat:[--title:28px]",
          isName && "normal-case",
        )}
      >
        {/* English in every language: Turkish would put dots on its capitals. */}
        {title.split(/(Misanthropic)/).map((part, index) =>
          part === "Misanthropic" ? <span key={index} lang="en">{part}</span> : part,
        )}
      </h2>
      <p className="mt-1.5 text-[15px] leading-tight text-sub tabular-nums flat:mt-1 flat:text-[13px]">{subtitle}</p>
    </div>
  );
}
