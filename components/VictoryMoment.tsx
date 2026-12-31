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
      <span
        aria-hidden="true"
        className="welcome-flag pointer-events-none relative text-[min(34vw,18vh,150px)] leading-none"
      >
        <Flag country={country} isLarge />
      </span>
      <h2 className="welcome-text pointer-events-none relative mt-5 text-[34px] leading-[1.08] font-bold tracking-[-0.03em] text-balance text-ink">
        {won === "week"
          ? t("{country} won the week", { country: country.name })
          : t("{country} won the hour", { country: country.name })}
      </h2>
      <p className="welcome-text pointer-events-none relative mt-2 text-[17px] leading-snug text-balance text-sub">
        {description}
      </p>
      <button
        type="button"
        onClick={() => postVictory(t, victory)}
        className="welcome-text press relative mt-6 flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[17px] font-semibold text-ground"
      >
        <XLogo className="h-4 w-4" />
        {t("Post")}
      </button>
    </section>
  );
}

export const VictoryMoment = memo(VictoryMomentComponent);
