"use client";

import { memo, useEffect, useState } from "react";

import { CooldownText } from "@/components/CooldownText";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import { XLogo } from "@/components/XLogo";
import {
  complaintAuthorPrefix,
  complaintFeedText, COOLDOWN_HOURS } from "@/lib/complaints";
import type { VoteEvent } from "@/lib/voteStore";

const ROTATE_MS = 5_000;
const MAX_ROTATION = 12;

/** Steps through the latest complaints; a new one restarts from the top. */
function useLatestComplaint(events: readonly VoteEvent[]) {
  const headId = events[0]?.id ?? null;
  const [cycle, setCycle] = useState({ headId, step: 0 });
  const count = Math.min(events.length, MAX_ROTATION);

  useEffect(() => {
    if (count <= 1) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setCycle((prev) => ({
        headId,
        step: prev.headId === headId ? prev.step + 1 : 1,
      }));
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count, headId]);

  const step = cycle.headId === headId ? cycle.step : 0;
  return count > 0 ? events[step % count] : undefined;
}

/** What is happening right now, and the one button that matters. */
function ComplainBarComponent({
  events,
  isLoading,
  canVote,
  nextVoteAt,
  hasCertificate,
  onSelectCountry,
  onComplain,
  onShowCertificate,
}: {
  events: readonly VoteEvent[];
  isLoading: boolean;
  canVote: boolean;
  nextVoteAt: string | null;
  hasCertificate: boolean;
  onSelectCountry: (country: CountryDefinition) => void;
  onComplain: () => void;
  onShowCertificate: () => void;
}) {
  const event = useLatestComplaint(events);
  const country = event ? getCountryByCode(event.countryCode) : undefined;

  return (
    <section
      aria-label="File a complaint"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)*0.6+5.5rem)] z-10 flex flex-col items-center px-5"
    >
      <div className="flex h-14 w-full max-w-[24rem] items-center justify-center text-center">
        {event && country ? (
          <button
            key={event.id}
            type="button"
            onClick={() => onSelectCountry(country)}
            className="press rise-in pointer-events-auto line-clamp-2 max-w-full text-[15px] leading-snug text-balance text-sub"
          >
            {country.flag} {complaintAuthorPrefix(event.name)}{" "}
            <span className="font-semibold text-ink">{country.name}</span>{" "}
            {complaintFeedText(event)}
          </button>
        ) : isLoading ? null : (
          <p className="rise-in text-[15px] leading-snug text-sub">
            <span className="block text-[20px] font-bold tracking-[-0.02em] text-ink">
              Fed up with Anthropic?
            </span>
            Tell us. We promise to ignore it.
          </p>
        )}
      </div>
      {canVote ? (
        <button
          type="button"
          onClick={onComplain}
          className="press pointer-events-auto mt-2 h-[52px] w-full max-w-[24rem] rounded-full bg-accent text-[17px] font-semibold text-white hover:bg-accent-hover"
        >
          File a complaint
        </button>
      ) : (
        <button
          type="button"
          onClick={hasCertificate ? onShowCertificate : onComplain}
          className="press surface pointer-events-auto mt-2 flex h-[52px] w-full max-w-[24rem] items-center justify-center gap-2.5 rounded-full text-[17px] font-semibold text-ink"
        >
          {hasCertificate ? (
            <>
              <XLogo className="h-[18px] w-[18px]" />
              Share my complaint
            </>
          ) : (
            "Look at a country"
          )}
        </button>
      )}
      <p className="mt-2 text-[13px] text-sub tabular-nums">
        {canVote ? (
          `One complaint every ${COOLDOWN_HOURS} hours`
        ) : (
          <>
            You can complain again in <CooldownText endsAt={nextVoteAt} />
          </>
        )}
      </p>
    </section>
  );
}

export const ComplainBar = memo(ComplainBarComponent);
