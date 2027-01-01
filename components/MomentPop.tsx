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
      className="moment-pop pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+13vh)] z-30 flex flex-col items-center px-6 text-center text-white low:max-lg:top-[calc(var(--safe-top)+3.5rem)] lg:top-[15vh] lg:left-[392px]"
    >
      {moment.kind === "newYear" ? (
        <>
          <p className="hit-points board text-[112px] leading-[0.9]">
            {NEW_YEAR}
          </p>
          <p className="hit-points mt-2 board text-[38px] leading-[0.9] text-balance">
            {home ? <Flag country={home} /> : null} {t("Happy new year!")}
          </p>
        </>
      ) : moment.kind === "crown" ? (
        <>
          {/* Side by side where the clock leaves little room. */}
          <span className="flex flex-col items-center low:max-lg:flex-row low:max-lg:gap-2">
            <Crown
              aria-hidden="true"
              className="moment-crown h-14 w-14 fill-[#ffcf4a] text-[#ffcf4a] max-lg:-mb-1 max-lg:h-12 max-lg:w-12 low:max-lg:mb-0 low:max-lg:h-10 low:max-lg:w-10"
              strokeWidth={1.5}
            />
            <span className="hit-points mt-1 text-[64px] leading-none max-lg:mt-0 max-lg:text-[58px] low:max-lg:text-[48px]">
              <Flag country={moment.country} />
            </span>
          </span>
          <p className="hit-points mt-3 board text-[42px] leading-[0.9] text-balance max-lg:mt-2 max-lg:text-[40px] low:max-lg:mt-1.5 low:max-lg:text-[33px]">
            {moment.isTakenFromHome
              ? t("{country} took your crown", { country: moment.country.name })
              : t("{country} takes the crown", { country: moment.country.name })}
          </p>
        </>
      ) : (
        <>
          <Timer aria-hidden="true" className="moment-crown h-14 w-14 low:max-lg:h-9 low:max-lg:w-9" strokeWidth={2.2} />
          <p className="hit-points mt-2 board text-[58px] leading-none low:max-lg:mt-1 low:max-lg:text-[44px]">
            {t("Last minute!")}
          </p>
          {home ? (
            <p className="hit-points mt-3 text-[19px] leading-tight font-bold text-balance low:max-lg:mt-1.5 low:max-lg:text-[16px]">
              {goalFor(t, home, homePoints, top)}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
