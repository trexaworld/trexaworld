import { CHAT_NAME_MAX_LENGTH, CHAT_NAME_MIN_LENGTH } from "@/lib/chatLimits";
import { isHateful, isRudeName } from "@/lib/maskName";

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

/** Sites people complain about here by name. Only the bare name, never a page on it. */
const KNOWN_SITES =
  /(?<![\p{L}\p{N}.@/_-])(?:claude\.ai|claude\.com|anthropic\.com|getmisanthropic\.xyz|openai\.com|character\.ai)(?![\p{L}\p{N}/:@_?#-]|\.[\p{L}\p{N}])/giu;
/** Persian writes it inside words: without it "نمی‌شود" runs together. */
const LOOSE_JOINER = /(?<!\p{Script=Arabic})\u200C|\u200C(?!\p{Script=Arabic})/gu;

/** Removes control, zero-width and direction-override characters. */
export function cleanChatText(raw: string, maxLength: number): string {
  const cleaned = raw
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u00AD]/g, "")
    .replace(LOOSE_JOINER, "")
    // Cap stacked combining marks ("zalgo" text)
    .replace(/(\p{M}{2})\p{M}+/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(cleaned).slice(0, maxLength).join("").trim();
}

export function checkChatText(text: string): ChatRejection | null {
  if (!text) return "empty";
  const plain = text.normalize("NFKC").replace(KNOWN_SITES, " ");
  if (LINK_PATTERNS.some((pattern) => pattern.test(plain))) {
    return "link";
  }
  if (isHateful(text)) return "language";
  if (/(.)\1{14,}/u.test(text)) return "spam";
  return null;
}

const RESERVED_NAMES =
  /admin|moderator|\bmod\b|official|support|anthropic|claude|misanthropic/;

/** The clean nickname, or why the visitor has to pick another. */
export function checkChatName(
  raw: string,
): { name: string } | { error: string } {
  const name = cleanChatText(raw.replace(/\u200C/g, ""), CHAT_NAME_MAX_LENGTH);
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
