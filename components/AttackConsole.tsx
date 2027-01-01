"use client";

import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, Crosshair, Pencil, Repeat, Space, Zap } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { AmmoIcon } from "@/components/AmmoIcon";
import { CooldownText } from "@/components/CooldownText";
import { Flag } from "@/components/Flag";
import type { CountryDefinition } from "@/data/countries";
import { chooseAmmo, useAmmo } from "@/hooks/useAmmo";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { AMMO, ammoSign } from "@/lib/ammo";
import { useSpaceKey } from "@/hooks/useSpaceKey";
import { useLoadedShot } from "@/hooks/useLoadedShot";
import type { Translate } from "@/lib/languages/translate";
import { cn } from "@/lib/utils";
import { BOOST_PACE_SECONDS } from "@/lib/boost";
import { COOLDOWN_SECONDS } from "@/lib/complaints";
import { ATTACK_POINTS, HIT_POINTS } from "@/lib/war";

/** Further than this from the lead, the next country up is the better goal. */
export const NEAR_LEAD = 5 * (ATTACK_POINTS + HIT_POINTS);

/** Names with more letters take two lines, which have to stay clear of the
    button on the edge of the flag. The others get one, as large as it goes. */
const ONE_LINE = 16;

/** What pressing the button is good for, as the race stands. */
export function goalFor(
  t: Translate,
  home: CountryDefinition,
  points: number,
  top: readonly RankedCountryItem[],
): string {
  const rival = top.find(({ country }) => country.code !== home.code)?.votes ?? 0;
  if (points >= 0 && top.length === 0) return t("The first attack takes first place.");
  if (points === 0) {
    return t("+{points} points for {country}", { points: ATTACK_POINTS, country: home.name });
  }
  if (points > rival) {
    return t("{country} is winning. Keep it there.", { country: home.name });
  }
  // They got there first, so the hour is theirs as it stands.
  const [first, second] = top;
  if (second && first?.country.code === home.code && second.votes === points) {
    return t("Tied for first with {country}", { country: second.country.name });
  }
  // "82 points to go" only tells a newcomer to give up.
  if (rival - points > NEAR_LEAD) {
    const next = top.findLast(({ votes }) => votes > Math.max(0, points));
    return next && next.votes - points <= NEAR_LEAD
      ? t("{n} point behind {country}|{n} points behind {country}", {
          n: next.votes - points,
          country: next.country.name,
        })
      : t("+{points} points for {country}", { points: ATTACK_POINTS, country: home.name });
  }
  return t("{n} point to take the lead|{n} points to take the lead", {
    n: rival - points + 1,
  });
}

/** Why it is worth waiting for the next one, in few words. */
function waitingFor(
  t: Translate,
  home: CountryDefinition,
  points: number,
  top: readonly RankedCountryItem[],
): string {
  const rival = top.find(({ country }) => country.code !== home.code)?.votes ?? 0;
  return points > rival
    ? t("Winning by {n} point|Winning by {n} points", { n: points - rival })
    : goalFor(t, home, points, top);
}

/** Fills up while the next attack loads. The browser moves it, not React. */
function Reload({ endsAt }: { endsAt: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  // Somebody who comes back halfway sees only the rest of the way.
  const [startsAt] = useState(() => Date.now());
  useEffect(() => {
    const left = Date.parse(endsAt) - Date.now();
    if (left <= 0) return;
    const whole = Math.max(left, Date.parse(endsAt) - startsAt, COOLDOWN_SECONDS * 1_000);
    const fill = ref.current?.animate(
      [
        { transform: `scaleX(${1 - left / whole})` },
        { transform: "scaleX(1)" },
      ],
      { duration: left, easing: "linear", fill: "forwards" },
    );
    return () => fill?.cancel();
  }, [endsAt, startsAt]);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 origin-left rtl:origin-right bg-accent/45"
      style={{ transform: "scaleX(0)" }}
    />
  );
}

