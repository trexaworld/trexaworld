"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { CountryVoteVisual, VotePulseTarget } from "@/components/WorldMap";
import {
  COUNTRIES,
  getCountryByCode,
  type CountryDefinition,
} from "@/data/countries";
import type { ThemeMode } from "@/hooks/useTheme";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import {
  formatCompactNumber,
  formatCooldownHMS,
  scoreToHeatColor,
} from "@/lib/utils";
import type {
  VoteEvent,
  VoterCooldownStatus,
  WorldVoteSnapshot,
} from "@/lib/voteStore";

export interface RankedCountryItem {
  country: CountryDefinition;
  votes: number;
  rank: number;
  sharePercent: number;
}

const VISITOR_SID_STORAGE_KEY = "wt_visitor_sid_v1";
const LIVE_REFRESH_MS = 4_000;
const REALTIME_RECONCILE_MS = 20_000;
const MAX_RECENT_EVENTS = 50;

const DEFAULT_COOLDOWN: VoterCooldownStatus = {
  canVote: true,
  remainingMs: 0,
  nextVoteAt: null,
  lastVotedCountryCode: null,
  dnsLabel: "...",
  shortTag: "Voter",
  maskedIp: "...",
  resolvedHost: null,
  cooldownHours: 4,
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

async function fireVoteConfetti(accentHex: string) {
  try {
    const { default: confetti } = await import("canvas-confetti");
    confetti({
      particleCount: 28,
      spread: 62,
      origin: { y: 0.65 },
      colors: [accentHex, "#007AFF", "#30D158", "#FF9F0A", "#FFFFFF"],
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore confetti errors in restricted environments.
  }
}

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

function areVoteEventsEqual(
  prev: VoteEvent[],
  next: VoteEvent[],
): boolean {
  if (prev === next) return true;
  if (prev.length !== next.length) return false;
  if (prev.length === 0) return true;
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
    prev.lastVotedCountryCode === next.lastVotedCountryCode &&
    prev.shortTag === next.shortTag &&
    prev.dnsLabel === next.dnsLabel
  );
}

export function useVoteWorld(theme: ThemeMode) {
  const [scoresByCode, setScoresByCode] = useState<Record<string, number>>({});
  const [totalVotes, setTotalVotes] = useState<number>(0);
  const [votedCountriesCount, setVotedCountriesCount] = useState<number>(0);
  const [activeUsers, setActiveUsers] = useState<number>(1);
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
    setTotalVotes(snapshot.totalVotes ?? 0);
    setVotedCountriesCount(snapshot.votedCountriesCount ?? 0);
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

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      ? supabase
          .channel("world-throne-live-votes")
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "vote_history" },
            (payload) => {
              const row = payload.new as {
                id?: string;
                country_code?: string;
                voter_tag?: string;
                dns_label?: string;
                created_at?: string;
              } | null;
              if (!row?.id || !row.country_code) return;
              if (knownVoteIdsRef.current.has(row.id)) return;
              knownVoteIdsRef.current.add(row.id);

              const code = row.country_code.trim().toUpperCase();
              const rawTag = String(row.voter_tag ?? "").trim();
              const parsedNick =
                rawTag && !/^(Voter #|DNS-)/.test(rawTag) ? rawTag : null;
              const event: VoteEvent = {
                id: String(row.id),
                countryCode: code,
                voterTag: parsedNick ?? "",
                dnsLabel: String(row.dns_label ?? ""),
                nick: parsedNick,
                votedAt: String(row.created_at ?? new Date().toISOString()),
              };

              etagRef.current = null;
              setScoresByCode((prev) => {
                const nextScore = (prev[code] ?? 0) + 1;
                if (prev[code] === undefined) {
                  setVotedCountriesCount((c) => c + 1);
                }
                return { ...prev, [code]: nextScore };
              });
              setTotalVotes((prev) => prev + 1);
              setRecentVotes((prev) =>
                [event, ...prev.filter((item) => item.id !== event.id)].slice(
                  0,
                  MAX_RECENT_EVENTS,
                ),
              );
            },
          )
          .subscribe((status) => {
            hasRealtimeRef.current = status === "SUBSCRIBED";
          })
      : null;

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (hasRealtimeRef.current) return;
      void refreshVotes();
    }, LIVE_REFRESH_MS);

    const reconcileInterval = channel
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") {
            void refreshVotes();
          }
        }, REALTIME_RECONCILE_MS)
      : null;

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
      if (reconcileInterval !== null) {
        window.clearInterval(reconcileInterval);
      }
      document.removeEventListener("visibilitychange", handleVisibility);
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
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
    const scored = COUNTRIES.map((country) => ({
      country,
      votes: scoresByCode[country.code] ?? 0,
    })).sort(
      (a, b) =>
        b.votes - a.votes || a.country.name.localeCompare(b.country.name, "en"),
    );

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
        sharePercent:
          totalVotes > 0 && entry.votes > 0
            ? Number(((entry.votes / totalVotes) * 100).toFixed(1))
            : 0,
      });
    }

    return {
      rankedCountries: list,
      rankByCode: rankMap,
      maxScore: topVotes,
    };
  }, [scoresByCode, totalVotes]);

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

  const castVote = useCallback(
    async (country: CountryDefinition, nick?: string): Promise<boolean> => {
      if (isVoting) return false;
      if (!canVote) {
        const leftMs = Number.isFinite(nextVoteAtMs)
          ? Math.max(0, nextVoteAtMs - Date.now())
          : 0;
        toast.info(`Cooldown active · Next vote in ${formatCooldownHMS(leftMs)}`);
        return false;
      }

      setIsVoting(true);
      try {
        const cleanNick = nick?.trim().slice(0, 20) || undefined;
        const response = await fetch("/api/votes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getVisitorHeaders(),
          },
          body: JSON.stringify({
            countryCode: country.code,
            ...(cleanNick ? { nick: cleanNick } : {}),
          }),
        });

        const payload = (await response.json()) as WorldVoteSnapshot & {
          ok?: boolean;
          error?: string;
        };

        applySnapshot(payload, true);
        etagRef.current = null;

        if (!response.ok || payload.ok === false) {
          toast.error(payload.error || "Unable to submit vote.");
          return false;
        }

        const nextScore = payload.scoresByCode?.[country.code] ?? 1;
        const color =
          scoreToHeatColor(
            nextScore,
            Math.max(maxScore, nextScore),
            theme === "dark",
          ) ?? "#007AFF";
        votePulseSeqRef.current += 1;
        setLastVotePulse({
          code: country.code,
          coordinates: country.coordinates,
          colorHex: color,
          seq: votePulseSeqRef.current,
        });
        void fireVoteConfetti(color);

        const ipDisplay = payload.cooldown?.maskedIp ?? cooldown.maskedIp;
        const identityText = cleanNick ? `${cleanNick} (${ipDisplay})` : ipDisplay;
        toast.success(`Vote counted for ${country.flag} ${country.name}!`, {
          description: `${formatCompactNumber(nextScore)} ${nextScore === 1 ? "Person" : "People"} · ${identityText} · Next vote in 4h`,
        });
        return true;
      } catch {
        toast.error("Network error while submitting your vote.");
        return false;
      } finally {
        setIsVoting(false);
      }
    },
    [
      applySnapshot,
      canVote,
      cooldown.maskedIp,
      getVisitorHeaders,
      isVoting,
      maxScore,
      nextVoteAtMs,
      theme,
    ],
  );

  const cooldownState = useMemo(() => {
    const lastVotedCountry = cooldown.lastVotedCountryCode
      ? (getCountryByCode(cooldown.lastVotedCountryCode) ?? null)
      : null;

    return {
      ...cooldown,
      canVote,
      remainingMs: canVote ? 0 : Math.max(0, nextVoteAtMs - nowMs),
      lastVotedCountry,
    };
  }, [canVote, cooldown, nextVoteAtMs, nowMs]);

  return {
    scoresByCode,
    totalVotes,
    votedCountriesCount,
    totalCountriesCount: COUNTRIES.length,
    activeUsers,
    recentVotes,
    rankedCountries,
    rankByCode,
    maxScore,
    countryVisuals,
    lastVotePulse,
    cooldown: cooldownState,
    isLoading,
    isVoting,
    castVote,
    refreshVotes,
  };
}
