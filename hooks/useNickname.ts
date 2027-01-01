"use client";

import { useCallback, useEffect, useState } from "react";

import type { Boost } from "@/lib/boost";
import { fetchEarly } from "@/lib/early";
import { ANSWER_LIMIT_MS, inTime } from "@/lib/inTime";

const FIRST_ANSWER_MS = 6_000;

/** Who the visitor is and where they are. The server decides both. */
export function useNickname(onBoost: (boost: Boost | null | undefined) => void) {
  const [nickname, setNickname] = useState<string | null>(null);

  /** Whether holding the coin makes their wait shorter. */
  const [isHolder, setIsHolder] = useState(false);

  /** Null when the server cannot tell, undefined until it has answered. */
  const [locatedCode, setLocatedCode] = useState<string | null>();

  /** Why this connection may only watch, in English. */
  const [blocked, setBlocked] = useState<string | null>(null);
  /** The bot check is still ahead of them. */
  const [needsCheck, setNeedsCheck] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    const ask = () =>
      inTime(
        fetchEarly("/api/nickname", { cache: "no-store", signal: abort.signal }).then(
          (response) => (response.ok ? response.json() : null),
        ),
        FIRST_ANSWER_MS,
      );
    ask()
      // The button waits for this one, so it gets a second chance.
      .catch((error: unknown) => {
        if (abort.signal.aborted) throw error;
        return ask();
      })
      .then((
        data: {
          name: string | null;
          countryCode: string | null;
          isHolder?: boolean;
          blocked?: string | null;
          needsCheck?: boolean;
          boost?: Boost | null;
        } | null,
      ) => {
        setLocatedCode(data?.countryCode ?? null);
        setIsHolder(data?.isHolder === true);
        setBlocked(data?.blocked ?? null);
        setNeedsCheck(data?.needsCheck === true);
        onBoost(data?.boost);
        // Never undo a nickname that was claimed while this was loading.
        if (data?.name) setNickname((current) => current ?? data.name);
      })
      .catch(() => {
        if (!abort.signal.aborted) setLocatedCode(null);
      });
    return () => abort.abort();
  }, [onBoost]);

  /** Returns what went wrong, or null once the nickname is yours. */
  const claimNickname = useCallback(async (name: string): Promise<string | null> => {
    try {
      const response = await fetch("/api/nickname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
        signal: AbortSignal.timeout(ANSWER_LIMIT_MS),
      });
      const data = (await response.json()) as { name?: string; error?: string };
      if (!response.ok || !data.name) {
        return data.error ?? "Couldn't save that. Try again.";
      }
      setNickname(data.name);
      return null;
    } catch {
      return "Couldn't save that. Check your connection.";
    }
  }, []);

  /**
   * For the first press of somebody who seems new. "known" if the server had a
   * name for them after all, null if it gave none.
   */
  const joinAs = useCallback(async (name: string): Promise<"new" | "known" | null> => {
    try {
      const response = await fetch("/api/nickname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, isFirst: true }),
        signal: AbortSignal.timeout(ANSWER_LIMIT_MS),
      });
      const data = (await response.json()) as { name?: string };
      if (!response.ok || !data.name) return null;
      setNickname(data.name);
      return data.name === name ? "new" : "known";
    } catch {
      return null;
    }
  }, []);

  const forgetNickname = useCallback(() => setNickname(null), []);

  return {
    nickname,
    isHolder,
    setIsHolder,
    locatedCode,
    blocked,
    needsCheck,
    claimNickname,
    joinAs,
    forgetNickname,
  };
}
