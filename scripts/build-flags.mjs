/**
 * Packs every flag into public/flags.webp, so a list of countries costs one
 * request, and copies the vector ones for the few places that show one large.
 * Caches keep it for a month: change the ?v= in app/layout.tsx and app/globals.css.
 * Run with an unpacked flag-icons package (MIT):
 * `npm run build:flags -- path/to/flag-icons`
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { COUNTRIES } from "../data/countries.ts";

const source = path.resolve(process.argv[2] ?? "", "flags/4x3");
const root = new URL("../", import.meta.url).pathname;
const WIDTH = 108;
const HEIGHT = 81;
const COLUMNS = 14;

const codes = [
  ...new Set(
    COUNTRIES.map(({ flag }) =>
      Array.from(flag, (symbol) =>
        String.fromCharCode(symbol.codePointAt(0) - 0x1f1e6 + 97),
      ).join(""),
    ),
  ),
].sort();
const rows = Math.ceil(codes.length / COLUMNS);

mkdirSync(path.join(root, "public/flags"), { recursive: true });
const tiles = await Promise.all(
  codes.map(async (code, index) => {
    const file = path.join(source, `${code}.svg`);
    copyFileSync(file, path.join(root, `public/flags/${code}.svg`));
    return {
      input: await sharp(file, { density: 144 })
        .resize(WIDTH, HEIGHT, { fit: "fill" })
        .png()
        .toBuffer(),
      left: (index % COLUMNS) * WIDTH,
      top: Math.floor(index / COLUMNS) * HEIGHT,
    };
  }),
);
await sharp({
  create: {
    width: COLUMNS * WIDTH,
    height: rows * HEIGHT,
    channels: 3,
    background: "#fff",
  },
})
  .composite(tiles)
  .webp({ quality: 80, smartSubsample: true, effort: 6 })
  .toFile(path.join(root, "public/flags.webp"));

writeFileSync(
  path.join(root, "data/flagSheet.ts"),
  `// Written by scripts/build-flags.mjs: where each flag sits in flags.webp.
export const FLAG_COLUMNS = ${COLUMNS};
export const FLAG_ROWS = ${rows};
export const FLAG_CODES = "${codes.join(" ")}".split(" ");
`,
);
console.log(`${codes.length} flags`);
