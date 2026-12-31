import { cloneElement, isValidElement, type ReactNode } from "react";

import type { Language, Messages } from "@/lib/languages/list";
import { formatCompactNumber } from "@/lib/utils";

/** A number called `n` also picks the plural. */
type Values = Readonly<Record<string, string | number>>;

export interface Translate {
  /**
   * The English sentence is the key, so a missing translation shows English.
   * Plurals are written "one|other", as many forms as the language has.
   */
  (english: string, values?: Values): string;
  /** With pieces of the page, such as a flag, in the middle of the sentence. */
  rich: (english: string, values: Readonly<Record<string, ReactNode>>) => ReactNode[];
  language: Language;
}

function pickPlural(text: string, n: unknown, rules: Intl.PluralRules): string {
  const forms = text.split("|");
  if (forms.length === 1 || typeof n !== "number") return forms.at(-1) ?? text;
  const kind = rules.select(n);
  // Arabic has one for two as well; it reads closest to the one for a few.
  const isFew = kind === "few" || kind === "two";
  const index = kind === "one" ? 0 : isFew && forms.length > 2 ? 1 : -1;
  return forms.at(index) ?? text;
}

export function createTranslate(language: Language, messages: Messages): Translate {
  const rules = new Intl.PluralRules(language);
  const find = (english: string, n: unknown) =>
    pickPlural(messages[english] ?? english, n, rules);

  const translate = (english: string, values: Values = {}) =>
    find(english, values.n).replace(/\{(\w+)\}/g, (hole, name: string) => {
      const value = values[name];
      if (value === undefined) return hole;
      return typeof value === "number" ? formatCompactNumber(value) : value;
    });

  const rich: Translate["rich"] = (english, values) =>
    find(english, values.n)
      .split(/(\{\w+\})/)
      .map((part, index) => {
        const value = part.startsWith("{") ? values[part.slice(1, -1)] : part;
        if (isValidElement(value)) return cloneElement(value, { key: index });
        return typeof value === "number" ? formatCompactNumber(value) : value;
      });

  return Object.assign(translate, { rich, language });
}
