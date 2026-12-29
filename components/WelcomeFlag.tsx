"use client";

import { memo, useEffect } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import type { CountryDefinition } from "@/data/countries";

const SHOWN_MS = 2_100;

/** The first thing a visitor sees: their own flag, then the world. */
function WelcomeFlagComponent({
  country,
  onDone,
}: {
  country: CountryDefinition;
  onDone: () => void;
}) {
  const t = useT();
  useEffect(() => {
    const timer = window.setTimeout(onDone, SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <button
      type="button"
      onClick={onDone}
      className="welcome fixed inset-0 z-[70] flex cursor-pointer flex-col items-center justify-center bg-ground px-8 text-center"
    >
      <span
        aria-hidden="true"
        className="welcome-flag text-[min(46vw,220px)] leading-none"
      >
        <Flag country={country} isLarge />
      </span>
      <span className="welcome-text mt-4 block text-[17px] text-sub">
        {t("You are fighting for")}
      </span>
      <span className="welcome-text block text-[44px] leading-tight font-bold tracking-[-0.03em] text-balance text-ink">
        {country.name}
      </span>
      <span className="welcome-text mt-3 block text-[17px] leading-snug text-balance text-sub">
        {t("One attack a minute. The top country wins the hour.")}
      </span>
    </button>
  );
}

export const WelcomeFlag = memo(WelcomeFlagComponent);
