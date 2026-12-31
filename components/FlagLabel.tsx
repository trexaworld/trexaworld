import { Flag } from "@/components/Flag";
import type { CountryDefinition } from "@/data/countries";
import { useT } from "@/components/LanguageProvider";

/** What a button does to a country, with its flag. Long names get smaller letters before a second line. */
export function FlagLabel({
  country,
  isAim = false,
}: {
  country: CountryDefinition;
  /** Only picks it, for when nobody can attack yet. */
  isAim?: boolean;
}) {
  const t = useT();
  const { length } = country.name;
  return (
    <span
      className="text-balance [&_.flag]:mx-[0.16em]"
      style={{ fontSize: length > 22 ? 18 : length > 14 ? 21 : undefined }}
    >
      {t.rich(isAim ? "Take aim at {flag} {country}" : "Attack {flag} {country}", {
        flag: <Flag country={country} />,
        country: country.name,
      })}
    </span>
  );
}
