import { ImageResponse } from "next/og";

import { SHARE_CARD } from "@/components/ShareCard";
import { BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { mascotDataUri } from "@/lib/mascot";
import { parseAskSlug } from "@/lib/ask";
import { isTranslated } from "@/lib/languages/list";
import { getMessages } from "@/lib/languages/messages";
import { createTranslate } from "@/lib/languages/translate";

const ANSWER_WIDTH = 660;
const ANSWER_HEIGHT = 400;

/** The biggest letters with which the whole answer still fits beside the mascot. */
function fitAnswer(answer: string, isLatin: boolean): number {
  const widthOf = (text: string) =>
    [...text].reduce(
      (sum, letter) => sum + (/[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(letter) ? 1 : isLatin ? 0.37 : 0.6),
      0,
    );
  for (let size = isLatin ? 160 : 100; size > 40; size -= 4) {
    const room = ANSWER_WIDTH / size;
    let lines = 1;
    let used = 0;
    // Chinese and Japanese break anywhere, the others between words.
    for (const word of answer.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+\s*/g) ?? []) {
      const width = widthOf(word.trimEnd());
      if (width > room) lines = Infinity;
      if (used + width > room) {
        lines += 1;
        used = 0;
      }
      used += widthOf(word);
    }
    if (lines * size * (isLatin ? 0.98 : 1.15) <= (isLatin ? ANSWER_HEIGHT : ANSWER_HEIGHT - 50)) return size;
  }
  return 40;
}

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/ask-card/[slug]">,
) {
  const link = parseAskSlug((await params).slug);
  if (!link) return new Response("Not found", { status: 404 });
  const t = isTranslated(link.language)
    ? createTranslate(link.language, await getMessages(link.language))
    : createTranslate("en", {});
  const answer = t(link.answer, { rank: link.rank });

  // The scoreboard font has the letters of most of Europe; others keep the one they get.
  const isLatin = /^[\u0000-\u017f\u0218-\u021b\u2000-\u206f\u20ac]*$/.test(answer + t(link.ask));
  const fontSize = fitAnswer(answer, isLatin);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#04070C",
          color: "#FFFFFF",
          ...(isLatin ? { fontFamily: "Board" } : {}),
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            background: "radial-gradient(circle at 88% 50%, rgba(238,69,24,0.95) 0%, rgba(214,56,14,0.55) 32%, rgba(4,7,12,0) 62%)",
          }}
        />
        {/* Too big for the picture, and looking straight at whoever asked. */}
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={mascotDataUri(null)} width={700} height={700} style={{ position: "absolute", top: -35, left: 690 }} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 840,
            padding: "50px 0 46px 64px",
          }}
        >
          <div style={{ display: "flex", fontSize: isLatin ? 52 : 38, lineHeight: 1.1, color: "#AEB6C2" }}>
            {`“${t(link.ask)}”`}
          </div>
          <div
            style={{
              display: "flex",
              width: ANSWER_WIDTH,
              fontSize,
              lineHeight: isLatin ? 0.98 : 1.15,
            }}
          >
            {answer}
          </div>
          <div style={{ display: "flex", fontSize: isLatin ? 36 : 28, lineHeight: 1 }}>
            <div>{BRAND_NAME}</div>
            <div style={{ marginLeft: 20, color: "#FF9A7D" }}>{`@${X_HANDLE}`}</div>
          </div>
        </div>
      </div>
    ),
    {
      width: SHARE_CARD.width,
      height: SHARE_CARD.height,
      // Left out for the others, or their numbers and signs would come out in it.
      ...(isLatin ? { fonts: SHARE_CARD.fonts } : {}),
      headers: {
        "Cache-Control":
          "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400",
      },
    },
  );
}
