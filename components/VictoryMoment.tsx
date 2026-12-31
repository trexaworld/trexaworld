"use client";

import { memo, useEffect } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { XLogo } from "@/components/XLogo";
import { postVictory, type Victory } from "@/hooks/useWinnerNews";

const SHOWN_MS = { won: 6_500, week: 9_000 } as const;

/** Who won, under the fireworks. A tap anywhere goes back to the war. */
function VictoryMomentComponent({
  victory,
  onDone,
}: {
  victory: Victory;
  onDone: () => void;
}) {
  const t = useT();
  const { country, won, description } = victory;
  // The name fills the width, whether it is Chad or Liechtenstein.
  const longest = Math.max(4, ...country.name.split(/[\s-]+/).map((word) => word.length));
  useEffect(() => {
    const timer = window.setTimeout(onDone, SHOWN_MS[won]);
    return () => window.clearTimeout(timer);
  }, [onDone, won]);

  return (
    <section
      role="status"
      className="victory fixed inset-0 z-[65] flex flex-col items-center justify-end px-8 text-center"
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
              style={{ fontSize: `min(104px, calc((100vw - 48px) / ${(longest * 0.45).toFixed(2)}))` }}
            >
              {country.name}
            </span>
          ),
        })}
      </h2>
      <p className="welcome-text pointer-events-none relative mt-2 text-[17px] leading-snug font-semibold text-balance text-white/85">
        {description}
      </p>
      <button
        type="button"
        onClick={() => postVictory(t, victory)}
        className="welcome-text press relative mt-5 flex h-14 items-center gap-2.5 rounded-[16px] bg-white px-7 text-[18px] font-bold text-black"
      >
        <XLogo className="h-[18px] w-[18px]" />
        {t("Post")}
      </button>
    </section>
  );
}

export const VictoryMoment = memo(VictoryMomentComponent);
