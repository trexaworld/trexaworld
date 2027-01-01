import type { ReactNode } from "react";

import { AMMO, AMMO_EMOJI } from "@/lib/ammo";
import { BRAND_NAME, X_HANDLE } from "@/lib/brand";
import { mascotDataUri } from "@/lib/mascot";
import { PLANET_AT_WAR } from "@/lib/shareArt";
import { BOSS_SVG } from "@/lib/shareBoss";
import { BOARD_FONT } from "@/lib/shareFont";

const BOSS = `data:image/svg+xml,${encodeURIComponent(BOSS_SVG)}`;

/** Headlines wear the scoreboard font of the site. */
export const BOARD = {
  fontFamily: "Board",
  textTransform: "uppercase",
  lineHeight: 0.92,
} as const;

/** For the pictures with a ShareCard in them. */
export const SHARE_CARD = {
  width: 1200,
  height: 630,
  fonts: [
    { name: "Board", data: Buffer.from(BOARD_FONT, "base64"), weight: 900 as const, style: "normal" as const },
  ],
};

/** What there is to throw, as in the row above the attack button. */
function Ammo() {
  return (
    <div style={{ display: "flex", alignItems: "center", fontSize: 62, lineHeight: 1 }}>
      {AMMO.filter((ammo) => ammo !== "logo").map((ammo) => (
        <div key={ammo} style={{ display: "flex", marginRight: 22 }}>
          {ammo === "boss" ? (
            // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
            <img src={BOSS} width={70} height={70} />
          ) : (
            AMMO_EMOJI[ammo]
          )}
        </div>
      ))}
    </div>
  );
}

/** A country's own card: its flag from edge to edge, as on the winner's screen. */
export function FlagCard({ flag, name, news, note }: { flag: string; name: string; news: string; note: string }) {
  // One line if it can be a big one, otherwise two that leave room for the rest.
  const longest = Math.max(...name.split(" ").map((word) => word.length));
  const oneLine = 2_380 / name.length;
  const size = oneLine >= 125 ? Math.min(230, oneLine) : Math.min(140, 2_380 / longest);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#04070C", color: "#FFFFFF" }}>
      {/* Wider than the card: the picture of a flag has round corners and air around it. */}
      <div style={{ position: "absolute", top: -375, left: -90, display: "flex", fontSize: 1380, lineHeight: 1 }}>{flag}</div>
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 1200,
          height: 630,
          background: "linear-gradient(0deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0) 55%), linear-gradient(90deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.5) 50%, rgba(0,0,0,0) 100%)",
        }}
      />
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 1200, padding: "44px 64px" }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 36 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={mascotDataUri("#E5431B")} width={64} height={64} />
          <div style={{ marginLeft: 20 }}>{BRAND_NAME}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ ...BOARD, fontSize: size }}>{name}</div>
          <div style={{ ...BOARD, marginTop: 10, fontSize: 104 }}>{news}</div>
          <div style={{ display: "flex", marginTop: 26, fontSize: 32, lineHeight: 1, color: "#E4E7EC" }}>
            <div>{note}</div>
            <div style={{ marginLeft: 20, color: "#FF9A7D" }}>{`@${X_HANDLE}`}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** What a link looks like on X: the planet at war, with words beside it. */
export function ShareCard({ children, note }: { children: ReactNode; note: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: "#04070C",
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
          padding: "44px 0 44px 64px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 36 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={mascotDataUri("#E5431B")} width={64} height={64} />
          <div style={{ marginLeft: 20 }}>{BRAND_NAME}</div>
        </div>
        {children}
        <Ammo />
        <div style={{ display: "flex", fontSize: 32, lineHeight: 1, color: "#C9CDD4" }}>
          <div>{note}</div>
          <div style={{ marginLeft: 20, color: "#FF7A55" }}>{`@${X_HANDLE}`}</div>
        </div>
      </div>
    </div>
  );
}
