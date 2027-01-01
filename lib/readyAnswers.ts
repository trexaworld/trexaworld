/** How an answer to the question stands in the chat: sign, title, colon, answer. */
export const ANSWER_SIGN = "⚡";
export const ANSWER_TITLE = "Anthropic = Misanthropic";

/** Already in the box, so a comment takes no typing. */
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

/** The ready answer somebody left as it was, in their language. */
export const findReadyAnswer = (text: string, t: (answer: ReadyAnswer) => string) =>
  READY_ANSWERS.map((answer) => answer.text).find((answer) => t(answer) === text);

const KEY = "ms_ready_answers_v1";
/** The same answer counts once a day. */
const DAY_MS = 24 * 3_600_000;

function readUsed(): Record<string, number> {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return saved && typeof saved === "object" ? (saved as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Any one they have not used today, so the comments stay mixed. */
export function pickReadyAnswer(): ReadyAnswer | null {
  const used = readUsed();
  const left = READY_ANSWERS.filter(({ text }) => !(Date.now() - (used[text] ?? 0) < DAY_MS));
  return left[Math.floor(Math.random() * left.length)]?.text ?? null;
}

export function markReadyAnswer(text: ReadyAnswer) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...readUsed(), [text]: Date.now() }));
  } catch {
    // Without storage it is offered again, and the server says it was said before.
  }
}
