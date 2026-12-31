import { getCountryByCode, type CountryDefinition } from "@/data/countries";

export const COMPLAINT_REASONS = [
  {
    id: "limit",
    emoji: "⏳",
    certificate: "Reached the limit right when it was getting good.",
  },
  {
    id: "refusal",
    emoji: "🙅",
    certificate: "Was refused. Very politely. Twice.",
  },
  {
    id: "right",
    emoji: "🫡",
    certificate: "Was told “You're absolutely right!” while being wrong.",
  },
  {
    id: "sorry",
    emoji: "🔁",
    certificate: "Received a sincere apology and the exact same bug.",
  },
  {
    id: "essay",
    emoji: "📜",
    certificate: "Asked a yes or no question. Is still reading the answer.",
  },
  {
    id: "price",
    emoji: "💸",
    certificate: "Opened the invoice. Closed the laptop.",
  },
] as const;

/** The visitor's own words, stored next to the complaint as its note. */
export const OWN_REASON = {
  id: "own",
  emoji: "✍️",
  certificate: "Had a complaint of their own.",
} as const;

export const COOLDOWN_SECONDS = 30;

export type ComplaintReason =
  | (typeof COMPLAINT_REASONS)[number]
  | typeof OWN_REASON;
export type ComplaintReasonId = ComplaintReason["id"];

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
