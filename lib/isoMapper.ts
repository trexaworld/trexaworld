import { getCountryByCode, type CountryDefinition } from "@/data/countries";

export interface NaturalEarthProperties {
  ISO_A3?: string | null;
  ISO_A3_EH?: string | null;
  ADM0_A3?: string | null;
  SOV_A3?: string | null;
  GU_A3?: string | null;
  SU_A3?: string | null;
  NAME?: string | null;
  NAME_LONG?: string | null;
  ADMIN?: string | null;
  SOVEREIGNT?: string | null;
  [key: string]: unknown;
}

export interface GeoJsonGeometry {
  type: string;
  coordinates: unknown;
}

export interface WorldGeoJsonFeature {
  type: "Feature";
  id?: string | number;
  properties: NaturalEarthProperties | null;
  geometry: GeoJsonGeometry;
}

export interface WorldGeoJsonCollection {
  type: "FeatureCollection";
  features: WorldGeoJsonFeature[];
}

const INVALID_ISO_TOKENS = new Set(["", "-99", "-1", "N/A", "NULL", "NONE"]);
const ISO_A3_PATTERN = /^[A-Z]{3}$/;

/**
 * Natural Earth non-standard ADM0_A3 / SOV_A3 / pseudo-ISO codes mapped to
 * canonical ISO 3166-1 alpha-3 codes (or distinct territory codes).
 */
export const NATURAL_EARTH_CODE_OVERRIDES: Readonly<Record<string, string>> = {
  FR1: "FRA",
  GB1: "GBR",
  US1: "USA",
  NL1: "NLD",
  CH1: "CHN",
  AU1: "AUS",
  NZ1: "NZL",
  DN1: "DNK",
  FI1: "FIN",
  IS1: "ISR",
  KA1: "KAZ",
  PSX: "PSE",
  SDS: "SSD",
  SAH: "ESH",
  KOS: "XKX",
  SOL: "SOL",
  CYN: "CYN",
  KAS: "KAS",
  IOA: "AUS",
  ATC: "AUS",
};

/**
 * Natural Earth feature name fallbacks for entries whose ISO_A3 is `-99`
 * or missing in upstream datasets (e.g. France, Norway).
 */
export const NATURAL_EARTH_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  france: "FRA",
  norway: "NOR",
  taiwan: "TWN",
  singapore: "SGP",
  monaco: "MCO",
  liechtenstein: "LIE",
  malta: "MLT",
  bahrain: "BHR",
  iceland: "ISL",
  "united states of america": "USA",
  "united states": "USA",
  "united kingdom": "GBR",
  "south korea": "KOR",
  "republic of korea": "KOR",
  russia: "RUS",
  "russian federation": "RUS",
  "united arab emirates": "ARE",
  czechia: "CZE",
  "czech republic": "CZE",
  turkiye: "TUR",
  kosovo: "XKX",
  somaliland: "SOL",
  "northern cyprus": "CYN",
  "n. cyprus": "CYN",
  "western sahara": "ESH",
  palestine: "PSE",
  "south sudan": "SSD",
};

function sanitizeCandidateCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const upper = value.trim().toUpperCase();
  if (INVALID_ISO_TOKENS.has(upper)) return null;

  const overridden = NATURAL_EARTH_CODE_OVERRIDES[upper];
  if (overridden) return overridden;

  return ISO_A3_PATTERN.test(upper) ? upper : null;
}

function resolveFromNames(
  properties: NaturalEarthProperties,
): string | null {
  const candidates = [
    properties.NAME,
    properties.ADMIN,
    properties.NAME_LONG,
    properties.SOVEREIGNT,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const normalized = candidate.trim().toLowerCase();
    if (!normalized) continue;
    const mapped = NATURAL_EARTH_NAME_OVERRIDES[normalized];
    if (mapped) return mapped;
  }

  return null;
}

const resolvedPropertyCache = new WeakMap<object, string | null>();
const resolvedSignatureCache = new Map<string, string | null>();
const MAX_SIGNATURE_CACHE_SIZE = 1_024;

