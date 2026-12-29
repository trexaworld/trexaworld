"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import type { CountryVoteVisual } from "@/components/WorldGlobe";
import {
  COUNTRIES,
  getCountryByCode,
  type CountryDefinition,
} from "@/data/countries";
import type { ThemeMode } from "@/hooks/useTheme";
import { AttackStream } from "@/lib/attackStream";
import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import type { ChatMessage } from "@/lib/chatStore";
import type { ComplaintReasonId, FiledComplaint } from "@/lib/complaints";
import { hitsToDamageColor, scoreToHeatColor } from "@/lib/utils";
import { cleanVisitorId } from "@/lib/visitorId";
import { warScore, withAttack, type Attack } from "@/lib/war";
import type { VoteEvent, WorldSnapshot } from "@/lib/voteStore";

export interface RankedCountryItem {
  country: CountryDefinition;
  votes: number;
  rank: number;
}

/** What everyone gets: the war, the complaints and the last few messages. */
type SharedWorld = WorldSnapshot & { chat: ChatMessage[] };

const VISITOR_ID_KEY = "ms_visitor_id_v1";
const NEXT_COMPLAINT_KEY = "ms_next_vote_v1";
const NEXT_ATTACK_KEY = "ms_next_attack_v1";
const REFRESH_MS = 4_000;
const POST_TIMEOUT_MS = 12_000;
/** A page nobody has touched for a minute asks less often. */
const IDLE_AFTER_MS = 60_000;
const IDLE_REFRESH_MS = 16_000;
const HEARTBEAT_MS = 40_000;
/** A calm war sends one at a time; a crowd fills the sky. */
const MAX_STRIKE_GAP_MS = 900;
const MAX_STRIKES_PER_REFRESH = 16;
/** However many fly, the feed stays slow enough to read. */
const FEED_STEP_MS = 700;
const COUNTRIES_BY_NAME = [...COUNTRIES].sort((a, b) =>
  a.name.localeCompare(b.name, "en"),
);
const NO_WAR: WorldSnapshot["war"] = {};
const NO_SCORES: Readonly<Record<string, number>> = {};
const NO_REASONS: WorldSnapshot["reasonsByCountry"] = {};
const NO_VOTES: VoteEvent[] = [];
const NO_ATTACKS: Attack[] = [];
const NO_WEEK: WorldSnapshot["week"] = [];
const NO_WINNERS: WorldSnapshot["winners"] = [];

let visitorId: string | null = null;

/** One id per browser, shared by its tabs, so a person counts as one. */
function getVisitorId(): string {
  if (visitorId) return visitorId;
  try {
    visitorId = cleanVisitorId(window.localStorage.getItem(VISITOR_ID_KEY));
  } catch {
    // Storage blocked: the id lasts as long as the page.
  }
  if (!visitorId) {
    visitorId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    try {
      window.localStorage.setItem(VISITOR_ID_KEY, visitorId);
    } catch {
      // Same as above.
    }
  }
  return visitorId;
}

async function fetchWorld(): Promise<SharedWorld | null> {
  try {
    const response = await fetch("/api/votes");
    return response.ok ? ((await response.json()) as SharedWorld) : null;
  } catch {
    return null; // Offline for a moment: keep the last real numbers.
  }
}

// Started with the script, before React has rendered anything.
let warmWorld = typeof window === "undefined" ? null : fetchWorld();

/** Adds what this visitor just did until the shared answer contains it. */
function withOwn(
  world: SharedWorld,
  attack: Attack | null,
  complaint: VoteEvent | null,
): SharedWorld {
  const next = { ...world };
  if (attack && !world.recentAttacks.some(({ number }) => number >= attack.number)) {
    next.recentAttacks = [attack, ...world.recentAttacks];
    next.attacksToday = world.attacksToday + 1;
    if (attack.at >= world.roundStartsAt && attack.at < world.roundEndsAt) {
      next.war = withAttack(world.war, attack);
    }
  }
  const number = complaint?.number ?? 0;
  if (complaint && !world.recentVotes.some((vote) => (vote.number ?? 0) >= number)) {
    const reasons = world.reasonsByCountry[complaint.countryCode] ?? {};
    const reason = complaint.reason ?? "";
    next.recentVotes = [complaint, ...world.recentVotes];
    next.reasonsByCountry = {
      ...world.reasonsByCountry,
      [complaint.countryCode]: {
        ...reasons,
        [reason]: (reasons[reason] ?? 0) + 1,
      },
    };
  }
  return next;
}

/** When the visitor may go again. Survives a reload; the server decides. */
function useWait(storageKey: string) {
  const [until, setUntil] = useState<string | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(storageKey);
        if (saved && Date.parse(saved) > Date.now()) setUntil(saved);
      } catch {
        // Storage blocked.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [storageKey]);
  useEffect(() => {
    if (!until) return;
    const timer = window.setTimeout(
      () => setUntil(null),
      Math.max(0, Date.parse(until) - Date.now()) + 40,
    );
    return () => window.clearTimeout(timer);
  }, [until]);

  const waitUntil = useCallback(
    (next: string) => {
      setUntil(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Storage blocked.
      }
    },
    [storageKey],
  );
  return [until, waitUntil] as const;
}

