"use client";

import { memo, type ReactNode } from "react";
import { ArrowLeftRight, ChevronDown, Pencil } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { AttackTicker } from "@/components/AttackFeed";
import { BrandLogo } from "@/components/BrandLogo";
import { CooldownText } from "@/components/CooldownText";
import { Flag } from "@/components/Flag";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { TopCountries } from "@/components/TopCountries";
import { XLogo } from "@/components/XLogo";
import type { CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import type { AttackStream } from "@/lib/attackStream";
import { COIN_TICKER } from "@/lib/brand";
import { COMPLAINT_SAVES_SECONDS } from "@/lib/complaints";
import { HOLDER_COOLDOWN_SECONDS, HOLDER_MIN_USD } from "@/lib/holder";
import type { Translate } from "@/lib/languages/translate";
import type { RoundWinner } from "@/lib/rounds";
import { cn } from "@/lib/utils";
import { ATTACK_POINTS, type Attack } from "@/lib/war";

/** Who you are, plainly a button: what it holds, and a sign that it changes. */
function ProfileButton({
  label,
  action,
  icon,
  onClick,
  children,
}: {
  label: string;
  action: string;
  icon: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={action}
      className="press surface pointer-events-auto flex h-[50px] min-w-0 flex-1 items-center gap-2 rounded-full pr-1.5 pl-4 text-left short:h-11 short:pr-1 lg:bg-fill! lg:shadow-none!"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] leading-tight text-sub short:hidden">
          {label}
        </span>
        <span className="block truncate text-[15px] leading-tight font-semibold text-ink">
          {children}
        </span>
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-fill text-ink">
        {icon}
      </span>
    </button>
  );
}

/** What pressing the button is good for, as the race stands. */
function goalFor(
  t: Translate,
  home: CountryDefinition,
  points: number,
  top: readonly RankedCountryItem[],
): string {
  const rival = top.find(({ country }) => country.code !== home.code)?.votes ?? 0;
  if (points === 0) {
    return t("+{points} points for {country}", { points: ATTACK_POINTS, country: home.name });
  }
  if (points > rival) {
    return t("{country} is winning. Keep it there.", { country: home.name });
  }
  return t("{n} point to take the lead|{n} points to take the lead", {
    n: rival - points + 1,
  });
}

