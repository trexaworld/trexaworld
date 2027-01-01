import {
  COUNTRIES,
  getCountryByCode,
  type CountryDefinition,
} from "@/data/countries";

/** A link that shows one country's flag when it is posted. */
export function warPath(
  country: CountryDefinition,
  news?: "won" | "week" | "lead",
): string {
  return `/w/${country.code}${news ? `-${news}` : ""}`;
}

export type WarNews = "backup" | "won" | "week" | "lead";

const NEWS: Record<string, string> = {
  "": "needs backup",
  "-won": "won the hour",
  "-week": "won the week",
  "-lead": "is in first place",
};

export function parseWarSlug(slug: string) {
  // Typed by hand, it is often in small letters.
  const match = /^([a-z]{3})(-won|-week|-lead)?$/.exec(slug.toLowerCase());
  const country = match && getCountryByCode((match[1] ?? "").toUpperCase());
  if (!country) return null;
  const news = NEWS[match[2] ?? ""] ?? "";
  return { country, news, kind: (match[2]?.slice(1) ?? "backup") as WarNews, needsBackup: !match[2], title: `${country.name} ${news}` };
}

export function listWarSlugs() {
  return COUNTRIES.flatMap(({ code }) =>
    Object.keys(NEWS).map((news) => ({ slug: `${code}${news}` })),
  );
}
