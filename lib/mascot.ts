/** [rotation in degrees, length, width] on a 100x100 canvas, deliberately uneven. */
export const MASCOT_PETALS: ReadonlyArray<readonly [number, number, number]> = [
  [4, 39, 13],
  [43, 35, 15],
  [82, 40, 12],
  [121, 34, 14],
  [163, 40, 13],
  [205, 36, 15],
  [247, 38, 12],
  [286, 39, 14],
  [325, 35, 13],
];

/** The same mascot as a standalone SVG string, for icons and share images. */
export function mascotSvg(background: string | null, radius = 26): string {
  const petals = MASCOT_PETALS.map(
    ([angle, length, width]) =>
      `<rect x="${50 - width / 2}" y="${50 - length}" width="${width}" height="${length}" rx="${width / 2}" transform="rotate(${angle} 50 50)"/>`,
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512">${
    background
      ? `<rect width="100" height="100" rx="${radius}" fill="${background}"/>`
      : ""
  }<g fill="#FFFDFA"><circle cx="50" cy="50" r="19"/>${petals}</g><g fill="#211813"><circle cx="42" cy="47" r="4.2"/><circle cx="59" cy="44.5" r="2.9"/><ellipse cx="51" cy="57" rx="6.4" ry="4.4" transform="rotate(-8 51 57)"/></g><path d="M52 58.5h5v9.5a2.5 2.5 0 0 1-5 0z" fill="#7CC7BC"/></svg>`;
}

export function mascotDataUri(background: string | null, radius?: number): string {
  return `data:image/svg+xml,${encodeURIComponent(mascotSvg(background, radius))}`;
}
