"use client";

import { memo } from "react";
import { Crosshair, Crown, Timer } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { titleSize } from "@/components/Sheet";
import type { CountryDefinition } from "@/data/countries";
import type { Translate } from "@/lib/languages/translate";
import { ATTACK_POINTS, HIT_POINTS } from "@/lib/war";
import type { WarNews } from "@/lib/warLink";

const RULES = [
  { icon: Crosshair, text: "Press the orange button. +{points} points for you, −{hit} for them." },
  { icon: Timer, text: "Tap the clock and the next attack fires at zero." },
  { icon: Crown, text: "The country with the most points wins the hour." },
] as const;

/** What the post said that brought them here. */
function newsLine(t: Translate, { country: { name }, kind }: LinkedNews): string {
  if (kind === "won") return t("{country} won the hour", { country: name });
  if (kind === "week") return t("{country} won the week", { country: name });
  if (kind === "backup") return t("{country} needs backup.", { country: name });
  return `${name} · ${t("Rank #{rank}", { rank: "1" })}`;
}

interface LinkedNews {
  country: CountryDefinition;
  kind: WarNews;
}

/** The first thing a visitor sees: whose side they are on, and the whole game. */
function WelcomeFlagComponent({
  country,
  news,
  onDone,
}: {
  country: CountryDefinition;
  /** Of the link they followed, if it was about another country. */
  news: LinkedNews | null;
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
      <div className="mx-auto flex min-h-full max-w-[26rem] flex-col justify-center px-6 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,calc(env(safe-area-inset-bottom)+12px))] low:pt-[max(12px,env(safe-area-inset-top))] low:pb-[max(12px,env(safe-area-inset-bottom))] side:grid side:max-w-[46rem] side:grid-cols-2 side:grid-rows-[1fr_auto] side:content-center side:gap-x-6">
        <div className="self-center text-center side:self-end">
          {news ? (
            <p className="welcome-text mx-auto mb-5 flex w-fit max-w-full items-center gap-2 rounded-full bg-cell py-2 ps-3 pe-4 text-[15px] leading-tight font-semibold text-ink low:mb-2 low:py-1.5 low:text-[13px]">
              <span className="shrink-0 text-[18px] leading-none"><Flag country={news.country} /></span>
              <span className="min-w-0">{newsLine(t, news)}</span>
            </p>
          ) : null}
          <span
            aria-hidden="true"
            className="welcome-flag block text-[min(34vw,19vh)] low:text-[16vh] leading-none"
          >
            <Flag country={country} isLarge />
          </span>
          <span className="welcome-text mt-3 block text-[16px] text-sub low:mt-1.5">
            {t("You are fighting for")}
          </span>
          <div className="@container">
            <h1
              style={{ fontSize: titleSize(country.name) }}
              className="welcome-text board pt-1 [--title:52px] leading-[0.98] text-balance text-ink low:[--title:38px]"
            >
              {country.name}
            </h1>
          </div>
        </div>
        <ol className="welcome-text mt-6 flex flex-col gap-2 low:mt-3 side:col-start-2 side:row-span-2 side:row-start-1 side:mt-0 side:self-center">
          {RULES.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex min-h-[64px] items-center gap-3.5 rounded-[18px] bg-cell px-3.5 py-2 low:py-1.5 low:min-h-[54px]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-fill-strong text-ink">
                <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
              </span>
              <span className="text-[16px] leading-snug text-pretty text-ink low:text-[15px] low:leading-[1.25]">
                {t(text, { points: ATTACK_POINTS, hit: HIT_POINTS })}
              </span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={onDone}
          className="press attack-button sticky bottom-4 mt-5 mb-[5px] block h-16 w-full shrink-0 board text-[34px] leading-none text-white low:mt-3 low:h-14 side:self-start"
        >
          {t("Start")}
        </button>
      </div>
    </div>
  );
}

export const WelcomeFlag = memo(WelcomeFlagComponent);
