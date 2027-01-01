import { useT } from "@/components/LanguageProvider";
import { readCry } from "@/lib/cries";
import { ANSWER_PREFIX, ANSWER_SIGN, ANSWER_TITLE, isReadyAnswer } from "@/lib/readyAnswers";

/** What somebody wrote, in the direction of their language and not of the page. An answer to the question keeps its title apart, or loses it where room is short. */
export function ChatText({ body, isShort = false }: { body: string; isShort?: boolean }) {
  const t = useT();
  if (!body.startsWith(ANSWER_PREFIX)) return <bdi>{readCry(t, body) ?? body}</bdi>;
  const said = body.slice(ANSWER_PREFIX.length);
  const answer = isReadyAnswer(said) ? t(said) : said;
  if (isShort) return <>{ANSWER_SIGN} <bdi>{answer}</bdi></>;
  return (
    <>
      <span className="block text-[12px] leading-tight font-semibold opacity-65">
        {ANSWER_SIGN} {ANSWER_TITLE}
      </span>
      <bdi>{answer}</bdi>
    </>
  );
}
