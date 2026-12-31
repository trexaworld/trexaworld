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
export const ANSWER_PACE_SECONDS = 40;
export const ANSWER_MINUTES = 5;
export const ANSWER_MAX_LENGTH = 120;

/** "asdf" and "......" are no answers; a few Chinese characters can be one. */
export function isRealAnswer(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  const isDense =
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text);
  const different = new Set(letters.map((letter) => letter.toLowerCase())).size;
  return isDense
    ? letters.length >= 4 && different >= 3
    : letters.length >= 10 && different >= 5;
}
