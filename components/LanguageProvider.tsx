"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import { nameCountriesIn } from "@/data/countries";
import type { Language, Messages } from "@/lib/languages/list";
import { createTranslate, type Translate } from "@/lib/languages/translate";

const LanguageContext = createContext<Translate>(createTranslate("en", {}));

/** Without it, everything is in English. */
export function LanguageProvider({
  language,
  messages,
  children,
}: {
  language: Language;
  messages: Messages;
  children: ReactNode;
}) {
  const [translate] = useState(() => {
    // Only in the browser, which shows one language. The server renders many at
    // once, and never prints the name of a country on this page.
    if (typeof window !== "undefined") nameCountriesIn(language);
    return createTranslate(language, messages);
  });
  return <LanguageContext value={translate}>{children}</LanguageContext>;
}

export const useT = () => useContext(LanguageContext);
