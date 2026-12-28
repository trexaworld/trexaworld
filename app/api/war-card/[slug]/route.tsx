import { ImageResponse } from "next/og";

import { BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { mascotDataUri } from "@/lib/mascot";
import { parseWarSlug } from "@/lib/warLink";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/war-card/[slug]">,
) {
  const link = parseWarSlug((await params).slug);
  if (!link) return new Response("Not found", { status: 404 });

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
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ fontSize: 250, lineHeight: 1 }}>{link.country.flag}</div>
          <div
            style={{
              flex: 1,
              marginLeft: 50,
              fontSize: link.title.length > 26 ? 66 : 88,
              lineHeight: 1.05,
              letterSpacing: -3,
            }}
          >
            {link.title}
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
          <div>One attack a minute. A new winner every hour.</div>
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
