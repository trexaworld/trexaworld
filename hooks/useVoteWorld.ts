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

import { useT } from "@/components/LanguageProvider";
import type { CountryVoteVisual } from "@/components/WorldGlobe";
import {
  COUNTRIES,
  getCountryByCode,
  type CountryDefinition,
} from "@/data/countries";
import type { ThemeMode } from "@/hooks/useTheme";
import { learnTime, realNow } from "@/lib/clock";
import { loadShot } from "@/lib/nextShot";
import { fetchEarly } from "@/lib/early";
import { inTime } from "@/lib/inTime";
import { ROUND_MS } from "@/lib/rounds";
import type { Ammo } from "@/lib/ammo";
import { readAmmo } from "@/hooks/useAmmo";
import { AttackStream } from "@/lib/attackStream";
import { HUMAN_NEEDED, NICKNAME_NEEDED } from "@/lib/chatLimits";
import { explainCheck, proveHuman } from "@/lib/humanCheck";
import type { Boost } from "@/lib/boost";
import { forgetInviter, getInviter } from "@/lib/invite";
import {
  connectLive,
  HAS_LIVE,
  isLive,
  onLive,
  type LiveMessage,
  type SharedWorld,
} from "@/lib/live";
import type { LiveNews } from "@/lib/liveServer";
import { hitsToDamageColor, scoreToHeatColor } from "@/lib/utils";
import { cleanVisitorId } from "@/lib/visitorId";
import { compareInRace, warScore, withAttack, type Attack } from "@/lib/war";
import type { WorldSnapshot } from "@/lib/voteStore";

export interface RankedCountryItem {
  country: CountryDefinition;
  votes: number;
  rank: number;
}

const VISITOR_ID_KEY = "ms_visitor_id_v1";
const NEXT_ATTACK_KEY = "ms_next_attack_v1";
const REFRESH_MS = 4_000;
const POST_TIMEOUT_MS = 12_000;
/** A page nobody has touched for a minute asks less often. */
const IDLE_AFTER_MS = 60_000;
const IDLE_REFRESH_MS = 16_000;
/** After the bell: the first answer may still be from before it. */
const BELL_CHECKS_MS = [600, 2_200, 4_500] as const;
const HEARTBEAT_MS = 40_000;
/** A calm war sends one at a time; a crowd fills the sky. */
const MAX_STRIKE_GAP_MS = 900;
const MAX_STRIKES_PER_REFRESH = 16;
/** Live news comes in small bundles; the next one is never far away. */
const LIVE_STRIKE_WINDOW_MS = 600;
/** As many as the server sends, so the two always agree. */
const RECENT_ATTACKS = 20;
const RECENT_CHAT = 3;
/** Older news is in the totals by now, or a moderator took it away. */
const NEWS_KEPT_MS = 20_000;
/** However many fly, the feed stays slow enough to read. */
const FEED_STEP_MS = 700;
const COUNTRIES_BY_NAME = [...COUNTRIES].sort((a, b) =>
  a.name.localeCompare(b.name, "en"),
);
const NO_WAR: WorldSnapshot["war"] = {};
const NO_SCORES: Readonly<Record<string, number>> = {};
const NO_ATTACKS: Attack[] = [];
const NO_PAST_WEEKS: WorldSnapshot["pastWeeks"] = [];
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
    return await inTime(
      fetchEarly("/api/votes").then(async (response) => {
        if (!response.ok) return null;
        learnTime(response);
        const world = (await response.json()) as Partial<SharedWorld>;
        // Half an answer is none: the last real numbers stay.
        return world.recentAttacks && world.war ? (world as SharedWorld) : null;
      }),
    );
  } catch {
    return null; // Offline for a moment: keep the last real numbers.
  }
}

// Started with the script, before React has rendered anything.
let warmWorld = typeof window === "undefined" ? null : fetchWorld();

/** What was thrown, by attack: the totals can be a moment behind. */
const thrown = new Map<number, Ammo>();
const THROWN_KEPT = 200;

function remember(attacks: readonly Attack[]) {
  for (const { number, ammo } of attacks) if (ammo) thrown.set(number, ammo);
  for (const number of thrown.keys()) {
    if (thrown.size <= THROWN_KEPT) break;
    thrown.delete(number);
  }
}

/** Whether a full list of the newest entries is still missing this one. */
function isMissing(numbers: number[], number: number, limit: number): boolean {
  if (numbers.includes(number)) return false;
  // Older than a full list means it was counted long ago.
  return numbers.length < limit || number > Math.min(...numbers);
}

