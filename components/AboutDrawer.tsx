"use client";

import { memo } from "react";
import { useT } from "@/components/LanguageProvider";
import { ArrowRight, ChevronDown, ChevronRight, ChevronsUpDown, Crown, Zap } from "lucide-react";

import { AmmoIcon } from "@/components/AmmoIcon";
import { Flag } from "@/components/Flag";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { getCountryByCode } from "@/data/countries";
import { AMMO } from "@/lib/ammo";
import { ANSWER_MINUTES, ANSWER_PACE_SECONDS } from "@/lib/boost";
import { HOLDER_COOLDOWN_SECONDS, HOLDER_MIN_USD } from "@/lib/holder";
import {
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  pathIn,
  type Language,
} from "@/lib/languages/list";
import {
  ATTACK_POINTS,
  COUNTRY_ATTACKS_PER_MINUTE,
  WARM_UP_ATTACKS,
  WARM_UP_SECONDS,
  HIT_POINTS,
} from "@/lib/war";
import { cn } from "@/lib/utils";

const PICTURE_FLAGS = [getCountryByCode("BRA"), getCountryByCode("JPN"), getCountryByCode("CAN")] as const;
const BIG_FLAG = "text-[52px] leading-none";

function AttackPicture() {
  return (
    <>
      <span className={BIG_FLAG}><Flag country={PICTURE_FLAGS[0]} isLarge /></span>
      <span className="board text-[34px] leading-none text-up">+{ATTACK_POINTS}</span>
      <ArrowRight className="h-7 w-7 text-accent" strokeWidth={3} />
      <span className="board text-[34px] leading-none text-down">−{HIT_POINTS}</span>
      <span className={BIG_FLAG}><Flag country={PICTURE_FLAGS[1]} isLarge /></span>
    </>
  );
}

function HourPicture() {
  return (
    <>
      <span className="board text-[48px] leading-none text-ink">00:00</span>
      <ArrowRight className="h-7 w-7 text-sub" strokeWidth={3} />
      <span className="flex h-14 items-center gap-2 rounded-[14px] bg-gold px-3 text-black">
        <Crown className="h-7 w-7 fill-current" strokeWidth={2} />
        <span className="text-[34px] leading-none"><Flag country={PICTURE_FLAGS[0]} isLarge /></span>
      </span>
    </>
  );
}

function WeekPicture() {
  return (
    <span className="flex items-end gap-2.5">
      {[2, 0, 1].map((place, index) => (
        <span key={place} className="flex flex-col items-center gap-1.5">
          <span className="text-[30px] leading-none"><Flag country={PICTURE_FLAGS[place]} isLarge /></span>
          <span
            className={cn(
              "w-14 rounded-t-[8px]",
              place === 0 ? "bg-gold" : "bg-fill-strong",
              ["h-3", "h-9", "h-5"][index],
            )}
          />
        </span>
      ))}
    </span>
  );
}

/** The whole game. */
const GOALS = [
  {
    what: "Attack",
    how: "Once a minute. +{points} points for your country, −{hit} for theirs.",
    picture: AttackPicture,
  },
  {
    what: "Win the hour",
    how: "The country with the most points when the hour ends wins. Then everyone starts from zero.",
    picture: HourPicture,
  },
  {
    what: "Win the week",
    how: "Every hour has one winner. The country that wins the most hours takes the week.",
    picture: WeekPicture,
  },
] as const;

/** In the words of the buttons themselves, so each one is easy to find. */
const STEPS = [
  { what: "Pick your country", how: "Press your own flag, above the Attack button." },
  {
    what: "Pick who to attack",
    how: "Press the flag on the right, or any country on the globe.",
  },
] as const;

/** Remembered, so the next visit opens in it too. */
function openIn(language: Language) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Private mode: only for this visit.
  }
  window.location.assign(pathIn(language));
}

/** The rules as they are in the game. */
const NUMBERS = {
  points: ATTACK_POINTS,
  hit: HIT_POINTS,
  minutes: ANSWER_MINUTES,
  pause: ANSWER_PACE_SECONDS,
  pace: COUNTRY_ATTACKS_PER_MINUTE,
  warm: WARM_UP_ATTACKS,
  quick: WARM_UP_SECONDS,
  usd: HOLDER_MIN_USD,
  seconds: HOLDER_COOLDOWN_SECONDS,
};

