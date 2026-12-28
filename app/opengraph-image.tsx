import { ImageResponse } from "next/og";

import { BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { mascotDataUri } from "@/lib/mascot";

export const alt = "Which country is the most fed up with Anthropic?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 70px",
          background: "#D9431F",
          color: "#FFFDFA",
        }}
      >
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <img src={mascotDataUri(null)} width={400} height={400} />
        <div
          style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 40 }}
        >
          <div style={{ fontSize: 34 }}>{BRAND_NAME}</div>
          <div
            style={{ marginTop: 16, fontSize: 68, lineHeight: 1.08, letterSpacing: -3 }}
          >
            {alt}
          </div>
          <div style={{ marginTop: 30, fontSize: 26, opacity: 0.85 }}>
            {`@${X_HANDLE}`}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
