import { ImageResponse } from "next/og";

import { mascotDataUri } from "@/lib/mascot";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    // eslint-disable-next-line jsx-a11y/alt-text
    <img src={mascotDataUri("#D9431F", 0)} width={180} height={180} />,
    size,
  );
}
