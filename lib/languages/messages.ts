import "server-only";

import type { Language, Messages } from "@/lib/languages/list";

const LOADERS: Record<Exclude<Language, "en">, () => Promise<{ default: Messages }>> = {
  de: () => import("./de.json"),
  es: () => import("./es.json"),
  pt: () => import("./pt.json"),
  fr: () => import("./fr.json"),
  ru: () => import("./ru.json"),
  tr: () => import("./tr.json"),
  zh: () => import("./zh.json"),
  ja: () => import("./ja.json"),
  ko: () => import("./ko.json"),
  it: () => import("./it.json"),
  nl: () => import("./nl.json"),
  pl: () => import("./pl.json"),
  uk: () => import("./uk.json"),
  ro: () => import("./ro.json"),
  cs: () => import("./cs.json"),
  hu: () => import("./hu.json"),
  el: () => import("./el.json"),
  sv: () => import("./sv.json"),
  az: () => import("./az.json"),
  ar: () => import("./ar.json"),
  fa: () => import("./fa.json"),
  ur: () => import("./ur.json"),
  hi: () => import("./hi.json"),
  bn: () => import("./bn.json"),
  th: () => import("./th.json"),
  vi: () => import("./vi.json"),
  id: () => import("./id.json"),
  ms: () => import("./ms.json"),
  fil: () => import("./fil.json"),
};

export const getMessages = async (language: Exclude<Language, "en">) =>
  (await LOADERS[language]()).default;
