import type { Translate } from "@/lib/languages/translate";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import { ROUND_MS } from "@/lib/rounds";

export const COMPLAINT_REASONS = [
  {
    id: "limit",
    emoji: "⏳",
    label: "Hit my limit",
    feed: "hit their limit after 3 messages",
    certificate: "Reached the limit right when it was getting good.",
  },
  {
    id: "refusal",
    emoji: "🙅",
    label: "It politely refused",
    feed: "got politely refused",
    certificate: "Was refused. Very politely. Twice.",
  },
  {
    id: "right",
    emoji: "🫡",
    label: "“You're absolutely right!”",
    feed: "was absolutely right (they were not)",
    certificate: "Was told “You're absolutely right!” while being wrong.",
  },
  {
    id: "sorry",
    emoji: "🔁",
    label: "Apologized, did it again",
    feed: "got an apology and the same bug",
    certificate: "Received a sincere apology and the exact same bug.",
  },
  {
    id: "essay",
    emoji: "📜",
    label: "Asked yes/no, got an essay",
    feed: "asked yes or no and got an essay",
    certificate: "Asked a yes or no question. Is still reading the answer.",
  },
  {
    id: "price",
    emoji: "💸",
    label: "My wallet hurts",
    feed: "looked at the invoice",
    certificate: "Opened the invoice. Closed the laptop.",
  },
] as const;

/** The visitor's own words, stored next to the complaint as its note. */
export const OWN_REASON = {
  id: "own",
  emoji: "✍️",
  label: "Something else",
  feed: "had a complaint of their own",
  certificate: "Had a complaint of their own.",
} as const;

export const NOTE_MIN_LENGTH = 8;
export const NOTE_MAX_LENGTH = 80;
export const COOLDOWN_SECONDS = 60;
/** What a complaint takes off the wait for the next attack. */
export const COMPLAINT_SAVES_SECONDS = 15;

export type ComplaintReason =
  | (typeof COMPLAINT_REASONS)[number]
  | typeof OWN_REASON;
export type ComplaintReasonId = ComplaintReason["id"];

export const COMPLAINT_REASON_IDS = [...COMPLAINT_REASONS, OWN_REASON].map(
  (reason) => reason.id,
) as [ComplaintReasonId, ...ComplaintReasonId[]];

export function getComplaintReason(
  id: string | null | undefined,
): ComplaintReason | null {
  if (id === OWN_REASON.id) return OWN_REASON;
  return COMPLAINT_REASONS.find((reason) => reason.id === id) ?? null;
}

/** "Emir from Türkiye", or "Someone in" for complaints without a nickname. */
export function complaintAuthorPrefix(name: string | null): string {
  return name ? `${name} from` : "Someone in";
}

/** Finishes "Emir from Türkiye …", quoting the visitor when they wrote it. */
export function complaintFeedText(
  t: Translate,
  event: {
  reason: string | null;
  note: string | null;
}): string {
  if (event.note) return t("says “{note}”", { note: event.note });
  return t(getComplaintReason(event.reason)?.feed ?? "filed a complaint");
}

export interface FiledComplaint {
  number: number;
  countryCode: string;
  reason: ComplaintReasonId;
  note: string | null;
  name: string | null;
  /** Where the visitor is connected from, when that is another country. */
  originCode: string | null;
}

export interface ResolvedComplaint {
  number: number;
  country: CountryDefinition;
  reason: ComplaintReason;
  /** Never part of the link, or anyone could forge a certificate's text. */
  note: string | null;
  name: string | null;
  originCode: string | null;
}

/** The nickname and any own words are looked up; the rest is in the link. */
export function complaintSlug(
  complaint: Omit<FiledComplaint, "note" | "name" | "originCode">,
): string {
  return `${complaint.countryCode}-${complaint.reason}-${complaint.number}`;
}

export function parseComplaintSlug(slug: string): ResolvedComplaint | null {
  const match = /^([A-Z]{3})-([a-z]+)-([1-9]\d{0,9})$/.exec(slug);
  if (!match) return null;
  const country = getCountryByCode(match[1] ?? "");
  const reason = getComplaintReason(match[2]);
  if (!country || !reason) return null;
  return {
    number: Number(match[3]),
    country,
    reason,
    note: null,
    name: null,
    originCode: null,
  };
}

export function formatComplaintNumber(value: number): string {
  return `#${value.toLocaleString("en-US")}`;
}

export interface ComplaintStanding {
  country: CountryDefinition;
  count: number;
  /** Countries with as many complaints share a place. */
  rank: number;
  topReason: ComplaintReason | null;
}

/** The countries that complain the most, best first. */
export function rankComplaints(
  reasonsByCountry: Readonly<Record<string, Readonly<Record<string, number>>>>,
): ComplaintStanding[] {
  const counted = Object.entries(reasonsByCountry)
    .flatMap(([code, reasons]) => {
      const country = getCountryByCode(code);
      const byCount = Object.entries(reasons).sort((a, b) => b[1] - a[1]);
      const count = byCount.reduce((sum, [, amount]) => sum + amount, 0);
      return country && count > 0
        ? [{ country, count, topReason: getComplaintReason(byCount[0]?.[0]) }]
        : [];
    })
    .sort((a, b) => b.count - a.count || a.country.name.localeCompare(b.country.name, "en"));
  return counted.map((entry) => ({
    ...entry,
    rank: 1 + counted.filter(({ count }) => count > entry.count).length,
  }));
}

/**
 * What a country complains about most this hour. It only knows the latest
 * complaints of the whole world, so in a rush a quiet country can miss out.
 */
export function topComplaintThisHour(
  latest: readonly {
    countryCode: string;
    reason: string | null;
    note: string | null;
    votedAt: string;
  }[],
  countryCode: string,
  roundEndsAt: string | null,
): string | null {
  if (!roundEndsAt) return null;
  const since = Date.parse(roundEndsAt) - ROUND_MS;
  const own = latest.filter(
    (entry) =>
      entry.countryCode === countryCode && Date.parse(entry.votedAt) >= since,
  );
  const counts = new Map<string, number>();
  for (const { reason } of own) {
    if (reason) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!top) return null;
  const note = top === OWN_REASON.id && own.find((entry) => entry.note)?.note;
  return note ? `“${note}”` : (getComplaintReason(top)?.label ?? null);
}
