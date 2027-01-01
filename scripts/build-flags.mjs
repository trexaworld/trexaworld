/**
 * Packs every flag into public/flags.avif, with flags.webp for older phones, so a
 * list of countries costs one request. flags-soft.webp holds them blurred and
 * tiny, for behind a country's panel. Copies the vector ones for the few places that show one large.
 * Caches keep it for a month: change the ?v= in app/globals.css.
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
const SOFT_WIDTH = 16;
const SOFT_HEIGHT = 12;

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
/** Puts the tiles on one white sheet. */
const pack = async (width, height, input) =>
  sharp(
    await sharp({
      create: { width: COLUMNS * width, height: rows * height, channels: 3, background: "#fff" },
    })
      .composite(input)
      .png()
      .toBuffer(),
  );
const sheet = await pack(WIDTH, HEIGHT, tiles);
await Promise.all([
  sheet
    .clone()
    .webp({ quality: 80, smartSubsample: true, effort: 6 })
    .toFile(path.join(root, "public/flags.webp")),
  sheet
    .clone()
    .avif({ quality: 58, effort: 7, chromaSubsampling: "4:4:4" })
    .toFile(path.join(root, "public/flags.avif")),
]);

const soft = await Promise.all(
  tiles.map(async ({ input }, index) => {
    // Room in its own edge colours, so no neighbour shines in.
    const roomy = await sharp(input)
      .flatten({ background: "#fff" })
      .resize(64, 48, { fit: "fill" })
      .extend({ top: 24, bottom: 24, left: 32, right: 32, extendWith: "copy" })
      .toBuffer();
    const blurred = await sharp(roomy).blur(4.5).toBuffer();
    return {
      input: await sharp(blurred)
        .extract({ left: 24, top: 18, width: 80, height: 60 })
        .resize(SOFT_WIDTH, SOFT_HEIGHT, { fit: "fill" })
        .png()
        .toBuffer(),
      left: (index % COLUMNS) * SOFT_WIDTH,
      top: Math.floor(index / COLUMNS) * SOFT_HEIGHT,
    };
  }),
);
await (await pack(SOFT_WIDTH, SOFT_HEIGHT, soft))
  .webp({ quality: 88, effort: 6 })
  .toFile(path.join(root, "public/flags-soft.webp"));

writeFileSync(
  path.join(root, "data/flagSheet.ts"),
  `// Written by scripts/build-flags.mjs: where each flag sits in flags.webp.
export const FLAG_COLUMNS = ${COLUMNS};
export const FLAG_ROWS = ${rows};
export const FLAG_CODES = "${codes.join(" ")}".split(" ");
`,
);
console.log(`${codes.length} flags`);
