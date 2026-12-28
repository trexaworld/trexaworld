import type { CountryDefinition } from "@/data/countries";
import { FLAG_CODES, FLAG_COLUMNS, FLAG_ROWS } from "@/data/flagSheet";

/** The two letters an emoji flag is made of. */
function flagCode({ flag }: CountryDefinition): string {
  return Array.from(flag, (symbol) =>
    String.fromCharCode((symbol.codePointAt(0) ?? 0) - 0x1f1e6 + 97),
  ).join("");
}

/** Where a country's flag sits in flags.webp. */
export function flagPosition(country: CountryDefinition): string {
  const index = Math.max(0, FLAG_CODES.indexOf(flagCode(country)));
  const x = (index % FLAG_COLUMNS) / (FLAG_COLUMNS - 1);
  const y = Math.floor(index / FLAG_COLUMNS) / (FLAG_ROWS - 1);
  return `${x * 100}% ${y * 100}%`;
}

/**
 * A flag as big as the text around it. Emoji flags are small bitmaps, and
 * Windows has none at all, so these are our own.
 */
export function Flag({
  country,
  isLarge = false,
}: {
  country: CountryDefinition | null | undefined;
  /** Lays the vector flag on top, for sizes where the sheet would blur. */
  isLarge?: boolean;
}) {
  if (!country) return <span aria-hidden="true">🌍</span>;
  return (
    <span
      aria-hidden="true"
      className="flag"
      style={{ backgroundPosition: flagPosition(country) }}
    >
      {isLarge ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small static SVG
        <img
          key={country.code}
          src={`/flags/${flagCode(country)}.svg`}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full"
        />
      ) : null}
    </span>
  );
}
