import { CHAT_NAME_MAX_LENGTH, CHAT_NAME_MIN_LENGTH } from "@/lib/chatLimits";
import { NOTE_MAX_LENGTH, NOTE_MIN_LENGTH } from "@/lib/complaints";
import { isRudeName } from "@/lib/maskName";

export type ChatRejection = "empty" | "link" | "language" | "spam";

export const CHAT_REJECTION_TEXT: Record<ChatRejection, string> = {
  empty: "Say something first.",
  link: "No links or wallet addresses here. Keeps the scammers bored.",
  language: "Roast the AI, not people. Try rewording that.",
  spam: "That looks like spam. Try using actual words.",
};

const LEET: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t",
  "@": "a", "$": "s", "!": "i",
};

/** Lowercases, strips accents and undoes common character swaps. */
function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/[013457@$!]/g, (char) => LEET[char] ?? char);
}

const TLDS =
  "com|net|org|io|xyz|app|fun|gg|dev|site|online|shop|store|info|biz|link|click|finance|exchange|claims?|sol|eth|website|foundation";
// These are also ordinary words, so they only count when glued to the dot.
const WORDY_TLDS =
  "me|co|ai|live|top|vip|pro|cash|money|ru|cn|tr|tk|ly|sh|to|cc|ws|club|world|lol|wtf|best|space|page|art|market|trade|network";
const bothCases = (list: string) => `${list}|${list.toUpperCase()}`;

const LINK_PATTERNS = [
  /https?:|www\.|:\/\//i,
  // Case-sensitive on purpose: "Yes.Me too" is a sentence, "yes.me" is a link.
  new RegExp(`[a-zA-Z0-9-]\\s?\\.\\s?(?:${bothCases(TLDS)})(?![a-zA-Z])`),
  new RegExp(`[a-zA-Z0-9-]\\.(?:${bothCases(WORDY_TLDS)})(?![a-zA-Z])`),
  new RegExp(
    `[a-z0-9-]\\s*(?:\\(|\\[|\\{)?\\s*(?:\\bdot\\b|\\bnokta\\b)\\s*(?:\\)|\\]|\\})?\\s*(?:${TLDS}|${WORDY_TLDS})\\b`,
    "i",
  ),
  /[a-z0-9-]\s*[([{]\s*\.\s*[)\]}]\s*[a-z]{2,}/i,
  /\b0x[a-f0-9]{16,}\b/i,
  // Solana-style base58 address or key
  /[1-9A-HJ-NP-Za-km-z]{32,}/,
];

// Matched as whole words (plus a simple plural), so innocent words that merely
// contain one are not blocked. A basic net: reports and moderation do the rest.
const BLOCKED_WORDS = new Set([
  "nigger", "nigga", "faggot", "fag", "kike", "spic", "chink", "gook",
  "wetback", "tranny", "retard", "raghead", "towelhead", "coon", "dyke",
  "paki", "kys", "rape", "rapist", "nazi", "hitler", "heil", "pedo",
  "cunt", "whore", "slut",
  "orospu", "orospucocugu", "oc", "pic", "ibne", "amk", "amina", "aminakoyim",
  "siktir", "sikeyim", "sikerim", "yarrak", "kahpe", "gavat", "pezevenk",
]);
const BLOCKED_PHRASES = [
  "kill yourself", "kill urself", "hang yourself", "gas the", "heil hitler",
  "kendini oldur", "orospu cocugu", "amina koy",
];
// Everyday English or initialisms that collide with the Turkish entries.
const ALLOWED_RAW = new Set(["pic", "pics", "oc", "ocs"]);

function hasBlockedLanguage(text: string): boolean {
  const clean = normalize(text);
  if (BLOCKED_PHRASES.some((phrase) => clean.includes(phrase))) return true;

  // "n i g g e r" and "f.a.g": glue runs of single letters back together.
  const glued = clean.replace(
    /(?<![a-z])(?:[a-z][\s.\-_*]+){2,}[a-z](?![a-z])/g,
    (run) => run.replace(/[^a-z]/g, ""),
  );
  for (const word of `${clean} ${glued}`.split(/[^a-z]+/)) {
    if (!word || ALLOWED_RAW.has(word)) continue;
    const squeezed = word.replace(/(.)\1{2,}/g, "$1$1");
    const single = word.replace(/(.)\1+/g, "$1");
    for (const form of [word, squeezed, single]) {
      if (BLOCKED_WORDS.has(form) || BLOCKED_WORDS.has(form.replace(/s$/, ""))) {
        return true;
      }
    }
  }
  return false;
}