/** Who is winning, who won before, the last hits, and the button that matters. */
function WarBarComponent({
  attacks,
  attackStream,
  chat,
  isLoading,
  nextAttackAt,
  nextComplaintAt,
  nickname,
  home,
  origin,
  homePoints,
  isLocating,
  target,
  top,
  winners,
  roundEndsAt,
  isHolder,
  isBusy,
  isCovered,
  onShowProfile,
  onPickCountry,
  onShowPlayer,
  onPickTarget,
  onAttack,
  onComplain,
  onCallBackup,
  onOpenRanking,
  onOpenWinners,
  onHolderClick,
}: {
  attacks: readonly Attack[];
  attackStream: AttackStream;
  /** The way into the chat, with new messages popping up. */
  chat: ReactNode;
  isLoading: boolean;
  nextAttackAt: string | null;
  nextComplaintAt: string | null;
  nickname: string | null;
  /** The country this visitor fights for. */
  home: CountryDefinition | null;
  /** Where they really are, when that is another country. */
  origin: CountryDefinition | null;
  homePoints: number;
  isLocating: boolean;
  target: CountryDefinition | null;
  /** The best few with points; empty while a round is fresh. */
  top: readonly RankedCountryItem[];
  /** Newest first. */
  winners: readonly RoundWinner[];
  roundEndsAt: string | null;
  isHolder: boolean;
  isBusy: boolean;
  /** A page or a country card takes this place. */
  isCovered: boolean;
  onShowProfile: () => void;
  onPickCountry: () => void;
  onShowPlayer: (player: ShownPlayer | null) => void;
  onPickTarget: () => void;
  onAttack: (target: CountryDefinition) => void;
  onComplain: () => void;
  onCallBackup: () => void;
  onOpenRanking: () => void;
  onOpenWinners: () => void;
  onHolderClick: () => void;
}) {
  const t = useT();
  return (
    <section
      aria-label={t("War")}
      className={cn(
        "chrome pointer-events-none fixed inset-x-0 bottom-[calc(var(--safe-bottom)*0.6+5.25rem)] z-10 mx-auto flex max-w-[26rem] flex-col gap-2 px-4",
        "lg:top-[92px] lg:right-auto lg:bottom-[6.5rem] lg:left-6 lg:mx-0 lg:w-[360px] lg:max-w-none lg:px-0",
        // Not just see-through: unseen buttons would still take the taps.
        isCovered && "invisible opacity-0",
      )}
    >
      <div
        aria-hidden="true"
        className="war-fade absolute -inset-x-[50vw] -top-8 -bottom-40 -z-10 lg:hidden"
      />
      <div className="short:absolute short:top-0 short:left-4 lg:relative lg:order-last">{chat}</div>
      <div className="flex min-h-0 flex-col gap-2 lg:flex-1 lg:rounded-[30px] lg:bg-panel lg:p-2 lg:shadow-(--float)">
        <TopCountries
          entries={top}
          winners={winners}
          endsAt={roundEndsAt}
          isLoading={isLoading}
          onOpen={onOpenRanking}
          onOpenWinners={onOpenWinners}
        />
        <div className="h-[42px] shrink-0 px-3 short:hidden max-lg:[@media(max-height:640px)]:hidden lg:h-auto lg:min-h-0 lg:flex-1 lg:border-t lg:border-line lg:pt-2">
          <AttackTicker
            attacks={attacks}
            winners={winners}
            roundEndsAt={roundEndsAt}
            stream={attackStream}
            onShowPlayer={onShowPlayer}
          />
        </div>
        {home && nextAttackAt ? (
          // The countdown stays where the button was, and pressing it does
          // nothing: whoever wants to attack must never land somewhere else.
          <div className="surface pointer-events-auto flex h-14 shrink-0 items-center gap-2 rounded-full pr-1.5 pl-5 max-[350px]:pl-4 lg:bg-fill! lg:shadow-none!">
            <span className="min-w-0 flex-1 truncate text-[13px] leading-tight text-sub tabular-nums">
              {t("Attack in")}{" "}
              <span className="block text-[19px] leading-tight font-bold text-ink">
                <CooldownText endsAt={nextAttackAt} />
              </span>
            </span>
            {isHolder ? null : (
              <button
                type="button"
                onClick={onHolderClick}
                aria-label={t("Hold ${usd} of {coin} and attack every {seconds} seconds", { usd: HOLDER_MIN_USD, coin: COIN_TICKER, seconds: HOLDER_COOLDOWN_SECONDS })}
                className="press flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-fill pr-3 pl-1 text-[15px] font-semibold text-ink tabular-nums max-[350px]:pr-1"
              >
                <BrandLogo size={32} className="rounded-full" />
                <span className="max-[350px]:hidden">{HOLDER_COOLDOWN_SECONDS}s</span>
              </button>
            )}
            {nextComplaintAt || isHolder ? (
              <button
                type="button"
                onClick={onCallBackup}
                aria-label={t("Call for backup on X")}
                className="press flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-[15px] font-semibold text-panel"
              >
                <XLogo className="h-4 w-4" />
                {isHolder ? (
                  <>
                    <span className="max-[350px]:hidden">{t("Call for backup")}</span>
                    <span className="min-[351px]:hidden">{t("Backup")}</span>
                  </>
                ) : (
                  t("Backup")
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplain}
                aria-label={t("Complain and attack {seconds} seconds sooner", { seconds: COMPLAINT_SAVES_SECONDS })}
                className="press flex h-11 shrink-0 items-center rounded-full bg-ink px-4 text-[15px] font-semibold text-panel max-[350px]:px-3 max-[350px]:text-[13px]"
              >
                {t("Complain, −{seconds}s", { seconds: COMPLAINT_SAVES_SECONDS })}
              </button>
            )}
          </div>
        ) : (
          <div className="pointer-events-auto flex h-14 shrink-0 rounded-full bg-accent text-white">
            <button
              type="button"
              disabled={isBusy || isLocating}
              onClick={
                home
                  ? target
                    ? () => onAttack(target)
                    : onPickTarget
                  : onPickCountry
              }
              className="press min-w-0 flex-1 truncate rounded-full pr-2 pl-5 text-[19px] font-bold tracking-[-0.01em]"
            >
              {home && target ? (
                <>
                  <span className="block truncate leading-tight">
                    {isBusy ? (
                      t("Attacking")
                    ) : (
                      t.rich("Attack {flag} {country}", {
                        flag: <Flag country={target} />,
                        country: target.name,
                      })
                    )}
                  </span>
                  <span className="block truncate text-[13px] leading-tight font-medium tracking-normal">
                    {goalFor(t, home, homePoints, top)}
                  </span>
                </>
              ) : home ? (
                t("Pick who to attack")
              ) : isLocating ? (
                t("Finding your country")
              ) : (
                t("Pick your country")
              )}
            </button>
            {home && target ? (
              <button
                type="button"
                onClick={onPickTarget}
                aria-label={t("Attack another country")}
                className="press flex w-14 shrink-0 items-center justify-center rounded-full"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
                  <ChevronDown className="h-5 w-5" strokeWidth={2.6} />
                </span>
              </button>
            ) : null}
          </div>
        )}
        {home ? (
          <div className="flex shrink-0 gap-2">
            <ProfileButton
              label={t("Nickname")}
              action={nickname ? t("Your profile, {name}", { name: nickname }) : t("Pick a nickname")}
              icon={<Pencil className="h-4 w-4" strokeWidth={2.4} />}
              onClick={onShowProfile}
            >
              {nickname ?? (
                <>
                  <span className="short:hidden">{t("Pick one")}</span>
                  <span className="hidden short:inline">{t("Nickname")}</span>
                </>
              )}
            </ProfileButton>
            <ProfileButton
              label={origin ? t("You are in {country}", { country: origin.name }) : t("You fight for")}
              action={t("Change your country, now {country}", { country: home.name })}
              icon={<ArrowLeftRight className="h-4 w-4" strokeWidth={2.4} />}
              onClick={onPickCountry}
            >
              <Flag country={home} /> {home.name}
            </ProfileButton>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export const WarBar = memo(WarBarComponent);
