"use client";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { BrandLogo } from "@/components/BrandLogo";
import { getCountryByCode } from "@/data/countries";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";
import {
  
  formatComplaintNumber,
  type ResolvedComplaint,
} from "@/lib/complaints";
import { cn } from "@/lib/utils";

/** Printed paper, so it keeps its own colours in both themes. */
export function CertificateCard({
  complaint,
  animate = false,
}: {
  complaint: ResolvedComplaint;
  animate?: boolean;
}) {
  const t = useT();
  const { country, reason, number, note, name } = complaint;
  const origin = complaint.originCode && getCountryByCode(complaint.originCode);

  return (
    <div className="relative overflow-hidden rounded-[22px] bg-[#FFF9F1] p-5 text-[#211813] sm:p-6">
      <div className="flex items-center gap-2.5">
        <BrandLogo size={34} className="rounded-[10px]" />
        <p className="text-[13px] leading-tight font-semibold">
          {BRAND_NAME}
          <span className="block font-normal text-[#7A6A5F]">
            {t(BRAND_TAGLINE)}
          </span>
        </p>
      </div>

      <p className="mt-6 text-[14px] text-[#7A6A5F]">{t("Complaint")}</p>
      <p className="text-[44px] leading-none font-semibold tracking-[-0.04em] tabular-nums">
        {formatComplaintNumber(number)}
      </p>

      <p className="mt-5 text-[17px] leading-snug font-medium text-balance">
        <Flag country={country} />{" "}
        {name
          ? t("{name} from {country}", { name, country: country.name })
          : t("Someone in {country}", { country: country.name })}
        : {note ? `“${note}”` : t(reason.certificate)}
      </p>
      {origin ? (
        <p className="mt-1.5 text-[13px] text-[#7A6A5F]">
          {t("Really connected from {country}", {
            country: `${origin.flag} ${origin.name}`,
          })}
        </p>
      ) : null}

      <div className="mt-6 flex min-h-16 items-end justify-between gap-3">
        <p className="text-[12px] leading-snug text-[#7A6A5F]">
          {t("Estimated response time:")}
          <span className="block font-medium text-[#211813]">{t("never")}</span>
        </p>
        <p
          className={cn(
            "stamp rounded-lg border-[3px] border-[#C2310F] px-3 py-1 text-[25px] leading-tight font-bold text-[#C2310F]",
            animate && "stamp-in",
          )}
        >
          {t("Ignored")}
        </p>
      </div>
    </div>
  );
}