/** Adds what just happened, unless the totals already contain it. */
function withNews(
  world: SharedWorld,
  { attacks = [], chat = [] }: LiveNews,
): SharedWorld {
  const next = { ...world };
  for (const attack of attacks) {
    const numbers = next.recentAttacks.map(({ number }) => number);
    if (!isMissing(numbers, attack.number, RECENT_ATTACKS)) continue;
    next.recentAttacks = [attack, ...next.recentAttacks]
      .sort((a, b) => b.number - a.number)
      .slice(0, RECENT_ATTACKS);
    next.attacksToday += 1;
    if (attack.at >= world.roundStartsAt && attack.at < world.roundEndsAt) {
      next.war = withAttack(next.war, attack);
    }
  }
  const fresh = chat.filter(({ seq }) =>
    isMissing(next.chat.map((message) => message.seq), seq, RECENT_CHAT),
  );
  if (fresh.length > 0) {
    next.chat = [...next.chat, ...fresh]
      .sort((a, b) => a.seq - b.seq)
      .slice(-RECENT_CHAT);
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

/** A phone between two masts is back in a moment. */
const RECONNECT_MS = 900;

/** A wait somebody still stands in front of. */
const SOON_MS = 90_000;

/** Long enough to read, and no shorter than the others. */
const readingMs = (text: string) => Math.max(4_000, 1_500 + text.length * 65);

async function post<T>(
  url: string,
  body: object,
  isProven = false,
  isReconnected = false,
): Promise<Partial<T> & { error?: string; code?: string; nextAt?: string; isUnsure?: boolean }> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      // A request that hangs would keep the button locked for good.
      signal: AbortSignal.timeout(POST_TIMEOUT_MS),
    });
    const data = await response.json();
    if (data.code === HUMAN_NEEDED && !isProven && (await proveHuman())) {
      return await post<T>(url, body, true, isReconnected);
    }
    // A phone whose clock is off would count down from the wrong moment.
    const serverNow = Date.parse(response.headers.get("date") ?? "");
    if (data.nextAt && Number.isFinite(serverNow)) {
      const waitMs = Math.max(0, Date.parse(data.nextAt) - serverNow);
      data.nextAt = new Date(Date.now() + waitMs).toISOString();
    }
    return data;
  } catch (error) {
    // The server lets one through per wait, so asking again can't hit twice.
    if (!isReconnected && error instanceof TypeError) {
      await new Promise((resolve) => window.setTimeout(resolve, RECONNECT_MS));
      // The first one may have got through, with only its answer lost.
      return { ...(await post<T>(url, body, isProven, true)), isUnsure: true };
    }
    return { error: "Network error. Even the war is down." } as Partial<T> & {
      error: string;
    };
  }
}

