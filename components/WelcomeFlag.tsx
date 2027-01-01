"use client";

import { memo } from "react";
import { Crosshair, Crown, Timer } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import type { CountryDefinition } from "@/data/countries";
import { ATTACK_POINTS, HIT_POINTS } from "@/lib/war";

const RULES = [
  { icon: Crosshair, text: "Press the orange button. +{points} points for you, −{hit} for them." },
  { icon: Timer, text: "Tap the clock and the next attack fires at zero." },
  { icon: Crown, text: "The country with the most points wins the hour." },
] as const;

/** The first thing a visitor sees: whose side they are on, and the whole game. */
function WelcomeFlagComponent({
  country,
  onDone,
}: {
  country: CountryDefinition;
  onDone: () => void;
}) {
  const t = useT();
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("How to play")}
      className="fixed inset-0 z-[70] overflow-y-auto bg-ground"
    >
      <div className="mx-auto flex min-h-full max-w-[26rem] flex-col justify-center px-6 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,calc(env(safe-area-inset-bottom)+12px))]">
        <div className="text-center">
          <span
            aria-hidden="true"
            className="welcome-flag block text-[min(34vw,19vh)] short:text-[14vh] leading-none"
          >
            <Flag country={country} isLarge />
          </span>
          <span className="welcome-text mt-3 block text-[16px] text-sub short:mt-1.5">
            {t("You are fighting for")}
          </span>
          <h1 className="welcome-text board pt-1 text-[52px] leading-[0.98] text-balance text-ink short:text-[40px]">
            {country.name}
          </h1>
        </div>
        <ol className="welcome-text mt-6 flex flex-col gap-2 short:mt-3">
          {RULES.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex min-h-[64px] items-center gap-3.5 rounded-[18px] bg-cell px-3.5 py-2 short:min-h-[54px]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-fill-strong text-ink">
                <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
              </span>
              <span className="text-[16px] leading-snug text-pretty text-ink short:text-[15px]">
                {t(text, { points: ATTACK_POINTS, hit: HIT_POINTS })}
              </span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={onDone}
          className="press attack-button sticky bottom-4 mt-5 mb-[5px] block h-16 w-full shrink-0 board text-[34px] leading-none text-white short:mt-3 short:h-14"
        >
          {t("Start")}
        </button>
      </div>
    </div>
  );
}

export const WelcomeFlag = memo(WelcomeFlagComponent);
