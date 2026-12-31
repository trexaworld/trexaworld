import { Crown, Timer } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { goalFor } from "@/components/AttackConsole";
import { Flag } from "@/components/Flag";
import type { CountryDefinition } from "@/data/countries";
import type { RankedCountryItem } from "@/hooks/useVoteWorld";
import { NEW_YEAR_SHOWN_MS, type WarMoment } from "@/hooks/useWarMoments";
import { NEW_YEAR } from "@/lib/newYear";

/** A new leader or the last minute, big over the globe for a moment. */
export function MomentPop({
  moment,
  home,
  homePoints,
  top,
}: {
  moment: WarMoment;
  home: CountryDefinition | null;
  homePoints: number;
  /** The best few with points. */
  top: readonly RankedCountryItem[];
}) {
  const t = useT();
  return (
    <div
      key={moment.id}
      role="status"
      style={
        moment.kind === "newYear"
          ? { animationDelay: `${NEW_YEAR_SHOWN_MS - 380}ms` }
          : undefined
      }
      className="moment-pop pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+19vh)] z-30 flex flex-col items-center px-6 text-center text-white lg:left-[392px]"
    >
      {moment.kind === "newYear" ? (
        <>
          <p className="hit-points text-[84px] leading-none font-black tracking-[-0.06em]">
            {NEW_YEAR}
          </p>
          <p className="hit-points mt-3 text-[26px] leading-tight font-extrabold tracking-[-0.03em] text-balance">
            {home ? <Flag country={home} /> : null} {t("Happy new year!")}
          </p>
        </>
      ) : moment.kind === "crown" ? (
        <>
          <Crown
            aria-hidden="true"
            className="moment-crown h-14 w-14 fill-[#ffcf4a] text-[#ffcf4a]"
            strokeWidth={1.5}
          />
          <span className="hit-points mt-1 text-[64px] leading-none">
            <Flag country={moment.country} />
          </span>
          <p className="hit-points mt-3 text-[26px] leading-tight font-extrabold tracking-[-0.03em] text-balance">
            {moment.isTakenFromHome
              ? t("{country} took your crown", { country: moment.country.name })
              : t("{country} takes the crown", { country: moment.country.name })}
          </p>
        </>
      ) : (
        <>
          <Timer aria-hidden="true" className="moment-crown h-14 w-14" strokeWidth={2.2} />
          <p className="hit-points mt-2 text-[40px] leading-none font-black tracking-[-0.04em]">
            {t("Last minute!")}
          </p>
          {home ? (
            <p className="hit-points mt-3 text-[19px] leading-tight font-bold text-balance">
              {goalFor(t, home, homePoints, top)}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
