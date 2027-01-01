"use client";

import { memo, useEffect, useState, type RefObject } from "react";
import { Crown } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { AmmoIcon } from "@/components/AmmoIcon";
import { Flag } from "@/components/Flag";
import { levelOf, RankMedal } from "@/components/RankMedal";
import { pictureOf } from "@/lib/ammo";
import type { AttackStream, Strike } from "@/lib/attackStream";
import { nextRankOf, rankOf, readCareer } from "@/lib/career";
import { ATTACK_POINTS, HIT_POINTS } from "@/lib/war";

/** As long as the missile flies, see lib/globe.ts. */
const FLIGHT_MS = 1_000;
const SHOWN_MS = 2_300;
/** Whatever was thrown gets its moment before the points cover it. */
const SPLAT_MS = 750;

/** Places in this hour's ranking, before and after. */
export interface Climb {
  /** Nothing yet for a country that had no points. */
  from: number | null;
  to: number;
}

/** What the visitor's own attack was worth, right where it lands. */
function HitPopComponent({
  attackStream,
  climb,
}: {
  attackStream: AttackStream;
  climb: RefObject<Climb | null>;
}) {
  const t = useT();
  const [hit, setHit] = useState<
    (Strike & { id: number; attacks: number; climb: Climb | null }) | null
  >(null);

  useEffect(() => {
    let landing = 0;
    let leaving = 0;
    const stop = attackStream.onStrike((strike) => {
      if (!strike.isOwn) return;
      window.clearTimeout(landing);
      window.clearTimeout(leaving);
      const isPicture = pictureOf(strike.ammo) >= 0;
      landing = window.setTimeout(() => {
        navigator.vibrate?.(30);
        landing = window.setTimeout(
          () => {
            setHit({ ...strike, id: Date.now(), attacks: readCareer().attacks, climb: climb.current });
            leaving = window.setTimeout(() => setHit(null), SHOWN_MS);
          },
          isPicture ? SPLAT_MS : 0,
        );
      }, FLIGHT_MS);
    });
    return () => {
      stop();
      window.clearTimeout(landing);
      window.clearTimeout(leaving);
    };
  }, [attackStream, climb]);

  if (!hit) return null;
  const rank = rankOf(hit.attacks);
  const next = nextRankOf(hit.attacks);
  const part = next ? (hit.attacks - rank.from) / (next.from - rank.from) : 1;
  return (
    <div
      key={hit.id}
      role="status"
      className="hit-pop pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+14vh)] z-30 flex flex-col items-center low:max-lg:top-[calc(var(--safe-top)+3.75rem)] lg:top-[20vh] lg:left-[392px]"
    >
      <p className="hit-points flex items-center gap-3 board text-[96px] leading-none text-white low:max-lg:text-[72px]">
        <span className="text-[48px] low:max-lg:text-[38px]"><Flag country={hit.from} /></span>+{ATTACK_POINTS}
      </p>
      <p className="hit-points mt-2 text-[19px] low:max-lg:mt-1 leading-none font-bold text-white">
        {hit.ammo && hit.ammo !== "rocket" ? (
          <span className="me-1 inline-block text-[34px] align-[-6px]">
            <AmmoIcon ammo={hit.ammo} />
          </span>
        ) : null}
        <Flag country={hit.to} /> <bdi dir="ltr">−{Math.abs(HIT_POINTS)}</bdi>
      </p>
      {hit.climb ? (
        <p
          dir="ltr"
          className="hit-points mt-3 flex items-center gap-2 rounded-full bg-gold px-4 py-1.5 board text-[30px] low:max-lg:mt-2 low:max-lg:text-[26px] leading-none text-black"
          style={{ textShadow: "none" }}
        >
          {hit.climb.to === 1 ? <Crown className="h-5 w-5" aria-hidden="true" /> : null}
          {hit.climb.from ? <span className="opacity-55">#{hit.climb.from} →</span> : null}#
          {hit.climb.to}
        </p>
      ) : (
        // One thing at a time: the way to the next rank waits for a hit without a climb.
        <div className="surface mt-4 w-52 rounded-[20px] px-4 py-3 low:max-lg:mt-2 low:max-lg:py-2 max-lg:[@media(max-height:640px)]:hidden">
          <p className="flex items-center gap-2 text-[13px] leading-none font-semibold text-ink">
            <RankMedal level={levelOf(rank.title)} className="h-6 w-[22px]" />
            <span className="min-w-0 flex-1 truncate py-0.5">{t(rank.title)}</span>
            {next ? <span className="min-w-0 truncate py-0.5 text-sub">{t(next.title)}</span> : null}
          </p>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-fill-strong">
            <span
              className="hit-bar block h-full w-full origin-left rtl:origin-right rounded-full bg-accent"
              style={{ transform: `scaleX(${Math.max(0.04, part)})` }}
            />
          </span>
        </div>
      )}
    </div>
  );
}

export const HitPop = memo(HitPopComponent);
