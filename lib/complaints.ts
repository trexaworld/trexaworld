import { getCountryByCode, type CountryDefinition } from "@/data/countries";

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
export function complaintFeedText(event: {
  reason: string | null;
  note: string | null;
}): string {
  if (event.note) return `says “${event.note}”`;
  return getComplaintReason(event.reason)?.feed ?? "filed a complaint";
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
