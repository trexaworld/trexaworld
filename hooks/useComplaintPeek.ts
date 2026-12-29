"use client";

import { useCallback, useState } from "react";

import type { VoteEvent } from "@/lib/voteStore";

/** The newest complaint, once, when it comes in while the page is open. */
export function useComplaintPeek(
  complaints: readonly VoteEvent[],
  isLoading: boolean,
) {
  const newest = complaints[0] ?? null;
  /** The last one that was already here or has been shown. Undefined: not loaded. */
  const [doneId, setDoneId] = useState<string | number | null | undefined>(
    undefined,
  );
  // The id changes once the database has it; the number never does.
  const newestId = newest ? (newest.number ?? newest.id) : null;
  if (doneId === undefined && !isLoading) setDoneId(newestId);

  const endComplaint = useCallback(() => setDoneId(newestId), [newestId]);
  const isNew = doneId !== undefined && newestId !== null && newestId !== doneId;
  return { complaint: isNew ? newest : null, endComplaint };
}
