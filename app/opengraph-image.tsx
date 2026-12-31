import { ImageResponse } from "next/og";

import { BOLD, ShareCard } from "@/components/ShareCard";

export const alt = "Countries are at war. Which one are you?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <ShareCard note="One attack a minute. A new winner every hour.">
        <div style={{ ...BOLD, fontSize: 92, lineHeight: 1.04, letterSpacing: -3 }}>{alt}</div>
      </ShareCard>
    ),
    size,
  );
}
