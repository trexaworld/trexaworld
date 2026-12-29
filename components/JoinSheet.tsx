"use client";

import { memo, useState } from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import type { CountryDefinition } from "@/data/countries";

/** Before fighting for a country they are not in: what everybody will see. */
function JoinSheetComponent({
  country: picked,
  located,
  nickname,
  onClose,
  onJoin,
}: {
  country: CountryDefinition | null;
  /** Where they are connected from. */
  located: CountryDefinition | null;
  nickname: string | null;
  onClose: () => void;
  onJoin: (country: CountryDefinition) => void;
}) {
  const t = useT();
  // Keep showing the country while the sheet slides away.
  const [shown, setShown] = useState(picked);
  if (picked && picked !== shown) setShown(picked);
  if (!shown || !located) return null;

  return (
    <Sheet
      open={picked !== null}
      onClose={onClose}
      label={t("Fight for {country}", { country: shown.name })}
      header={
        <SheetTitle
          title={t("Fight for {country}?", { country: shown.name })}
          subtitle={`${t("Everyone sees that you are in {country}", { country: located.name })}.`}
        />
      }
    >
      <SheetBody className="space-y-2.5 pt-1 pb-6">
        <div className="rounded-[24px] bg-cell p-4">
          <p className="text-[13px] text-sub">{t("You will show up like this")}</p>
          <p className="mt-1 text-[17px] leading-snug font-semibold break-words text-ink">
            <Flag country={shown} /> {nickname ?? t("You")}{" "}
            <span className="font-normal text-sub">
              ({t.rich("from {flag} {country}", {
                flag: <Flag country={located} />,
                country: located.name,
              })})
            </span>
          </p>
        </div>
        <p className="px-4 text-[15px] text-sub">
          {t("You still can't attack {country}.", { country: located.name })}
        </p>
        <button
          type="button"
          onClick={() => onJoin(shown)}
          className="press min-h-[52px] w-full rounded-full bg-accent px-5 text-[17px] font-semibold text-white hover:bg-accent-hover"
        >
          {t("Fight for {country}", { country: shown.name })}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="press min-h-[52px] w-full rounded-full bg-fill px-5 text-[17px] font-semibold text-ink hover:bg-fill-strong"
        >
          {t("Cancel")}
        </button>
      </SheetBody>
    </Sheet>
  );
}

export const JoinSheet = memo(JoinSheetComponent);
export default JoinSheet;