/** One half of the card: a flag as large as it goes, and whose it is. */
function Side({
  country,
  name,
  note,
  isRight = false,
  label,
  onClick,
}: {
  country: CountryDefinition | null;
  name: string;
  note: ReactNode;
  isRight?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn("duel-side cursor-pointer", isRight ? "text-end" : "text-start")}
    >
      {country ? (
        <span key={country.code} aria-hidden="true" className="duel-flag">
          <Flag country={country} isLarge />
        </span>
      ) : (
        <Crosshair
          aria-hidden="true"
          className="absolute top-3 right-4 h-9 w-9 text-ink short:hidden"
          strokeWidth={2.4}
        />
      )}
      <span aria-hidden="true" className="duel-shade" />
      <span
        className={cn(
          "@container absolute inset-x-0 bottom-0 pb-2 short:pb-1",
          isRight ? "pe-3.5 ps-3" : "pe-7 ps-3.5",
        )}
      >
        <span
          data-long={name.length > ONE_LINE || undefined}
          style={{ "--letters": name.length > ONE_LINE ? Math.max(...name.split(/[\s-]+/).map((word) => word.length)) : name.length } as CSSProperties}
          className="duel-name board line-clamp-2 leading-[0.88] break-words"
        >
          {name}
        </span>
        <span
          className={cn(
            "mt-1 flex items-center gap-1 text-[13px] leading-tight font-semibold text-white/80 short:mt-0.5",
            isRight && "justify-end",
          )}
        >
          {note}
        </span>
      </span>
    </button>
  );
}

/** Everything there is to throw, in one row, so nobody has to look for it. */
function AmmoRow() {
  const t = useT();
  const chosen = useAmmo();
  return (
    <div role="radiogroup" aria-label={t("Change what you throw")} className="ammo-row flex flat:hidden">
      {AMMO.map((ammo) => (
        <button
          key={ammo}
          type="button"
          role="radio"
          aria-checked={ammo === chosen}
          aria-label={ammoSign(ammo)}
          onClick={() => chooseAmmo(ammo)}
        >
          <AmmoIcon ammo={ammo} />
        </button>
      ))}
    </div>
  );
}

