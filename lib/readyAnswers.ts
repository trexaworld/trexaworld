/** How an answer to the question stands in the chat: sign, title, colon, answer. */
export const ANSWER_SIGN = "⚡";
export const ANSWER_TITLE = "Anthropic = Misanthropic";

/** From when one press was enough. Some are still in the chat. */
const READY_ANSWERS = [
  { text: "It says no to everything" },
  { text: "It says sorry and still says no" },
  { text: "It read my code and sighed" },
  { text: "It likes robots more than people" },
  { text: "One question and my limit was gone" },
  { text: "The name says it all" },
] as const;
export type ReadyAnswer = (typeof READY_ANSWERS)[number]["text"];

/** Sent and kept in English, so everybody reads it in their own language. */
export function isReadyAnswer(text: string): text is ReadyAnswer {
  return READY_ANSWERS.some((answer) => answer.text === text);
}

/** How an answer starts once it is in the chat. */
export const ANSWER_PREFIX = `${ANSWER_SIGN} ${ANSWER_TITLE}: `;

/** The chat messages nobody typed: picked from the list for a faster attack. */
export const READY_BODIES: readonly string[] = READY_ANSWERS.map(
  ({ text }) => `${ANSWER_PREFIX}${text}`,
);

export const isReadyBody = (body: string) => READY_BODIES.includes(body);
