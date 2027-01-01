import type { MetadataRoute } from "next";

import { LANGUAGES, pathIn } from "@/lib/languages/list";
import { resolveSiteUrl } from "@/lib/siteUrl";

/** The game in every language, so a search finds the one its reader speaks. */
export default function sitemap(): MetadataRoute.Sitemap {
  const site = resolveSiteUrl();
  const addresses = LANGUAGES.map(({ code }) => [code, new URL(pathIn(code), site).href]);
  const languages = { ...Object.fromEntries(addresses), "x-default": new URL("/", site).href };
  return addresses.map(([, url]) => ({ url, alternates: { languages } }));
}
