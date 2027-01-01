/** What an attack throws. Only for fun: all of them are worth the same. */
export const AMMO = ["rocket", "burger", "poop", "boss", "tomato", "chicken", "logo"] as const;
export type Ammo = (typeof AMMO)[number];

/** Drawn by us. The boss is a cartoon, never a photo. */
export const AMMO_DRAWINGS: Partial<Record<Ammo, string>> = {
  boss: "/boss.svg?v=2",
  logo: "/logo.svg",
};
/** Everything else is a character every phone has. */
export const AMMO_EMOJI: Partial<Record<Ammo, string>> = {
  rocket: "🚀",
  burger: "🍔",
  poop: "💩",
  tomato: "🍅",
  chicken: "🐔",
};

/** The drawn ones have no character of their own to post. */
const POSTED: Partial<Record<Ammo, string>> = { ...AMMO_EMOJI, boss: "🤓", logo: "🌼" };
/** One character for each. Screen readers say it in their own language. */
export const ammoSign = (ammo: Ammo) => POSTED[ammo] ?? "🚀";

/** Who threw what at whom, readable in every language. */
export const strikeLine = (from: string, ammo: Ammo, to: string) =>
  `${from} ${ammoSign(ammo)} ➡️ ${to}`;

/** The rocket is the fire the globe draws by itself, so it needs no picture. */
const PICTURES = AMMO.filter((ammo) => ammo !== "rocket");
/** Which picture to throw, or -1 for plain fire. */
export const pictureOf = (ammo: Ammo | undefined) =>
  PICTURES.findIndex((picture) => picture === ammo);

const PICTURE_PX = 96;

/** All of them side by side, drawn by the phone itself, as the globe wants them. */
export async function drawAmmo(): Promise<{ pixels: Uint8Array; count: number } | null> {
  const canvas = document.createElement("canvas");
  canvas.width = PICTURE_PX * PICTURES.length;
  canvas.height = PICTURE_PX;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return null;
  const drawings = await Promise.all(
    PICTURES.map(async (ammo) => {
      const source = AMMO_DRAWINGS[ammo];
      if (!source) return null;
      const drawing = new Image();
      drawing.src = source;
      return drawing.decode().then(
        () => drawing,
        () => null,
      );
    }),
  );
  pen.font = `${PICTURE_PX * 0.76}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  PICTURES.forEach((ammo, index) => {
    const x = index * PICTURE_PX;
    const emoji = AMMO_EMOJI[ammo];
    const drawing = drawings[index];
    if (emoji) {
      pen.fillText(emoji, x + PICTURE_PX / 2, PICTURE_PX * 0.54);
    } else if (drawing) {
      const gap = PICTURE_PX * 0.08;
      pen.drawImage(drawing, x + gap, gap, PICTURE_PX - 2 * gap, PICTURE_PX - 2 * gap);
    }
  });
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  return { pixels: new Uint8Array(data.buffer), count: PICTURES.length };
}
