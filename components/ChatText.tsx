import { ANSWER_SIGN, ANSWER_TITLE } from "@/lib/boost";

const PREFIX = `${ANSWER_SIGN} ${ANSWER_TITLE}: `;

/** What somebody wrote. An answer to the question keeps its title apart, or loses it where room is short. */
export function ChatText({ body, isShort = false }: { body: string; isShort?: boolean }) {
  if (!body.startsWith(PREFIX)) return body;
  const answer = body.slice(PREFIX.length);
  if (isShort) return `${ANSWER_SIGN} ${answer}`;
  return (
    <>
      <span className="block text-[12px] leading-tight font-semibold opacity-65">
        {ANSWER_SIGN} {ANSWER_TITLE}
      </span>
      {answer}
    </>
  );
}
