import type { ReactNode } from "react";

import { BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { mascotDataUri } from "@/lib/mascot";
import { PLANET_AT_WAR } from "@/lib/shareArt";

/** The one font at hand is a regular one; an outline makes it bold. */
export const BOLD = { WebkitTextStroke: "3px #FFFFFF" } as const;

/** What a link looks like on X: the planet at war, with words beside it. */
export function ShareCard({ children, note }: { children: ReactNode; note: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: "#000000",
        color: "#FFFFFF",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={PLANET_AT_WAR} width={1200} height={630} style={{ position: "absolute", top: 0, left: 0 }} />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 1200,
          height: 630,
          background: "linear-gradient(90deg, rgba(0,0,0,0.95) 30%, rgba(0,0,0,0.6) 55%, rgba(0,0,0,0) 80%)",
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 780,
          padding: "54px 0 54px 64px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 36 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={mascotDataUri("#E5431B")} width={72} height={72} />
          <div style={{ marginLeft: 20 }}>{BRAND_NAME}</div>
        </div>
        {children}
        <div style={{ display: "flex", flexDirection: "column", fontSize: 27, color: "#C9CDD4" }}>
          <div>{note}</div>
          <div style={{ marginTop: 8, color: "#FF7A55" }}>{`@${X_HANDLE}`}</div>
        </div>
      </div>
    </div>
  );
}
