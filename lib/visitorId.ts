/** Counts one browser once, however many tabs it has open. Never a secret. */
export function cleanVisitorId(raw: string | null | undefined): string | null {
  const id = raw?.trim() ?? "";
  return /^[a-zA-Z0-9_-]{8,64}$/.test(id) ? id : null;
}
