import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F5F5F7",
        }}
      >
        <svg width="112" height="112" viewBox="0 0 32 32" fill="#1D1D1F">
          <rect x="5" y="5.5" width="22" height="5.5" rx="1.6" />
          <rect x="13" y="9" width="6" height="17.5" rx="1.6" />
        </svg>
      </div>
    ),
    {
      ...size,
    },
  );
}
