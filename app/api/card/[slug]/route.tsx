import { ImageResponse } from "next/og";

import { getCountryByCode } from "@/data/countries";
import { BRAND_NAME, BRAND_TAGLINE, X_HANDLE } from "@/lib/brand";
import {
  complaintAuthorPrefix,
  formatComplaintNumber,
  parseComplaintSlug,
} from "@/lib/complaints";
import { mascotDataUri } from "@/lib/mascot";
import { getComplaintWords } from "@/lib/voteStore";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/card/[slug]">,
) {
  const complaint = parseComplaintSlug((await params).slug);
  if (!complaint) return new Response("Not found", { status: 404 });
  const { country, reason, number } = complaint;
  const { note, name, originCode } = await getComplaintWords(complaint);
  const origin = originCode && getCountryByCode(originCode);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 36,
          background: "#D9431F",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "42px 52px",
            borderRadius: 36,
            background: "#FFF9F1",
            color: "#211813",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            <img src={mascotDataUri("#D9431F")} width={76} height={76} />
            <div
              style={{ display: "flex", flexDirection: "column", marginLeft: 20 }}
            >
              <div style={{ fontSize: 32, letterSpacing: -1 }}>{BRAND_NAME}</div>
              <div style={{ fontSize: 24, color: "#7A6A5F" }}>
                {BRAND_TAGLINE}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 112, lineHeight: 1, letterSpacing: -6 }}>
              {formatComplaintNumber(number)}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 24,
                maxWidth: 960,
                fontSize: 40,
                lineHeight: 1.25,
                letterSpacing: -1,
              }}
            >
              {`${country.flag} ${complaintAuthorPrefix(name)} ${country.name}: ${note ? `“${note}”` : reason.certificate}`}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
            }}
          >
            <div style={{ fontSize: 22, color: "#7A6A5F" }}>{origin ? `Really connected from ${origin.flag} ${origin.name}` : `@${X_HANDLE}`}</div>
            <div
              style={{
                padding: "6px 30px",
                border: "7px solid #C2310F",
                borderRadius: 18,
                color: "#C2310F",
                fontSize: 66,
                letterSpacing: -2,
                transform: "rotate(-8deg)",
              }}
            >
              Ignored
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        // Removed words have to disappear from the picture too.
        "Cache-Control": note || name
          ? "public, max-age=600, s-maxage=600"
          : "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400",
      },
    },
  );
}
