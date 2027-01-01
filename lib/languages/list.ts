/** Every language of the site, in the order they are offered. English has no prefix. */
export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "de", name: "Deutsch" },
  { code: "es", name: "Español" },
  { code: "pt", name: "Português" },
  { code: "fr", name: "Français" },
  { code: "ru", name: "Русский" },
  { code: "tr", name: "Türkçe" },
  { code: "zh", name: "简体中文" },
  { code: "ja", name: "日本語" },
  { code: "ko", name: "한국어" },
  { code: "it", name: "Italiano" },
  { code: "nl", name: "Nederlands" },
  { code: "pl", name: "Polski" },
  { code: "uk", name: "Українська" },
  { code: "ro", name: "Română" },
  { code: "cs", name: "Čeština" },
  { code: "hu", name: "Magyar" },
  { code: "el", name: "Ελληνικά" },
  { code: "sv", name: "Svenska" },
  { code: "az", name: "Azərbaycanca" },
  { code: "ar", name: "العربية" },
  { code: "fa", name: "فارسی" },
  { code: "ur", name: "اردو" },
  { code: "hi", name: "हिन्दी" },
  { code: "bn", name: "বাংলা" },
  { code: "th", name: "ไทย" },
  { code: "vi", name: "Tiếng Việt" },
  { code: "id", name: "Bahasa Indonesia" },
  { code: "ms", name: "Bahasa Melayu" },
  { code: "fil", name: "Filipino" },
] as const;

/** Written from right to left; the page turns around with them. */
const RIGHT_TO_LEFT = ["ar", "fa", "ur"];

export type Language = (typeof LANGUAGES)[number]["code"];
/** English sentence → the same one in another language. */
export type Messages = Readonly<Record<string, string>>;

export const TRANSLATED = LANGUAGES.map(({ code }) => code).filter(
  (code): code is Exclude<Language, "en"> => code !== "en",
);

export const isTranslated = (code: string): code is Exclude<Language, "en"> =>
  (TRANSLATED as readonly string[]).includes(code);

/**
 * /TR is the same page as /tr. As a 404 of its own it would be kept in the cache,
 * and a cache that ignores capitals would then serve it for both.
 */
export const inLowerCase = (code: string) => code.toLowerCase();

export const LANGUAGE_STORAGE_KEY = "ms_language_v1";

/** The same page in another language. */
export const pathIn = (language: Language, path = "/") =>
  language === "en" ? path : `/${language}${path === "/" ? "" : path}`;

/**
 * Runs before anything is painted. Names the page's language, and sends whoever
 * opens the game in English on to their own: the language they picked, or else the
 * one their phone speaks. Pages of the game are the same for everyone, so they
 * stay in the cache; only the browser knows the reader. Addresses typed by hand,
 * such as /en, /TR or /pt-br, find their language too. Whoever follows a posted
 * link takes its country along: /w/POL-won becomes /tr#w/POL-won.
 */
export const OPEN_IN_LANGUAGE = `(function(){var a=${JSON.stringify(TRANSLATED)},p=location.pathname,m=p.split("/")[1];if(a.indexOf(m)>=0){var d=document.documentElement;d.lang=m;if(${JSON.stringify(RIGHT_TO_LEFT)}.indexOf(m)>=0)d.dir="rtl";return}if(/^\\/[a-z]{2,3}([-_][a-z]+)?\\/?$/i.test(p)){var l=m.toLowerCase().split(/[-_]/)[0];if(l==="tl")l="fil";if(l==="en"){try{localStorage.setItem("${LANGUAGE_STORAGE_KEY}","en")}catch(e){}location.replace("/"+location.search+location.hash);return}if(a.indexOf(l)>=0){location.replace("/"+l+location.search+location.hash);return}}if(p!=="/"&&m!=="w"&&m!=="a")return;var c=null;try{c=localStorage.getItem("${LANGUAGE_STORAGE_KEY}")}catch(e){}if(!c)c=(navigator.language||"en").split("-")[0].toLowerCase();if(c==="tl")c="fil";if(a.indexOf(c)>=0){window.__away=true;location.replace("/"+c+location.search+(m==="w"||m==="a"?"#"+p.slice(1):location.hash))}})()`;