/** Removes control, zero-width and direction-override characters. */
export function cleanChatText(raw: string, maxLength: number): string {
  const cleaned = raw
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/[\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u00AD]/g, "")
    // Cap stacked combining marks ("zalgo" text)
    .replace(/(\p{M}{2})\p{M}+/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(cleaned).slice(0, maxLength).join("").trim();
}

export function checkChatText(text: string): ChatRejection | null {
  if (!text) return "empty";
  if (LINK_PATTERNS.some((pattern) => pattern.test(text.normalize("NFKC")))) {
    return "link";
  }
  if (hasBlockedLanguage(text)) return "language";
  if (/(.)\1{14,}/u.test(text)) return "spam";
  return null;
}

const RESERVED_NAMES =
  /admin|moderator|\bmod\b|official|support|anthropic|claude|misanthropic/;

/** The clean nickname, or why the visitor has to pick another. */
export function checkChatName(
  raw: string,
): { name: string } | { error: string } {
  const name = cleanChatText(raw, CHAT_NAME_MAX_LENGTH);
  const rejection = checkChatText(name);
  if (rejection === "language" || isRudeName(name)) {
    return { error: "That nickname is too rude. Change it and try again." };
  }
  if (
    rejection ||
    Array.from(name).length < CHAT_NAME_MIN_LENGTH ||
    !/[\p{L}\p{N}]/u.test(name) ||
    RESERVED_NAMES.test(normalize(name))
  ) {
    return { error: "That nickname won't work. Try another." };
  }
  return { name };
}

// Complaints have no reason to contain an address, so any word.word counts,
// and so do invites that leave the dot out.
const NOTE_LINK_PATTERNS = [
  /[\p{L}\p{N}-]{2,}\s?[.․。·•]\s?\p{L}{2,}\s?\/|[\p{L}\p{N}-]{2,}[.․。·•]\p{L}{2,}/u,
  /\b(?:https?|www)\b/i,
  /\b(?:pump\s*fun|t\s*me|discord\s*gg|bit\s*ly|dexscreener)\b/i,
  /[\p{L}\p{N}]\/[\p{L}\p{N}]{3,}\//u,
];

// Scripts that are written without spaces, so word counting means nothing.
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Khmer}\p{Script=Lao}\p{Script=Myanmar}]/u;
const KEYBOARD_RUNS =
  /asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert[yz]u|rtyu|tyui|yuiop|zxcv|xcvb|cvbn|vbnm|fdsa|rewq|vcxz/;

/** True for keyboard mashing and filler, in any language. */
function isGibberish(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  const visible = text.replace(/\s/g, "");
  if (letters.length < 6 && !UNSPACED.test(text)) return true;
  if (letters.length < Array.from(visible).length * 0.6) return true;
  if (/(\p{L})\1{3,}/iu.test(text)) return true;
  if (UNSPACED.test(text)) return new Set(letters).size < 4;

  const words = text.toLowerCase().match(/[\p{L}\p{N}'’]+/gu) ?? [];
  if (words.length < 2 || new Set(words).size < 2) return true;
  if (words.length >= 4 && new Set(words).size <= words.length / 3) return true;

  // Vowel checks only make sense for the Latin alphabet.
  const latin = words
    .map((word) => normalize(word).replace(/[^a-z]/g, ""))
    .filter((word) => word.length >= 4);
  const mashed = latin.filter(
    (word) =>
      !/[aeiouy]/.test(word) ||
      /[^aeiouy]{6,}/.test(word) ||
      word.length > 24 ||
      KEYBOARD_RUNS.test(word),
  );
  return mashed.length > 0 && mashed.length >= latin.length / 3;
}

/** Validates a visitor's own reason: the clean text, or what is wrong with it. */
export function checkComplaintNote(
  raw: string,
): { note: string } | { error: string } {
  const note = cleanChatText(raw, 1_000);
  const length = Array.from(note).length;
  if (length < NOTE_MIN_LENGTH && !UNSPACED.test(note)) {
    return { error: "Tell us a bit more. We'll ignore it properly." };
  }
  if (length > NOTE_MAX_LENGTH) {
    return { error: `Keep it under ${NOTE_MAX_LENGTH} characters.` };
  }
  if (/@\w|(?:\d[\s().-]?){7,}/.test(note)) {
    return { error: "No handles, emails or phone numbers." };
  }
  if (NOTE_LINK_PATTERNS.some((pattern) => pattern.test(note.normalize("NFKC")))) {
    return { error: "No links in complaints." };
  }
  const rejection = checkChatText(note);
  if (rejection) return { error: CHAT_REJECTION_TEXT[rejection] };
  if (isGibberish(note)) {
    return { error: "That's not a real complaint. Use actual words." };
  }
  return { note };
}
