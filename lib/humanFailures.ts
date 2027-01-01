/** What can come in the way of the bot check, for both sides of it. */
export const HUMAN_FAILURES = ["blocked", "closed", "error", "timeout", "unsupported"] as const;
export type HumanFailure = (typeof HUMAN_FAILURES)[number];