function buildSignature(properties: NaturalEarthProperties): string {
  return `${properties.ISO_A3 ?? ""}|${properties.ISO_A3_EH ?? ""}|${properties.ADM0_A3 ?? ""}|${properties.NAME ?? ""}|${properties.ADMIN ?? ""}|${properties.GU_A3 ?? ""}|${properties.SU_A3 ?? ""}|${properties.SOV_A3 ?? ""}`;
}

/**
 * Resolves a Natural Earth GeoJSON feature's properties to an ISO-A3 code,
 * gracefully handling `-99` exceptions (such as France and Norway).
 * Results are cached per feature properties object and property signature.
 */
export function resolveIsoA3(
  properties?: NaturalEarthProperties | null,
): string | null {
  if (!properties) return null;

  if (typeof properties === "object") {
    const cachedObj = resolvedPropertyCache.get(properties);
    if (cachedObj !== undefined) return cachedObj;
  }

  const signature = buildSignature(properties);
  const cachedSig = resolvedSignatureCache.get(signature);
  if (cachedSig !== undefined) {
    if (typeof properties === "object") {
      resolvedPropertyCache.set(properties, cachedSig);
    }
    return cachedSig;
  }

  let resolvedResult: string | null = null;

  const primaryFields = [
    properties.ISO_A3,
    properties.ISO_A3_EH,
    properties.ADM0_A3,
  ];

  for (const field of primaryFields) {
    const resolved = sanitizeCandidateCode(field);
    if (resolved) {
      resolvedResult = resolved;
      break;
    }
  }

  if (!resolvedResult) {
    const fromName = resolveFromNames(properties);
    if (fromName) {
      resolvedResult = fromName;
    }
  }

  if (!resolvedResult) {
    const secondaryFields = [
      properties.GU_A3,
      properties.SU_A3,
      properties.SOV_A3,
    ];

    for (const field of secondaryFields) {
      const resolved = sanitizeCandidateCode(field);
      if (resolved) {
        resolvedResult = resolved;
        break;
      }
    }
  }

  if (resolvedSignatureCache.size >= MAX_SIGNATURE_CACHE_SIZE) {
    const firstKey = resolvedSignatureCache.keys().next().value;
    if (firstKey !== undefined) resolvedSignatureCache.delete(firstKey);
  }
  resolvedSignatureCache.set(signature, resolvedResult);
  if (typeof properties === "object") {
    resolvedPropertyCache.set(properties, resolvedResult);
  }

  return resolvedResult;
}

/**
 * Maps a GeoJSON feature's properties to a playable CountryDefinition from `data/countries.ts`.
 */
export function mapPropertiesToCountry(
  properties?: NaturalEarthProperties | null,
): CountryDefinition | undefined {
  const iso = resolveIsoA3(properties);
  if (!iso) return undefined;
  return getCountryByCode(iso);
}

/**
 * Returns true if the GeoJSON feature maps to a country in `data/countries.ts`.
 */
export function isPlayableCountryFeature(
  properties?: NaturalEarthProperties | null,
): boolean {
  return mapPropertiesToCountry(properties) !== undefined;
}

/**
 * Normalizes a Natural Earth GeoJSON FeatureCollection so every feature carries
 * resolved `ISO_A3`, `ADM0_A3`, and `PLAYABLE` flags without mutating the input.
 */
export function normalizeWorldGeoJson(
  collection: WorldGeoJsonCollection,
): WorldGeoJsonCollection {
  return {
    type: "FeatureCollection",
    features: collection.features.map((feature, index) => {
      const props = feature.properties ?? {};
      const resolvedIso = resolveIsoA3(props);
      const adm0 = sanitizeCandidateCode(props.ADM0_A3) ?? resolvedIso ?? "-99";
      const country = resolvedIso ? getCountryByCode(resolvedIso) : undefined;

      return {
        ...feature,
        id: resolvedIso ?? feature.id ?? `feature-${index}`,
        properties: {
          ...props,
          ISO_A3: resolvedIso ?? "-99",
          ADM0_A3: adm0,
          PLAYABLE: Boolean(country),
        },
      };
    }),
  };
}
