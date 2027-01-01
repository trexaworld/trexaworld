/** What bringing somebody new is worth: a holder's pace for a while. */
export const BOOST_MINUTES = 5;
export const BOOSTS_PER_DAY = 2;
/** So many attacks make somebody a player, and not a second browser. */
export const GUEST_ATTACKS = 5;
/** Says nothing about whose link it is. */
export const INVITE_CODE = /^[a-z0-9]{10}$/;

/** As the server tells the page. Seconds, since a phone's clock may be off. */
export interface Boost {
  secondsLeft: number;
  /** How long they wait between two attacks meanwhile. */
  pace: number;
  /** It started with this very answer. */
  isNew: boolean;
}

/**
 * What answering the question is worth. Everybody can do it right away, so it
 * is a little less than what a holder gets.
 */
export const ANSWER_PACE_SECONDS = 20;
export const ANSWER_MINUTES = 5;
export const ANSWER_MAX_LENGTH = 120;
/** How an answer stands in the chat: sign, title, colon, answer. */
export const ANSWER_SIGN = "⚡";
export const ANSWER_TITLE = "Anthropic = Misanthropic";

/** Nine Latin consonants in a row: one more than in "Angstschweiß", and as many as in "whsnwnwnw". */
const CONSONANT_RUN = /[bcdfghjklmnpqrstvwxzðñþßłđ]{9,}/g;
/** "asdasdasd" says as much as "asd". */
const REPEATED = /([\p{L}\p{M}]{1,3})\1{2,}/giu;

/** Fingers dropped on the keyboard rather than words. */
function isMashed(text: string, letterCount: number): boolean {
  const runs = text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(CONSONANT_RUN) ?? [];
  return runs.join("").length * 3 >= letterCount;
}

/** "asdf", "......" and "no no no no" are no answers; a few Chinese characters can be one. */
export function isRealAnswer(text: string): boolean {
  // Hindi, Bengali and Thai write their vowels as marks on the letter before.
  const letters = text.normalize("NFC").replace(REPEATED, "$1").match(/[\p{L}\p{M}]/gu) ?? [];
  const isDense =
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text);
  const different = new Set(letters.map((letter) => letter.toLowerCase())).size;
  // One word over and over says nothing, and neither does the question itself.
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const said = new Set(words.filter((word) => !/^(?:mis)?anthropic$/.test(word)));
  if (said.size === 0 || (words.length > 3 && said.size * 3 < words.length)) return false;
  return isDense
    ? letters.length >= 4 && different >= 3
    : letters.length >= 10 && different >= 5 && !isMashed(text, letters.length);
}