export function useVoteWorld(
  theme: ThemeMode,
  onBoost: (boost: Boost | null | undefined) => void,
) {
  const t = useT();
  const [shared, setShared] = useState<SharedWorld | null>(null);
  const [online, setOnline] = useState<number | null>(null);
  const [nextAttackAt, waitToAttack] = useWait(NEXT_ATTACK_KEY);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const isSecondTry = useRef(false);
  const [attackStream] = useState(() => new AttackStream());
  const lastShownAtRef = useRef(0);
  const lastNumberRef = useRef<number | null>(null);
  /** Kept a while, because totals read a moment earlier may lack it. */
  const newsRef = useRef<Array<{ news: LiveNews; until: number }>>([]);

  const addNews = useCallback((news: LiveNews) => {
    if (news.attacks) remember(news.attacks);
    const now = Date.now();
    newsRef.current = [
      ...newsRef.current.filter(({ until }) => until > now),
      { news, until: now + NEWS_KEPT_MS },
    ];
    startTransition(() =>
      setShared((world) => (world ? withNews(world, news) : world)),
    );
  }, []);

  const launch = useCallback(
    (attack: Attack, isOwn: boolean, isLast: boolean) => {
      const from = getCountryByCode(attack.countryCode);
      const to = getCountryByCode(attack.targetCode);
      if (from && to) attackStream.strike({ from, to, isOwn, ammo: attack.ammo });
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

    /** Lets other people's attacks fly one after another. */
    const strike = (attacks: readonly Attack[], windowMs: number) => {
      const seen = lastNumberRef.current;
      const newest = Math.max(0, ...attacks.map(({ number }) => number));
      lastNumberRef.current = Math.max(seen ?? 0, newest);
      if (seen === null || document.visibilityState !== "visible") {
        attackStream.show(lastNumberRef.current);
        return;
      }
      const incoming = attacks
        .filter(({ number }) => number > seen)
        .sort((a, b) => a.number - b.number)
        .slice(-MAX_STRIKES_PER_REFRESH);
      if (incoming.length === 0) return;
      strikeTimers.forEach((timer) => window.clearTimeout(timer));
      const gapMs = Math.min(MAX_STRIKE_GAP_MS, windowMs / incoming.length);
      strikeTimers = incoming.map((attack, index) =>
        window.setTimeout(
          () => launch(attack, false, index === incoming.length - 1),
          index * gapMs,
        ),
      );
    };

    const receiveWorld = (totals: SharedWorld) => {
      const world: SharedWorld = {
        ...totals,
        recentAttacks: totals.recentAttacks.map((attack) => ({
          ...attack,
          ammo: attack.ammo ?? thrown.get(attack.number),
        })),
      };
      const text = JSON.stringify(world);
      if (text !== lastText) {
        // Nothing new means nothing re-renders.
        lastText = text;
        const now = Date.now();
        const fresh = newsRef.current.filter(({ until }) => until > now);
        // Never in the way of a tap or a frame of the globe.
        startTransition(() => {
          setIsLoading(false);
          setShared((previous) =>
            // CDN answers can arrive out of order; a round never comes back.
            previous && previous.roundStartsAt > world.roundStartsAt
              ? previous
              : fresh.reduce((sum, { news }) => withNews(sum, news), world),
          );
        });
      }
      strike(world.recentAttacks, REFRESH_MS * 0.9);
    };

    let bellTimers: number[] = [];
    /** How wrong the clock was thought to be when the bell was set. */
    let bellAheadMs = 0;
    const refresh = async () => {
      if (isFetching || document.visibilityState !== "visible") return;
      isFetching = true;
      lastFetch = Date.now();
      const world = await (warmWorld ?? fetchWorld());
      warmWorld = null;
      isFetching = false;
      if (!cancelled && Math.abs(Date.now() - realNow() - bellAheadMs) > 1_000) waitForBell();
      // Unreachable: say nothing rather than "no attacks".
      if (world && !cancelled) receiveWorld(world);
    };

    const receiveLive = ({ online: count, world, ...news }: LiveMessage) => {
      if (count !== undefined) setOnline(count);
      if (news.attacks || news.chat) addNews(news);
      if (news.attacks) strike(news.attacks, LIVE_STRIKE_WINDOW_MS);
      if (world) receiveWorld(world);
    };

    const tick = () => {
      if (isLive()) return; // News comes by itself.
      const now = Date.now();
      const isIdle = now - lastTouch > IDLE_AFTER_MS;
      if (!isIdle || now - lastFetch >= IDLE_REFRESH_MS - 500) void refresh();
    };
    const handleTouch = () => {
      lastTouch = Date.now();
    };
    const heartbeat = () => {
      if (isLive() || document.visibilityState !== "visible") return;
      setOnline(null);
      void fetch("/api/presence", { method: "POST", body: getVisitorId() }).catch(
        () => undefined,
      );
    };
    const handleVisible = () => {
      if (isLive()) return;
      // The live line counts visitors; reporting is for when it stays away.
      if (!HAS_LIVE) heartbeat();
      void refresh();
    };
    const handleLeave = () => {
      if (HAS_LIVE) return;
      navigator.sendBeacon("/api/presence/leave", getVisitorId());
    };

    // Everybody waits for the winner, so nobody waits for the next round of news.
    const waitForBell = () => {
      bellTimers.forEach((timer) => window.clearTimeout(timer));
      bellAheadMs = Date.now() - realNow();
      const left = ROUND_MS - (realNow() % ROUND_MS);
      // Not all phones in the very same instant.
      const spread = Math.random() * 500;
      bellTimers = BELL_CHECKS_MS.map((delay) =>
        window.setTimeout(() => void refresh(), left + delay + spread),
      );
      bellTimers.push(window.setTimeout(waitForBell, left + 10_000));
    };
    waitForBell();

    handleVisible();
    const stopListening = onLive(receiveLive);
    const hangUp = connectLive(getVisitorId(), () => {
      // Catch up on what happened while the line was down.
      if (Date.now() - lastFetch > REFRESH_MS) void refresh();
    });
    const refreshTimer = window.setInterval(tick, REFRESH_MS);
    const heartbeatTimer = window.setInterval(heartbeat, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("pagehide", handleLeave);
    window.addEventListener("pointerdown", handleTouch, { passive: true });
    window.addEventListener("keydown", handleTouch, { passive: true });
    return () => {
      cancelled = true;
      stopListening();
      hangUp();
      strikeTimers.forEach((timer) => window.clearTimeout(timer));
      bellTimers.forEach((timer) => window.clearTimeout(timer));
      window.clearInterval(refreshTimer);
      window.clearInterval(heartbeatTimer);
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("pagehide", handleLeave);
      window.removeEventListener("pointerdown", handleTouch);
      window.removeEventListener("keydown", handleTouch);
    };
  }, [addNews, attackStream, launch]);

  const world = shared;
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
    // Already alphabetical, and the sort is stable, so the rest stays in name order.
    const none = { attacks: 0, hits: 0 };
    const scored = COUNTRIES_BY_NAME.map((country) => ({
      country,
      votes: scoresByCode[country.code] ?? 0,
    })).sort((a, b) =>
      compareInRace(war?.[a.country.code] ?? none, war?.[b.country.code] ?? none),
    );

    const ranks: Record<string, number> = {};
    const list: RankedCountryItem[] = [];
    let rank = 1;
    for (const [index, { country, votes }] of scored.entries()) {
      if (votes > 0) {
        // Only one can win the hour, so first place is never shared.
        if (index > 0 && (votes < scored[index - 1].votes || votes === scored[0].votes)) {
          rank = index + 1;
        }
        ranks[country.code] = rank;
      }
      list.push({ country, votes, rank: votes > 0 ? rank : 0 });
    }
    return {
      rankedCountries: list,
      rankByCode: ranks,
      maxScore: scored[0]?.votes ?? 0,
    };
  }, [scoresByCode, war]);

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

  const attack = useCallback(
    async (
      country: CountryDefinition,
      target: CountryDefinition,
    ): Promise<Attack | typeof NICKNAME_NEEDED | null> => {
      if (isBusy) return null;
      setIsBusy(true);
      toast.dismiss();
      explainCheck(t("Quick bot check. Tap the box and your attack goes off."));
      const invitedBy = getInviter();
      const { attack: made, boost, error, code, nextAt, isUnsure } = await post<{
        attack: Attack;
        boost: Boost | null;
      }>("/api/war", {
        countryCode: country.code,
        targetCode: target.code,
        ammo: readAmmo(),
        ...(invitedBy && { invitedBy }),
      });
      setIsBusy(false);
      if (code === NICKNAME_NEEDED) return NICKNAME_NEEDED;
      if (nextAt) waitToAttack(nextAt);
      if (!made) {
        const text = t(error ?? "The attack didn't launch. Try again.");
        toast.error(text, { duration: readingMs(text) });
        // Somebody else took the turn: the press still counts, as soon as it can.
        // Only once, so a page left open does not go on asking.
        const isSoon = !isUnsure && nextAt !== undefined && Date.parse(nextAt) - Date.now() < SOON_MS;
        isSecondTry.current = isSoon && !isSecondTry.current;
        if (isSecondTry.current) loadShot();
        return null;
      }
      isSecondTry.current = false;
      if (invitedBy) forgetInviter();
      onBoost(boost);
      addNews({ attacks: [made] });
      lastNumberRef.current = Math.max(lastNumberRef.current ?? 0, made.number);
      launch(made, true, true);
      return made;
    },
    [addNews, isBusy, launch, onBoost, waitToAttack, t],
  );

  /** A faster pace for an answer. Says what went wrong, or null. */
  const answer = useCallback(
    async (country: CountryDefinition, body: string): Promise<string | null> => {
      const { boost, error, code, nextAt } = await post<{ boost: Boost | null }>("/api/answer", {
        countryCode: country.code,
        body,
      });
      onBoost(boost);
      if (nextAt) waitToAttack(nextAt);
      if (code === NICKNAME_NEEDED) return NICKNAME_NEEDED;
      return boost && !error ? null : (error ?? "That didn't send. Try again.");
    },
    [onBoost, waitToAttack],
  );

  return {
    attacksToday: world?.attacksToday ?? 0,
    war: war ?? NO_WAR,
    scoresByCode,
    // 0 until it is known.
    activeUsers: online === null && !world ? 0 : Math.max(1, online ?? world?.activeUsers ?? 1),
    recentAttacks: world?.recentAttacks ?? NO_ATTACKS,
    attackStream,
    latestChat: world?.chat ?? null,
    winners: world?.winners ?? NO_WINNERS,
    week: world?.week ?? NO_WEEK,
    lastWeek: world?.lastWeek ?? null,
    // Missing in an answer from before there were any.
    pastWeeks: world?.pastWeeks ?? NO_PAST_WEEKS,
    roundEndsAt: world?.roundEndsAt ?? null,
    rankedCountries,
    rankByCode,
    countryVisuals,
    nextAttackAt,
    isLoading,
    isBusy,
    attack,
    answer,
  };
}