const NOTES = [
  {
    what: "What you throw",
    how: "Pick it above the attack button. They all hit the same, and everyone sees what you threw.",
  },
  {
    what: "Warm-up",
    how: "Your first {warm} attacks of the day are only {quick} seconds apart.",
  },
  {
    what: "Limits",
    how: "Play as long as you like. A country gets {pace} attacks a minute, so bots get nowhere.",
  },
  { what: "Colors", how: "Red countries attack. Gray ones only get hit. The crown leads, and a country without points burns." },
  {
    what: "Attack faster",
    how: "Answer one question and attack every {pause} seconds for {minutes} minutes. Then answer again.",
  },
  {
    what: "Holders",
    how: "Hold ${usd} of the coin and attack every {seconds} seconds. Set it up under Coin.",
  },
  { what: "Ask Misanthropic", how: "Claude's grumpy twin. Post its answers on X." },
  { what: "Chat", how: "Talk to everyone. Swearing gets starred out." },
  { what: "Nickname", how: "One per internet connection. Press your own flag to change it." },
] as const;

function AboutDrawerComponent({
  open,
  instant,
  onClose,
  onHolderClick,
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  onHolderClick: () => void;
}) {
  const t = useT();
  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label={t("Rules")}
      header={
        <SheetTitle title={t("How to play")} subtitle={t("One attack a minute. That's it.")} />
      }
    >
      <SheetBody isTab>
        <ol className="flex flex-col gap-2.5">
          {GOALS.map(({ what, how, picture: Picture }, index) => (
            <li key={what} className="overflow-hidden rounded-[18px] bg-cell">
              <div aria-hidden="true" className="flex h-[92px] items-center justify-center gap-3 bg-fill">
                <Picture />
              </div>
              <div className="px-4 pt-3 pb-3.5">
                <h3 className="board text-[27px] leading-none text-ink">
                  {index + 1}. {t(what)}
                </h3>
                <p className="mt-1.5 text-[16px] leading-snug text-pretty text-sub">{t(how, NUMBERS)}</p>
              </div>
            </li>
          ))}
        </ol>
        <h3 className="px-1 pt-7 pb-2.5 board text-[27px] leading-none text-ink">
          {t("Where to press")}
        </h3>
        <ol className="group-list">
          {STEPS.map(({ what, how }, index) => (
            <li key={what} className="flex items-center gap-3.5 px-4 py-2.5">
              <span className="flex board h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-fill-strong text-[24px] leading-none text-ink">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-snug font-semibold text-ink">
                  {t(what)}
                </span>
                <span className="block text-[15px] leading-snug text-pretty text-sub">
                  {t(how, NUMBERS)}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <h3 className="px-4 pt-6 pb-2 board text-[27px] leading-none text-ink">
          {t("Good to know")}
        </h3>
        <div className="divide-y divide-line overflow-hidden rounded-[18px] bg-cell">
          {NOTES.map(({ what, how }) => (
            <details key={what} name="notes" className="group">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 text-[17px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {t(what)}
                <ChevronDown className="h-5 w-5 shrink-0 text-sub transition-transform group-open:rotate-180" strokeWidth={2.4} />
              </summary>
              {what === "What you throw" ? (
                <p className="flex gap-3 px-4 pb-2 text-[26px] leading-none">
                  {AMMO.map((ammo) => (
                    <AmmoIcon key={ammo} ammo={ammo} />
                  ))}
                </p>
              ) : null}
              <p className="px-4 pb-3.5 text-[15px] leading-snug text-pretty text-sub">{t(how, NUMBERS)}</p>
              {what === "Holders" ? (
                <button
                  type="button"
                  onClick={onHolderClick}
                  className="press mx-4 mb-4 flex min-h-[48px] w-[calc(100%-2rem)] items-center gap-2.5 rounded-[14px] bg-fill-strong px-3.5 py-2 text-start text-[16px] font-semibold text-ink"
                >
                  <Zap className="h-5 w-5 shrink-0 text-gold-text" strokeWidth={2.2} />
                  <span className="min-w-0 flex-1">{t("Attack every {seconds} seconds", NUMBERS)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-sub rtl:rotate-180" strokeWidth={2.6} />
                </button>
              ) : null}
            </details>
          ))}
        </div>
        <label className="relative mt-4 flex min-h-[52px] items-center justify-between gap-3 rounded-[18px] bg-cell px-4 text-[17px]">
          <span className="font-semibold text-ink">{t("Language")}</span>
          <span className="flex items-center gap-1 text-sub">
            {LANGUAGES.find(({ code }) => code === t.language)?.name}
            <ChevronsUpDown className="h-4 w-4" strokeWidth={2.2} />
          </span>
          {/* The phone's own list, on top of all of it. */}
          <select
            value={t.language}
            onChange={(event) => openIn(event.target.value as Language)}
            className="absolute inset-0 h-full w-full cursor-pointer text-[17px] opacity-0"
          >
            {LANGUAGES.map(({ code, name }) => (
              <option key={code} value={code} lang={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className="px-4 pt-2.5 text-[13px] text-sub">{t("Misanthropic is a parody.")}</p>
      </SheetBody>
    </Sheet>
  );
}

export const AboutDrawer = memo(AboutDrawerComponent);
export default AboutDrawer;
