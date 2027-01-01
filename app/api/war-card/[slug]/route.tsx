import { ImageResponse } from "next/og";

import { FlagCard, SHARE_CARD } from "@/components/ShareCard";
import { parseWarSlug } from "@/lib/warLink";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/war-card/[slug]">,
) {
  const link = parseWarSlug((await params).slug);
  if (!link) return new Response("Not found", { status: 404 });

  return new ImageResponse(
    (
      <FlagCard
        flag={link.country.flag}
        name={link.country.name}
        news={link.news}
        note="One tap to attack. A new winner every hour."
      />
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