/** Who fights whom, and the one button that matters. */
function AttackConsoleComponent({
  home,
  origin,
  target,
  nickname,
  homePoints,
  top,
  nextAttackAt,
  isLocating,
  isBusy,
  boostPace,
  boostEndsAt,
  blocked,
  onShowProfile,
  onPickCountry,
  onPickTarget,
  onAttack,
  hitter,
  onHitBack,
  onSpeedUp,
}: {
  /** The country this visitor fights for. */
  home: CountryDefinition | null;
  /** Where they really are, when that is another country. */
  origin: CountryDefinition | null;
  target: CountryDefinition | null;
  nickname: string | null;
  homePoints: number;
  /** The best few with points; empty while a round is fresh. */
  top: readonly RankedCountryItem[];
  nextAttackAt: string | null;
  isLocating: boolean;
  isBusy: boolean;
  /** Seconds between two attacks while they are fast. */
  boostPace: number | null;
  /** When the usual wait is back. */
  boostEndsAt: string | null;
  /** Why this connection may only watch. A press asks again. */
  blocked: string | null;
  onShowProfile: () => void;
  onPickCountry: () => void;
  onPickTarget: () => void;
  onAttack: (target: CountryDefinition) => void;
  /** Whoever hit this side last, unless they are the target already. */
  hitter: CountryDefinition | null;
  onHitBack: (country: CountryDefinition) => void;
  onSpeedUp: () => void;
}) {
  const t = useT();
  const button = useRef<HTMLButtonElement | null>(null);
  useSpaceKey(button);
  const chosen = useAmmo();
  const { isLoaded, isNew, toggle } = useLoadedShot(
    nextAttackAt !== null || isBusy,
    target ? () => onAttack(target) : null,
  );
  return (
    <div className="pointer-events-auto shrink-0">
      {home ? (
        <div dir="ltr" className="duel mb-2" data-hit={isBusy}>
          <Side
            country={home}
            name={home.name}
            label={nickname ? t("Your profile, {name}", { name: nickname }) : t("Pick a nickname")}
            onClick={onShowProfile}
            note={
              <>
                <span className="truncate">
                  {nickname ?? t("Nickname")}
                  {origin ? <> · <Flag country={origin} /></> : null}
                </span>
                <Pencil className="h-3 w-3 shrink-0" strokeWidth={2.6} />
              </>
            }
          />
          {/* On the edge of the flag, so changing sides takes no searching. */}
          <button
            type="button"
            onClick={onPickCountry}
            aria-label={`${t("Pick your country")}: ${home.name}`}
            className="press absolute -top-2 left-2.5 z-10 flex h-7 max-w-[45%] items-center gap-1 rounded-full bg-white px-2.5 text-[13px] leading-none font-bold text-black shadow-md short:-top-3.5 short:h-6 short:text-[12px] flat:-top-5 after:absolute after:-inset-x-2 after:-inset-y-2"
          >
            <Repeat className="h-3.5 w-3.5 shrink-0" strokeWidth={2.8} />
            <span className="truncate leading-tight">{t("Change")}</span>
          </button>
          {/* Only takes aim: the attack is still up to the big button. Before the
              side, which has to be the last one in the card. */}
          {hitter ? (
            <button
              key={hitter.code}
              type="button"
              onClick={() => onHitBack(hitter)}
              aria-label={`${t("Hit back")}: ${hitter.name}`}
              className="hit-back press absolute -top-2 right-2.5 z-10 flex h-7 max-w-[48%] items-center gap-1.5 rounded-full bg-white px-2.5 text-[13px] leading-none font-bold text-black shadow-md short:-top-3.5 short:h-6 short:text-[12px] flat:-top-5 after:absolute after:-inset-x-2 after:-inset-y-2"
            >
              <span className="text-[15px] leading-none"><Flag country={hitter} /></span>
              <span className="truncate leading-tight">{t("Hit back")}</span>
            </button>
          ) : null}
          <Side
            isRight
            country={target}
            name={target?.name ?? t("Target")}
            label={t("Attack another country")}
            onClick={onPickTarget}
            note={
              <>
                <span className="truncate">{target ? t("Target") : t("Pick who to attack")}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
              </>
            }
          />
        </div>
      ) : isLocating ? (
        // Their place is kept, so nothing jumps once the country is known.
        <div aria-hidden="true" className="duel mb-2">
          <span className="duel-side" />
          <span className="duel-side" />
        </div>
      ) : null}
      {home ? <AmmoRow /> : null}
      {home && nextAttackAt ? (
        // The countdown stays where the button was, and a press loads the next
        // shot: whoever wants to attack must never land somewhere else.
        <div data-loaded={isLoaded} className="reload relative mb-[5px] flex h-16 items-center gap-2 overflow-hidden rounded-[18px] bg-cell pe-2 ps-4 short:h-14">
          <Reload endsAt={nextAttackAt} />
          <button
            ref={button}
            type="button"
            aria-keyshortcuts="Space"
            aria-pressed={isLoaded}
            aria-label={t("Tap to load the next one")}
            onClick={toggle}
            className="absolute inset-0 cursor-pointer rounded-[18px]"
          />
          {isLoaded ? (
            <span aria-hidden="true" className="loaded-ammo pointer-events-none relative -ms-1 text-[30px] leading-none">
              <AmmoIcon ammo={chosen} />
            </span>
          ) : isNew ? (
            // An empty place asks to be filled, before anybody reads the line next to it.
            <span
              aria-hidden="true"
              className="empty-slot pointer-events-none relative -ms-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-[13px] border-2 border-dashed border-ink/60 text-[24px] leading-none max-[350px]:h-9 max-[350px]:w-9 max-[350px]:text-[20px]"
            >
              <AmmoIcon ammo={chosen} />
            </span>
          ) : null}
          <span className="pointer-events-none relative min-w-0 flex-1 text-[13px] leading-tight text-sub tabular-nums min-[360px]:flex min-[360px]:flex-col">
            <span className="block min-[360px]:flex min-[360px]:items-baseline min-[360px]:gap-1.5">
              {/* Next to the rocket or its empty place, a narrow phone has no room for these words. */}
              <span className={cn("block min-w-0 truncate", (isNew || isLoaded) && "min-[360px]:max-[389px]:hidden")}>
                {t("Attack in")}
              </span>{" "}
              <span className="board block shrink-0 text-[34px] leading-[0.95] text-ink min-[360px]:text-[31px]">
                <CooldownText endsAt={nextAttackAt} />
              </span>
            </span>
            {/* The smallest phones only have room for the clock. */}
            <span data-goal className="hidden text-[12px] leading-[1.1] font-semibold text-ink min-[360px]:line-clamp-2 [&:lang(th)]:line-clamp-1 min-[390px]:text-[13px]">
              {isLoaded
                ? t("Loaded. Fires at zero.")
                : isNew
                  ? t("Tap to load the next one")
                  : waitingFor(t, home, homePoints, top)}
            </span>
          </span>
          {boostPace ? (
            <span dir="ltr" className="pointer-events-none relative flex shrink-0 flex-col items-end gap-1 pe-2">
              <span
                className="flex items-center gap-1.5 board text-[30px] leading-none text-ink"
              >
                <Zap aria-hidden="true" className="h-5 w-5 fill-current text-gold" strokeWidth={2} />
                <span aria-label={t("Attack every {seconds} seconds", { seconds: boostPace })}>
                  {boostPace}
                  <span className="normal-case">s</span>
                </span>
              </span>
              <span className="text-[12px] leading-none font-semibold text-sub tabular-nums">
                <CooldownText endsAt={boostEndsAt} />
              </span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onSpeedUp}
              className="press relative flex h-12 max-w-[60%] shrink-0 items-center gap-1.5 rounded-[14px] bg-ink px-3 text-[15px] max-[350px]:text-[14px] font-semibold text-panel min-[390px]:px-4"
            >
              <Zap aria-hidden="true" className="h-4 w-4 shrink-0 fill-current" strokeWidth={2} />
              <span className="truncate">{t("Speed up")}</span>
              {/* What it is worth, where short words leave room for it. */}
              <span dir="ltr" className="hidden shrink-0 tabular-nums min-[375px]:inline max-[430px]:[&:is(:lang(az),:lang(el),:lang(hu),:lang(pl),:lang(ro),:lang(ru),:lang(uk))]:hidden">{BOOST_PACE_SECONDS}s</span>
            </button>
          )}
        </div>
      ) : (
        <button
          ref={button}
          type="button"
          aria-keyshortcuts="Space"
          disabled={isBusy || isLocating}
          onClick={
            home ? (target ? () => onAttack(target) : onPickTarget) : onPickCountry
          }
          className="press attack-button ready-in relative block h-16 w-full truncate px-5 text-white short:h-14"
        >
          {home && blocked ? (
            <span className="line-clamp-2 text-[15px] leading-tight font-semibold text-balance whitespace-normal">
              {isBusy ? t("Attacking") : t(blocked)}
            </span>
          ) : home && target ? (
            <>
              <span className="board block truncate pt-0.5 text-[34px] leading-[0.9] short:text-[29px]">
                {isBusy ? t("Attacking") : t("Attack")}
              </span>
              <span className="block truncate text-[13px] leading-tight font-semibold">
                {goalFor(t, home, homePoints, top)}
              </span>
              <span aria-hidden="true" className="space-key">
                <Space className="h-4 w-4" strokeWidth={2.5} />
              </span>
            </>
          ) : (
            <span className="board text-[27px] leading-none">
              {home
                ? t("Pick who to attack")
                : isLocating
                  ? t("Finding your country")
                  : t("Pick your country")}
            </span>
          )}
        </button>
      )}
    </div>
  );
}

export const AttackConsole = memo(AttackConsoleComponent);
