import {
  COUNTRIES,
  getCountryByCode,
  type CountryDefinition,
} from "@/data/countries";

/** A link that shows one country's flag when it is posted. */
export function warPath(
  country: CountryDefinition,
  won?: "won" | "week",
): string {
  return `/w/${country.code}${won ? `-${won}` : ""}`;
}

export function parseWarSlug(slug: string) {
  const match = /^([A-Z]{3})(-won|-week)?$/.exec(slug);
  const country = match && getCountryByCode(match[1] ?? "");
  if (!country) return null;
  return {
    country,
    title:
      match[2] === "-week"
        ? `${country.name} won the week`
        : match[2]
          ? `${country.name} won the hour`
          : `${country.name} needs backup`,
  };
}

export function listWarSlugs() {
  return COUNTRIES.flatMap(({ code }) =>
    [code, `${code}-won`, `${code}-week`].map((slug) => ({ slug })),
  );
}