async function post<T>(
  url: string,
  body: object,
): Promise<Partial<T> & { error?: string; code?: string; nextAt?: string; nextAttackAt?: string }> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      // A request that hangs would keep the button locked for good.
      signal: AbortSignal.timeout(POST_TIMEOUT_MS),
    });
    const data = await response.json();
    // A phone whose clock is off would count down from the wrong moment.
    const serverNow = Date.parse(response.headers.get("date") ?? "");
    for (const key of ["nextAt", "nextAttackAt"]) {
      if (!data[key] || !Number.isFinite(serverNow)) continue;
      const waitMs = Math.max(0, Date.parse(data[key]) - serverNow);
      data[key] = new Date(Date.now() + waitMs).toISOString();
    }
    return data;
  } catch {
    return { error: "Network error. Even the war is down." } as Partial<T> & {
      error: string;
    };
  }
}

export function useVoteWorld(theme: ThemeMode) {
  const [shared, setShared] = useState<SharedWorld | null>(null);
  const [ownVote, setOwnVote] = useState<VoteEvent | null>(null);
  const [ownAttack, setOwnAttack] = useState<Attack | null>(null);
  const [nextComplaintAt, waitToComplain] = useWait(NEXT_COMPLAINT_KEY);
  const [nextAttackAt, waitToAttack] = useWait(NEXT_ATTACK_KEY);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [attackStream] = useState(() => new AttackStream());
  const lastShownAtRef = useRef(0);
  const lastNumberRef = useRef<number | null>(null);

  const launch = useCallback(
    (attack: Attack, isOwn: boolean, isLast: boolean) => {
      const from = getCountryByCode(attack.countryCode);
      const to = getCountryByCode(attack.targetCode);
      if (from && to) attackStream.strike({ from, to, isOwn });
      const now = performance.now();
      if (!isLast && now - lastShownAtRef.current < FEED_STEP_MS) return;
      lastShownAtRef.current = now;
      attackStream.show(attack.number);
    },
    [attackStream],
  );

  useEffect(() => {
    let cancelled = false;
    let isFetching = false;
    let lastText = "";
    let strikeTimers: number[] = [];
    let lastTouch = Date.now();
    let lastFetch = 0;

    const refresh = async () => {
      if (isFetching || document.visibilityState !== "visible") return;
      isFetching = true;
      lastFetch = Date.now();
      const world = await (warmWorld ?? fetchWorld());
      warmWorld = null;
      isFetching = false;
      if (cancelled) return;
      if (!world) return; // Unreachable: say nothing rather than "no attacks".

      const text = JSON.stringify(world);
      if (text === lastText) return; // Nothing new, so nothing re-renders.
      lastText = text;
      // Never in the way of a tap or a frame of the globe.
      startTransition(() => {
        setIsLoading(false);
        setShared((previous) =>
          // CDN answers can arrive out of order; a round never comes back.
          previous && previous.roundStartsAt > world.roundStartsAt
            ? previous
            : world,
        );
      });

      // Let other people's attacks fly one after another.
      const seen = lastNumberRef.current;
      lastNumberRef.current = Math.max(
        seen ?? 0,
        world.recentAttacks[0]?.number ?? 0,
      );
      if (seen === null) {
        attackStream.show(lastNumberRef.current);
        return;
      }
      strikeTimers.forEach((timer) => window.clearTimeout(timer));
      const incoming = world.recentAttacks
        .filter(({ number }) => number > seen)
        .slice(0, MAX_STRIKES_PER_REFRESH)
        .reverse();
      const gapMs = Math.min(MAX_STRIKE_GAP_MS, (REFRESH_MS * 0.9) / incoming.length);
      strikeTimers = incoming.map((attack, index) =>
        window.setTimeout(
          () => launch(attack, false, index === incoming.length - 1),
          index * gapMs,
        ),
      );
    };

    const tick = () => {
      const now = Date.now();
      const isIdle = now - lastTouch > IDLE_AFTER_MS;
      if (!isIdle || now - lastFetch >= IDLE_REFRESH_MS - 500) void refresh();
    };
    const handleTouch = () => {
      lastTouch = Date.now();
    };
    const heartbeat = () => {
      if (document.visibilityState !== "visible") return;
      void fetch("/api/presence", { method: "POST", body: getVisitorId() }).catch(
        () => undefined,
      );
    };
    const handleVisible = () => {
      heartbeat();
      void refresh();
    };
    const handleLeave = () => {
      navigator.sendBeacon("/api/presence/leave", getVisitorId());
    };

    handleVisible();
    const refreshTimer = window.setInterval(tick, REFRESH_MS);
    const heartbeatTimer = window.setInterval(heartbeat, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("pagehide", handleLeave);
    window.addEventListener("pointerdown", handleTouch, { passive: true });
    window.addEventListener("keydown", handleTouch, { passive: true });
    return () => {
      cancelled = true;
      strikeTimers.forEach((timer) => window.clearTimeout(timer));
      window.clearInterval(refreshTimer);
      window.clearInterval(heartbeatTimer);
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("pagehide", handleLeave);
      window.removeEventListener("pointerdown", handleTouch);
      window.removeEventListener("keydown", handleTouch);
    };
  }, [attackStream, launch]);

  const world = useMemo(
    () => (shared ? withOwn(shared, ownAttack, ownVote) : null),
    [ownAttack, ownVote, shared],
  );
  const war = world?.war;
  const scoresByCode = useMemo(
    () =>
      war
        ? Object.fromEntries(
            Object.entries(war).map(([code, tally]) => [code, warScore(tally)]),
          )
        : NO_SCORES,
    [war],
  );

  const { rankedCountries, rankByCode, maxScore } = useMemo(() => {
    // Already alphabetical, and the sort is stable, so ties stay in name order.
    const scored = COUNTRIES_BY_NAME.map((country) => ({
      country,
      votes: scoresByCode[country.code] ?? 0,
    })).sort((a, b) => b.votes - a.votes);

    const ranks: Record<string, number> = {};
    const list: RankedCountryItem[] = [];
    let rank = 1;
    for (const [index, { country, votes }] of scored.entries()) {
      if (votes > 0) {
        if (votes < (scored[index - 1]?.votes ?? votes)) rank = index + 1;
        ranks[country.code] = rank;
      }
      list.push({ country, votes, rank: votes > 0 ? rank : 0 });
    }
    return {
      rankedCountries: list,
      rankByCode: ranks,
      maxScore: scored[0]?.votes ?? 0,
    };
  }, [scoresByCode]);

  const countryVisuals = useMemo<Record<string, CountryVoteVisual>>(
    () => {
      const isDark = theme === "dark";
      const tallies = Object.entries(war ?? NO_WAR);
      const maxHits = Math.max(0, ...tallies.map(([, { hits }]) => hits));
      return Object.fromEntries(
        tallies.map(([code, { hits }]) => {
          const votes = scoresByCode[code] ?? 0;
          return [
            code,
            {
              votes,
              hits,
              rank: rankByCode[code] ?? 0,
              colorHex:
                scoreToHeatColor(votes, maxScore, isDark) ??
                hitsToDamageColor(hits, maxHits, isDark) ??
                undefined,
            },
          ];
        }),
      );
    },
    [maxScore, rankByCode, scoresByCode, theme, war],
  );

  const fileComplaint = useCallback(
    async (
      country: CountryDefinition,
      reason: ComplaintReasonId,
      note: string | null,
    ): Promise<FiledComplaint | typeof NICKNAME_NEEDED | null> => {
      if (isBusy) return null;
      setIsBusy(true);
      toast.dismiss();
      const { complaint, error, code, nextAt, nextAttackAt: soonerAt } = await post<{
        complaint: FiledComplaint;
      }>("/api/votes", { countryCode: country.code, reason, note });
      setIsBusy(false);
      if (code === NICKNAME_NEEDED) return NICKNAME_NEEDED;
      if (nextAt) waitToComplain(nextAt);
      if (soonerAt) waitToAttack(soonerAt);
      if (!complaint) {
        toast.error(error ?? "Couldn't file your complaint. Ironic.");
        return null;
      }
      setOwnVote({
        ...complaint,
        id: `own-${complaint.number}`,
        votedAt: new Date().toISOString(),
      });
      return complaint;
    },
    [isBusy, waitToAttack, waitToComplain],
  );

  const attack = useCallback(
    async (
      country: CountryDefinition,
      target: CountryDefinition,
    ): Promise<Attack | typeof NICKNAME_NEEDED | null> => {
      if (isBusy) return null;
      setIsBusy(true);
      toast.dismiss();
      const { attack: made, error, code, nextAt } = await post<{
        attack: Attack;
      }>("/api/war", { countryCode: country.code, targetCode: target.code });
      setIsBusy(false);
      if (code === NICKNAME_NEEDED) return NICKNAME_NEEDED;
      if (nextAt) waitToAttack(nextAt);
      if (!made) {
        toast.error(error ?? "The attack didn't launch. Try again.");
        return null;
      }
      setOwnAttack(made);
      lastNumberRef.current = Math.max(lastNumberRef.current ?? 0, made.number);
      launch(made, true, true);
      return made;
    },
    [isBusy, launch, waitToAttack],
  );

  return {
    attacksToday: world?.attacksToday ?? 0,
    war: war ?? NO_WAR,
    scoresByCode,
    reasonsByCountry: world?.reasonsByCountry ?? NO_REASONS,
    activeUsers: Math.max(1, world?.activeUsers ?? 1),
    recentVotes: world?.recentVotes ?? NO_VOTES,
    recentAttacks: world?.recentAttacks ?? NO_ATTACKS,
    attackStream,
    latestChat: world?.chat ?? null,
    winners: world?.winners ?? NO_WINNERS,
    week: world?.week ?? NO_WEEK,
    lastWeek: world?.lastWeek ?? null,
    roundEndsAt: world?.roundEndsAt ?? null,
    rankedCountries,
    rankByCode,
    countryVisuals,
    nextComplaintAt,
    nextAttackAt,
    isLoading,
    isBusy,
    fileComplaint,
    attack,
  };
}
