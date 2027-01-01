"use client";

import { memo, useState } from "react";
import { Check } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { NicknameForm } from "@/components/NicknameForm";
import { OldNames } from "@/components/OldNames";
import { levelOf, RankMedal } from "@/components/RankMedal";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import type { CountryDefinition } from "@/data/countries";
import { nextRankOf, rankOf, RANKS, readCareer } from "@/lib/career";
import { MISSIONS, readMissions } from "@/lib/missions";
import { cn } from "@/lib/utils";

/** Their medal, what it takes to the next one, and all there is to earn. */
function CareerCard() {
  const t = useT();
  const [{ attacks, days }] = useState(readCareer);
  const rank = rankOf(attacks);
  const next = nextRankOf(attacks);
  const part = next ? (attacks - rank.from) / (next.from - rank.from) : 1;
  const level = levelOf(rank.title);
  return (
    <div className="rounded-[18px] bg-cell p-4">
      <div className="flex items-center gap-3.5">
        <RankMedal level={level} className="h-14 w-[51px]" />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block truncate board leading-none text-ink",
              // A Greek colonel takes twice the room of an English one.
              t(rank.title).length > 11
                ? "text-[24px] max-[350px]:text-[18px]"
                : "text-[28px] max-[350px]:text-[23px]",
            )}
          >
            {t(rank.title)}
          </span>
          <span className="block text-[13px] leading-snug text-sub tabular-nums">
            {t("{n} attack|{n} attacks", { n: attacks })}
            {days > 1 ? ` · ${t("{n} day in a row|{n} days in a row", { n: days })}` : null}
          </span>
        </span>
        {next ? (
          <span className="shrink-0 text-end text-[13px] leading-snug text-sub tabular-nums">
            {t(next.title)}
            <span className="block">{t("{n} to go", { n: next.from - attacks })}</span>
          </span>
        ) : null}
      </div>
      <span className="mt-3.5 block h-2 overflow-hidden rounded-full bg-fill-strong">
        <span
          className="hit-bar block h-full w-full origin-left rtl:origin-right rounded-full bg-gold"
          style={{ transform: `scaleX(${Math.max(0.03, part)})` }}
        />
      </span>
      <span aria-hidden="true" className="mt-3.5 flex justify-between">
        {RANKS.map(({ title }, i) => (
          <RankMedal key={title} level={i} isLocked={i > level} className="h-8 w-[29px]" />
        ))}
      </span>
    </div>
  );
}

/** What there is to do today. */
function MissionCard() {
  const t = useT();
  const [{ progress, goals, done, stars }] = useState(readMissions);
  return (
    <section className="rounded-[18px] bg-cell p-4">
      <h3 className="flex items-baseline justify-between board text-[25px] leading-none text-ink">
        {t("Missions for today")}
        <span className="text-[15px] font-semibold text-sub tabular-nums">
          {stars > 0 ? `⭐ ${stars}` : `${done}/${MISSIONS.length}`}
        </span>
      </h3>
      <ul className="mt-2.5 space-y-2.5">
        {MISSIONS.map(({ id, label }) => {
          const goal = goals[id];
          const isDone = progress[id] >= goal;
          return (
            <li key={id} className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                  isDone ? "bg-live text-white" : "bg-fill-strong",
                )}
              >
                {isDone ? <Check className="h-4 w-4" strokeWidth={3} aria-label={t("Done")} /> : null}
              </span>
              <span className={cn("min-w-0 flex-1 text-[15px] leading-snug", isDone ? "text-sub" : "text-ink")}>
                {t(label, { n: goal })}
              </span>
              {goal > 1 ? (
                <span className="shrink-0 text-[15px] text-sub tabular-nums">
                  {Math.min(progress[id], goal)}/{goal}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[13px] leading-snug text-sub">
        {t("Do all three for a star. Then harder ones come.")}
      </p>
    </section>
  );
}

/** Everything about the visitor in one place: name, side, day or night. */
function ProfileSheetComponent({
  open,
  nickname,
  home,
  origin,
  isDark,
  onClose,
  onClaim,
  onSaved,
  onPickCountry,
  onGoBack,
  onToggleTheme,
}: {
  open: boolean;
  nickname: string | null;
  home: CountryDefinition | null;
  /** Where they really are, when they fight for another country. */
  origin: CountryDefinition | null;
  isDark: boolean;
  onClose: () => void;
  onClaim: (name: string) => Promise<string | null>;
  onSaved: () => void;
  onPickCountry: () => void;
  onGoBack: () => void;
  onToggleTheme: () => void;
}) {
  const t = useT();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={t("You")}
      header={
        <SheetTitle
          title={nickname ?? t("You")}
          isName={nickname !== null}
          subtitle={nickname ? t("Everyone sees this") : t("Pick a nickname to play")}
        />
      }
    >
      <SheetBody className="space-y-2.5 pt-1 pb-6">
        <NicknameForm
          key={nickname}
          id="profile-nickname"
          current={nickname}
          action={t("Save")}
          onClaim={onClaim}
          onDone={onSaved}
        />
        <div className="rounded-[18px] bg-cell p-4">
          <div className="flex items-center gap-3.5">
            <span className="text-[38px] leading-none">
              <Flag country={home} isLarge />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-sub">{t("You fight for")}</span>
              <span className="block text-[17px] leading-tight text-balance break-words hyphens-auto font-semibold text-ink">
                {home?.name ?? t("Nobody yet")}
              </span>
            </span>
            <button
              type="button"
              onClick={onPickCountry}
              className="press h-11 shrink-0 rounded-full bg-ink px-5 text-[15px] font-bold text-page"
            >
              {t("Change")}
            </button>
          </div>
          {origin ? (
            <>
              <p className="pt-3 text-[15px] leading-snug text-pretty text-sub">
                {t.rich("You are in {flag} {country}. Everyone sees that too.", {
                  flag: <Flag country={origin} />,
                  country: origin.name,
                })}
              </p>
              <button
                type="button"
                onClick={onGoBack}
                className="press mt-3 h-11 w-full rounded-full bg-fill px-4 text-[15px] font-semibold text-ink"
              >
                {t("Fight for {country} again", { country: origin.name })}
              </button>
            </>
          ) : null}
        </div>
        {open && nickname ? <CareerCard /> : null}
        {open && nickname ? <MissionCard /> : null}
        {open && nickname ? (
          <OldNames
            key={`old-${nickname}`}
            url="/api/nickname?names=1"
            note={t("Everyone can see these.")}
          />
        ) : null}
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          onClick={onToggleTheme}
          className="flex h-14 w-full cursor-pointer items-center justify-between rounded-[18px] bg-cell px-4 text-[17px] text-ink"
        >
          {t("Dark mode")}
          <span
            aria-hidden="true"
            className={cn(
              "flex h-[31px] w-[51px] items-center rounded-full p-0.5",
              isDark ? "justify-end bg-live" : "bg-fill-strong",
            )}
          >
            <span className="h-[27px] w-[27px] rounded-full bg-white shadow-sm" />
          </span>
        </button>
      </SheetBody>
    </Sheet>
  );
}

export const ProfileSheet = memo(ProfileSheetComponent);
export default ProfileSheet;
