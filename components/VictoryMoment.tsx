"use client";

import { memo, useEffect } from "react";

import { useT } from "@/components/LanguageProvider";
import { FitLine } from "@/components/FitLine";
import { Flag } from "@/components/Flag";
import { XLogo } from "@/components/XLogo";
import { postVictory, type Victory } from "@/hooks/useWinnerNews";

/** How many lines a name takes when its longest word fills one. */
function countLines(name: string, longest: number): number {
  let lines = 1;
  let used = 0;
  for (const word of name.split(/\s+/)) {
    if (used > 0 && used + 1 + word.length > longest) {
      lines += 1;
      used = 0;
    }
    used += (used > 0 ? 1 : 0) + word.length;
  }
  return lines;
}

const SHOWN_MS = { won: 6_500, week: 9_000 } as const;

/** Who won, under the fireworks. A tap anywhere goes back to the war. */
function VictoryMomentComponent({
  victory,
  onDone,
  onStrike,
}: {
  victory: Victory;
  onDone: () => void;
  /** Straight into the new hour. Null while they have nobody to attack. */
  onStrike: (() => void) | null;
}) {
  const t = useT();
  const { country, won, description } = victory;
  // The name fills the width, whether it is Chad or Liechtenstein.
  const longest = Math.max(4, ...country.name.split(/[\s-]+/).map((word) => word.length));
  const lines = countLines(country.name, longest);
  useEffect(() => {
    const timer = window.setTimeout(onDone, SHOWN_MS[won]);
    return () => window.clearTimeout(timer);
  }, [onDone, won]);

  return (
    <section
      role="status"
      className="victory fixed inset-0 z-[65] flex flex-col items-center justify-end px-8 text-center side:justify-center"
    >
      <button
        type="button"
        aria-label={t("Close {what}", { what: country.name })}
        onClick={onDone}
        className="absolute inset-0 cursor-pointer"
      />
      <span aria-hidden="true" className="victory-flag pointer-events-none">
        <Flag country={country} isLarge />
        <span className="duel-shade" />
      </span>
      <h2 className="board welcome-text pointer-events-none relative text-[44px] leading-[0.9] text-balance text-white">
        {t.rich(won === "week" ? "{country} won the week" : "{country} won the hour", {
          country: (
            <span
              className="block pb-1 leading-[0.95] break-words"
              style={{
                // Never higher than the flag behind it, however many words it has.
                fontSize: `min(104px, calc((100vw - 48px) / ${(longest * 0.45).toFixed(2)}), ${(34 / lines).toFixed(1)}vh)`,
              }}
            >
              {country.name}
            </span>
          ),
        })}
      </h2>
      <p className="welcome-text pointer-events-none relative mt-2 text-[17px] leading-snug font-semibold text-balance text-white/85">
        {description}
      </p>
      <div className="welcome-text relative mt-5 flex w-full max-w-[22rem] flex-wrap items-center justify-center gap-2.5">
        {onStrike ? (
          <button
            type="button"
            onClick={onStrike}
            className="attack-button press flex h-14 min-w-0 flex-[1_1_9rem] flex-col items-center justify-center px-2 text-white"
          >
            <span className="board block w-full truncate pt-0.5 text-[26px] leading-[0.9]">
              <FitLine>{t("Attack")}</FitLine>
            </span>
            <span className="block w-full truncate text-[13px] leading-tight font-semibold">
              <FitLine>{t("Strike first.")}</FitLine>
            </span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => postVictory(t, victory)}
          className="press flex h-14 shrink-0 items-center gap-2.5 rounded-[16px] bg-white px-6 text-[18px] font-bold text-black max-[389px]:px-4 max-[389px]:text-[16px]"
        >
          <XLogo className="h-[18px] w-[18px]" />
          {t("Post")}
        </button>
      </div>
    </section>
  );
}

export const VictoryMoment = memo(VictoryMomentComponent);
