import { ImageResponse } from "next/og";

import { BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { mascotDataUri } from "@/lib/mascot";
import { parseAskSlug } from "@/lib/ask";
import { isTranslated } from "@/lib/languages/list";
import { getMessages } from "@/lib/languages/messages";
import { createTranslate } from "@/lib/languages/translate";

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

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 70px",
          background: "#D9431F",
          color: "#FFFDFA",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 34 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={mascotDataUri(null)} width={76} height={76} />
          <div style={{ marginLeft: 16 }}>{BRAND_NAME}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 38, opacity: 0.85 }}>{t(link.ask)}</div>
          <div
            style={{
              marginTop: 18,
              fontSize: answer.length > (/[\u3000-\u9fff\uac00-\ud7af]/.test(answer) ? 26 : 60) ? 62 : 80,
              lineHeight: 1.12,
              letterSpacing: -2,
            }}
          >
            {answer}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 28,
            opacity: 0.9,
          }}
        >
          <div>getmisanthropic.xyz</div>
          <div>{`@${X_HANDLE}`}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control":
          "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400",
      },
    },
  );
}
