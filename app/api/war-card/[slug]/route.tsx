import { ImageResponse } from "next/og";

import { BOARD, SHARE_CARD, ShareCard } from "@/components/ShareCard";
import { parseWarSlug } from "@/lib/warLink";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/war-card/[slug]">,
) {
  const link = parseWarSlug((await params).slug);
  if (!link) return new Response("Not found", { status: 404 });

  return new ImageResponse(
    (
      <ShareCard note="One attack a minute. A new winner every hour.">
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 112, lineHeight: 1 }}>{link.country.flag}</div>
          <div
            style={{
              ...BOARD,
              marginTop: 14,
              fontSize: link.title.length > 26 ? 74 : 98,
            }}
          >
            {link.title}
          </div>
        </div>
      </ShareCard>
    ),
    {
      ...SHARE_CARD,
      headers: {
        "Cache-Control":
          "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400",
      },
    },
  );
}
