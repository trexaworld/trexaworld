import { ImageResponse } from "next/og";

import { BOARD, SHARE_CARD, ShareCard } from "@/components/ShareCard";

export const alt = "Countries are at war. Which one are you?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <ShareCard note="One attack a minute. A new winner every hour.">
        <div style={{ ...BOARD, fontSize: 116 }}>{alt}</div>
      </ShareCard>
    ),
    SHARE_CARD,
  );
}
