"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { CountryVoteVisual, VotePulseTarget } from "@/components/WorldGlobe";
import { COUNTRIES, type CountryDefinition } from "@/data/countries";
import {
  getComplaintReason,
  type ComplaintReasonId,
  type FiledComplaint,
} from "@/lib/complaints";
import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import type { ThemeMode } from "@/hooks/useTheme";
import { subscribeToInserts } from "@/lib/supabaseClient";
import { scoreToHeatColor } from "@/lib/utils";
import type {
  VoteEvent,
  VoterCooldownStatus,
  WorldVoteSnapshot,
} from "@/lib/voteStore";

export interface RankedCountryItem {
  country: CountryDefinition;
  votes: number;
  rank: number;
}

const VISITOR_SID_STORAGE_KEY = "wt_visitor_sid_v1";
const LIVE_REFRESH_MS = 4_000;
const REALTIME_RECONCILE_MS = 20_000;
const LIVE_FLUSH_MS = 400;
const MAX_RECENT_EVENTS = 50;
const COUNTRIES_BY_NAME = [...COUNTRIES].sort((a, b) =>
  a.name.localeCompare(b.name, "en"),
);

const DEFAULT_COOLDOWN: VoterCooldownStatus = {
  canVote: true,
  nextVoteAt: null,
  lastVotedCountryCode: null,
};

function getOrCreateVisitorSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = window.sessionStorage.getItem(VISITOR_SID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "")
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(VISITOR_SID_STORAGE_KEY, created);
    return created;
  } catch {
    return `sess${Date.now().toString(36)}`;
  }
}

let initialWarmPromise: Promise<{
  etag: string | null;
  data: WorldVoteSnapshot;
} | null> | null =
  typeof window !== "undefined"
    ? fetch("/api/votes", {
        cache: "no-store",
        headers: { "x-visitor-id": getOrCreateVisitorSessionId() },
      })
        .then(async (res) => {
          if (!res.ok) return null;
          return {
            etag: res.headers.get("etag"),
            data: (await res.json()) as WorldVoteSnapshot,
          };
        })
        .catch(() => null)
    : null;

function areScoresEqual(
  prev: Record<string, number>,
  next: Record<string, number>,
): boolean {
  if (prev === next) return true;
  const prevKeys = Object.keys(prev);
  const nextKeys = Object.keys(next);
  if (prevKeys.length !== nextKeys.length) return false;
  for (const key of prevKeys) {
    if (prev[key] !== next[key]) return false;
  }
  return true;
}

/** Changes when a moderator removes somebody's words. */
function countNotes(events: readonly VoteEvent[] | undefined): number {
  return events?.filter((event) => event.note || event.name).length ?? 0;
}

function areVoteEventsEqual(
  prev: VoteEvent[],
  next: VoteEvent[],
): boolean {
  if (prev === next) return true;
  if (prev.length !== next.length) return false;
  if (prev.length === 0) return true;
  if (countNotes(prev) !== countNotes(next)) return false;
  return (
    prev[0]?.id === next[0]?.id &&
    prev[prev.length - 1]?.id === next[next.length - 1]?.id
  );
}

function areCooldownsEqual(
  prev: VoterCooldownStatus,
  next: VoterCooldownStatus,
): boolean {
  return (
    prev.canVote === next.canVote &&
    prev.nextVoteAt === next.nextVoteAt &&
    prev.lastVotedCountryCode === next.lastVotedCountryCode
  );
}

