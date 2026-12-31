import { useSyncExternalStore } from "react";

/** The year that is coming in. */
export const NEW_YEAR = 2027;
/** Midnight of the new year, if it were UTC. */
const MIDNIGHT = Date.UTC(NEW_YEAR, 0, 1);
/** A day of fireworks after the last country is in. */
const ENDS_AT = MIDNIGHT + 24 * 3_600_000;

/** Minutes ahead of UTC on 1 January, by the clock of the capital. */
const OFFSETS: Readonly<Record<string, string>> = {
  "780": "NZL",
  "720": "FJI",
  "660": "AUS NCL SLB VUT",
  "600": "PNG",
  "540": "JPN PRK KOR TLS",
  "480": "BRN CHN MYS MNG PHL SGP TWN",
  "420": "KHM IDN LAO THA VNM",
  "390": "MMR",
  "360": "BGD BTN KGZ",
  "345": "NPL",
  "330": "IND LKA",
  "300": "ATF KAZ PAK TJK TKM UZB",
  "270": "AFG",
  "240": "ARM AZE GEO OMN ARE",
  "210": "IRN",
  "180": "BHR BLR DJI ERI ETH IRQ JOR KEN KWT MDG QAT RUS SAU SOM SOL SYR TZA TUR UGA YEM",
  "120": "BWA BGR BDI CYP EGY EST SWZ FIN GRC ISR LVA LBN LSO LBY LTU MWI MDA MOZ NAM CYN PSE ROU RWA ZAF SSD SDN UKR ZMB ZWE",
  "60": "ALB DZA AGO AUT BEL BEN BIH CMR CAF TCD COG HRV CZE DNK COD GNQ FRA GAB DEU HUN ITA KOS LIE LUX MLT MCO MNE NLD NER NGA MKD NOR POL SRB SVK SVN ESP SWE CHE TUN",
  "0": "BFA CIV GMB GHA GIN GNB ISL IRL LBR MLI MRT MAR PRT SEN SLE TGO GBR ESH",
  "-120": "GRL",
  "-180": "ARG BRA CHL FLK PRY SUR URY",
  "-240": "BOL CUB DOM GUY PRI TTO VEN",
  "-300": "BHS CAN COL ECU HTI JAM PAN PER USA",
  "-360": "BLZ CRI SLV GTM HND MEX NIC",
};

/** When a country's clocks reach the new year; null where nobody has one. */
export function newYearAt(code: string): number | null {
  const entry = Object.entries(OFFSETS).find(([, codes]) => codes.includes(code));
  return entry ? MIDNIGHT - Number(entry[0]) * 60_000 : null;
}

export const isNewYearOver = () => Date.now() >= ENDS_AT;

/** Everybody who is in already; empty before the first and once it is over. */
function countriesIn(now: number): string {
  if (now >= ENDS_AT) return "";
  return Object.entries(OFFSETS)
    .filter(([offset]) => now >= MIDNIGHT - Number(offset) * 60_000)
    .map(([, codes]) => codes)
    .join(" ");
}

function subscribe(onChange: () => void) {
  if (Date.now() >= ENDS_AT) return () => undefined;
  const timer = window.setInterval(onChange, 5_000);
  return () => window.clearInterval(timer);
}
const getCountries = () => countriesIn(Date.now());
const getNone = () => "";

/** Their codes in one string, so it only changes when a country joins. */
export const useCountriesInNewYear = () =>
  useSyncExternalStore(subscribe, getCountries, getNone);
