"use client";

import { memo } from "react";
import { useT } from "@/components/LanguageProvider";
import { ChevronsUpDown } from "lucide-react";

import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { BOOST_MINUTES, GUEST_ATTACKS } from "@/lib/boost";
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
  HIT_POINTS,
  PLAYER_ATTACKS_PER_ROUND,
} from "@/lib/war";

/** In the words of the buttons themselves, so each one is easy to find. */
const STEPS = [
  { what: "Pick your country", how: "Press your own flag, above the Attack button." },
  {
    what: "Pick who to attack",
    how: "Press the flag on the right, or any country on the globe.",
  },
  {
    what: "Press Attack",
    how: "+{points} points for you, −{hit} for them.",
  },
  {
    what: "Wait one minute",
    how: "Then attack again.",
  },
  {
    what: "Win the hour",
    how: "The most points wins, then everyone starts from zero. The most hours won takes the week.",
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
  minutes: BOOST_MINUTES,
  hits: GUEST_ATTACKS,
  pace: COUNTRY_ATTACKS_PER_MINUTE,
  most: PLAYER_ATTACKS_PER_ROUND,
  usd: HOLDER_MIN_USD,
  seconds: HOLDER_COOLDOWN_SECONDS,
};

const NOTES = [
  {
    what: "Limits",
    how: "{most} attacks an hour per player, {pace} a minute per country. Bots get nowhere.",
  },
  { what: "Colors", how: "Red countries attack. Gray ones only get hit. The crown leads, and a country without points burns." },
  {
    what: "Attack twice as fast",
    how: "Share your link. When a new player comes and attacks {hits} times, you attack every {seconds} seconds for {minutes} minutes.",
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
}: {
  open: boolean;
  instant: boolean;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label={t("About")}
      header={
        <SheetTitle title={t("How to play")} subtitle={t("One attack a minute. That's it.")} />
      }
    >
      <SheetBody isTab>
        <ol className="group-list">
          {STEPS.map(({ what, how }, index) => (
            <li key={what} className="flex items-center gap-3.5 px-4 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-[15px] font-bold text-white tabular-nums">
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
        <h3 className="px-4 pt-6 pb-2 text-[20px] font-bold tracking-[-0.02em] text-ink">
          {t("Good to know")}
        </h3>
        <dl className="divide-y divide-line overflow-hidden rounded-[24px] bg-cell">
          {NOTES.map(({ what, how }) => (
            <div key={what} className="px-4 py-2.5">
              <dt className="text-[17px] leading-snug font-semibold text-ink">{t(what)}</dt>
              <dd className="text-[15px] leading-snug text-pretty text-sub">{t(how, NUMBERS)}</dd>
            </div>
          ))}
        </dl>
        <label className="relative mt-4 flex min-h-[52px] items-center justify-between gap-3 rounded-[24px] bg-cell px-4 text-[17px]">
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