export function useVoteWorld(theme: ThemeMode) {
  const [scoresByCode, setScoresByCode] = useState<Record<string, number>>({});
  const [totalVotes, setTotalVotes] = useState<number>(0);
  const [activeUsers, setActiveUsers] = useState<number>(1);
  const [reasonTotals, setReasonTotals] = useState<Record<string, number>>({});
  const [reasonsByCountry, setReasonsByCountry] = useState<
    Record<string, Record<string, number>>
  >({});
  const [recentVotes, setRecentVotes] = useState<VoteEvent[]>([]);
  const [cooldown, setCooldown] = useState<VoterCooldownStatus>(DEFAULT_COOLDOWN);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isVoting, setIsVoting] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [lastVotePulse, setLastVotePulse] = useState<VotePulseTarget | null>(
    null,
  );
  const votePulseSeqRef = useRef(0);
  const visitorSidRef = useRef<string | null>(null);
  const snapshotKeyRef = useRef<string>("");
  const etagRef = useRef<string | null>(null);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const knownVoteIdsRef = useRef<Set<string>>(new Set());
  const hasRealtimeRef = useRef<boolean>(false);

  const getVisitorHeaders = useCallback((): Record<string, string> => {
    if (!visitorSidRef.current) {
      visitorSidRef.current = getOrCreateVisitorSessionId();
    }
    return { "x-visitor-id": visitorSidRef.current };
  }, []);

  const applySnapshot = useCallback((snapshot: WorldVoteSnapshot, force = false) => {
    const key = [
      snapshot.totalVotes ?? 0,
      snapshot.votedCountriesCount ?? 0,
      snapshot.activeUsers ?? 0,
      snapshot.recentVotes?.[0]?.id ?? "",
      countNotes(snapshot.recentVotes),
      snapshot.cooldown?.nextVoteAt ?? "",
      snapshot.cooldown?.lastVotedCountryCode ?? "",
      snapshot.cooldown?.canVote ? "1" : "0",
    ].join("|");
    if (!force && key === snapshotKeyRef.current) {
      return;
    }
    snapshotKeyRef.current = key;

    const nextScores = snapshot.scoresByCode ?? {};
    setScoresByCode((prev) => (areScoresEqual(prev, nextScores) ? prev : nextScores));
    const nextReasons = snapshot.reasonTotals ?? {};
    setReasonTotals((prev) => (areScoresEqual(prev, nextReasons) ? prev : nextReasons));
    setReasonsByCountry(snapshot.reasonsByCountry ?? {});
    setTotalVotes(snapshot.totalVotes ?? 0);
    if (
      typeof snapshot.activeUsers === "number" &&
      Number.isFinite(snapshot.activeUsers)
    ) {
      setActiveUsers(Math.max(1, snapshot.activeUsers));
    }

    const nextEvents = snapshot.recentVotes ?? [];
    for (const ev of nextEvents) {
      knownVoteIdsRef.current.add(ev.id);
    }
    if (knownVoteIdsRef.current.size > 400) {
      const trimmed = new Set(nextEvents.map((ev) => ev.id));
      knownVoteIdsRef.current = trimmed;
    }
    setRecentVotes((prev) => (areVoteEventsEqual(prev, nextEvents) ? prev : nextEvents));

    if (snapshot.cooldown) {
      const nextCooldown = snapshot.cooldown;
      setCooldown((prev) => (areCooldownsEqual(prev, nextCooldown) ? prev : nextCooldown));
    }
    setNowMs(Date.now());
  }, []);

  const refreshVotes = useCallback(async () => {
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }

    const promise = (async () => {
      try {
        if (initialWarmPromise) {
          const warmedPromise = initialWarmPromise;
          initialWarmPromise = null;
          const warmed = await warmedPromise;
          if (warmed) {
            if (warmed.etag) etagRef.current = warmed.etag;
            applySnapshot(warmed.data);
            return;
          }
        }

        const headers: Record<string, string> = {
          ...getVisitorHeaders(),
        };
        if (etagRef.current) {
          headers["if-none-match"] = etagRef.current;
        }

        const response = await fetch("/api/votes", {
          cache: "no-store",
          headers,
        });

        if (response.status === 304) {
          return;
        }
        if (!response.ok) return;

        const nextEtag = response.headers.get("etag");
        if (nextEtag) {
          etagRef.current = nextEtag;
        }

        const data = (await response.json()) as WorldVoteSnapshot;
        applySnapshot(data);
      } catch {
        // Keep existing local state on transient network errors.
      } finally {
        setIsLoading(false);
        inFlightRefreshRef.current = null;
      }
    })();

    inFlightRefreshRef.current = promise;
    return promise;
  }, [applySnapshot, getVisitorHeaders]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (cancelled) return;
      await refreshVotes();
    })();

    // Realtime rows are applied in batches, so a burst of complaints costs one
    // render instead of one per row.
    let pendingEvents: VoteEvent[] = [];
    let flushTimer: number | null = null;
    const flushEvents = () => {
      flushTimer = null;
      const batch = pendingEvents;
      pendingEvents = [];
      setScoresByCode((prev) => {
        const next = { ...prev };
        for (const { countryCode } of batch) {
          next[countryCode] = (next[countryCode] ?? 0) + 1;
        }
        return next;
      });
      setReasonTotals((prev) => {
        const next = { ...prev };
        for (const { reason } of batch) {
          if (reason) next[reason] = (next[reason] ?? 0) + 1;
        }
        return next;
      });
      setReasonsByCountry((prev) => {
        const next = { ...prev };
        for (const { countryCode, reason } of batch) {
          if (!reason) continue;
          const reasons = next[countryCode] ?? {};
          next[countryCode] = { ...reasons, [reason]: (reasons[reason] ?? 0) + 1 };
        }
        return next;
      });
      setTotalVotes((prev) => prev + batch.length);
      setRecentVotes((prev) =>
        [...batch.reverse(), ...prev].slice(0, MAX_RECENT_EVENTS),
      );
    };

    const unsubscribe = subscribeToInserts({
      channelName: "world-throne-live-votes",
      table: "vote_history",
      onRow: (raw) => {
        const row = raw as {
          id?: string;
          country_code?: string;
          reason?: string | null;
          note?: string | null;
          author_name?: string | null;
          complaint_no?: number | null;
          created_at?: string;
        };
        if (!row.id || !row.country_code) return;
        if (knownVoteIdsRef.current.has(row.id)) return;
        knownVoteIdsRef.current.add(row.id);
        etagRef.current = null;
        snapshotKeyRef.current = "";
        pendingEvents.push({
          id: row.id,
          countryCode: row.country_code.trim().toUpperCase(),
          reason: getComplaintReason(row.reason)?.id ?? null,
          note: row.note ?? null,
          name: row.author_name ?? null,
          number: row.complaint_no ?? null,
          votedAt: row.created_at ?? new Date().toISOString(),
        });
        flushTimer ??= window.setTimeout(flushEvents, LIVE_FLUSH_MS);
      },
      onStatus: (isLive) => {
        hasRealtimeRef.current = isLive;
        // Catch up on anything filed while the connection was opening.
        if (isLive) void refreshVotes();
      },
    });

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (hasRealtimeRef.current) return;
      void refreshVotes();
    }, LIVE_REFRESH_MS);

    const reconcileInterval = window.setInterval(() => {
      if (hasRealtimeRef.current && document.visibilityState === "visible") {
        void refreshVotes();
      }
    }, REALTIME_RECONCILE_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshVotes();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      hasRealtimeRef.current = false;
      window.clearInterval(pollInterval);
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      window.clearInterval(reconcileInterval);
      document.removeEventListener("visibilitychange", handleVisibility);
      unsubscribe();
    };
  }, [refreshVotes]);

  const nextVoteAtMs = cooldown.nextVoteAt ? Date.parse(cooldown.nextVoteAt) : 0;

  // One timer when the 4-hour lock ends. The clock itself ticks inside CooldownText.
  useEffect(() => {
    if (!Number.isFinite(nextVoteAtMs) || nextVoteAtMs <= Date.now()) {
      return;
    }
    const timer = window.setTimeout(
      () => setNowMs(Date.now()),
      Math.max(0, nextVoteAtMs - Date.now()) + 40,
    );
    return () => window.clearTimeout(timer);
  }, [nextVoteAtMs]);

  const canVote = !Number.isFinite(nextVoteAtMs) || nextVoteAtMs <= nowMs;

  const { rankedCountries, rankByCode, maxScore } = useMemo(() => {
    // Already alphabetical, and the sort is stable, so ties stay in name order.
    const scored = COUNTRIES_BY_NAME.map((country) => ({
      country,
      votes: scoresByCode[country.code] ?? 0,
    })).sort((a, b) => b.votes - a.votes);

    const topVotes = scored[0]?.votes ?? 0;
    const rankMap: Record<string, number> = {};
    const list: RankedCountryItem[] = [];

    let currentRank = 1;
    for (let i = 0; i < scored.length; i += 1) {
      const entry = scored[i];
      if (!entry) continue;
      if (entry.votes > 0) {
        if (i > 0 && entry.votes < (scored[i - 1]?.votes ?? 0)) {
          currentRank = i + 1;
        }
        rankMap[entry.country.code] = currentRank;
      }
      list.push({
        country: entry.country,
        votes: entry.votes,
        rank: entry.votes > 0 ? currentRank : 0,
      });
    }

    return {
      rankedCountries: list,
      rankByCode: rankMap,
      maxScore: topVotes,
    };
  }, [scoresByCode]);

  const countryVisuals = useMemo<Record<string, CountryVoteVisual>>(() => {
    const isDark = theme === "dark";
    const map: Record<string, CountryVoteVisual> = {};

    for (const country of COUNTRIES) {
      const votes = scoresByCode[country.code] ?? 0;
      const color = scoreToHeatColor(votes, maxScore, isDark);
      const rank = rankByCode[country.code] ?? 0;
      if (votes > 0 || rank > 0) {
        map[country.code] = {
          votes,
          rank,
          colorHex: color ?? undefined,
        };
      }
    }

    return map;
  }, [scoresByCode, maxScore, rankByCode, theme]);

  const fileComplaint = useCallback(
    async (
      country: CountryDefinition,
      reason: ComplaintReasonId,
      note: string | null,
    ): Promise<FiledComplaint | typeof NICKNAME_NEEDED | null> => {
      if (isVoting) return null;
      setIsVoting(true);
      toast.dismiss();
      try {
        const response = await fetch("/api/votes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getVisitorHeaders(),
          },
          body: JSON.stringify({ countryCode: country.code, reason, note }),
        });
        const payload = (await response.json()) as Partial<WorldVoteSnapshot> & {
          error?: string;
          code?: string;
          complaint?: FiledComplaint;
        };

        if (payload.code === NICKNAME_NEEDED) return NICKNAME_NEEDED;
        // Burst-limit and validation errors carry no snapshot.
        if (payload.scoresByCode) {
          applySnapshot(payload as WorldVoteSnapshot, true);
        }
        etagRef.current = null;

        if (!response.ok || !payload.complaint) {
          toast.error(payload.error ?? "Couldn't file your complaint. Ironic.");
          return null;
        }

        const nextScore = payload.scoresByCode?.[country.code] ?? 1;
        votePulseSeqRef.current += 1;
        setLastVotePulse({
          code: country.code,
          coordinates: country.coordinates,
          colorHex:
            scoreToHeatColor(nextScore, nextScore, theme === "dark") ?? undefined,
          seq: votePulseSeqRef.current,
        });
        return payload.complaint;
      } catch {
        toast.error("Network error. Even the complaint desk is down.");
        return null;
      } finally {
        setIsVoting(false);
      }
    },
    [applySnapshot, getVisitorHeaders, isVoting, theme],
  );

  return {
    scoresByCode,
    reasonTotals,
    reasonsByCountry,
    totalVotes,
    votedCountriesCount: Object.keys(rankByCode).length,
    activeUsers,
    recentVotes,
    rankedCountries,
    rankByCode,
    countryVisuals,
    lastVotePulse,
    canVote,
    nextVoteAt: cooldown.nextVoteAt,
    lastVotedCountryCode: cooldown.lastVotedCountryCode,
    isLoading,
    isVoting,
    fileComplaint,
  };
}
