import { useT } from "@/components/LanguageProvider";
import { ANSWER_SIGN, ANSWER_TITLE } from "@/lib/boost";
import { readCry } from "@/lib/cries";
import { ANSWER_PREFIX, isReadyAnswer } from "@/lib/readyAnswers";

/** What somebody wrote. An answer to the question keeps its title apart, or loses it where room is short. */
export function ChatText({ body, isShort = false }: { body: string; isShort?: boolean }) {
  const t = useT();
  if (!body.startsWith(ANSWER_PREFIX)) return readCry(t, body) ?? body;
  const said = body.slice(ANSWER_PREFIX.length);
  const answer = isReadyAnswer(said) ? t(said) : said;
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
