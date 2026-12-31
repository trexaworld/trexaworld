import { ImageResponse } from "next/og";

import { BOLD, ShareCard } from "@/components/ShareCard";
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
          <div style={{ fontSize: 170, lineHeight: 1 }}>{link.country.flag}</div>
          <div
            style={{
              ...BOLD,
              marginTop: 18,
              fontSize: link.title.length > 26 ? 66 : 82,
              lineHeight: 1.05,
              letterSpacing: -2,
            }}
          >
            {link.title}
          </div>
        </div>
      </ShareCard>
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
