"use client";

import dynamic from "next/dynamic";
import { toast } from "sonner";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useT } from "@/components/LanguageProvider";
import { Flag } from "@/components/Flag";
import type { RankingPeriod } from "@/components/LeaderboardDrawer";
import { FloatingDock, type DockTabId } from "@/components/FloatingDock";
import type { ShownPlayer } from "@/components/PlayerSheet";
import { ChatBar } from "@/components/ChatBar";
import { ChatPeek } from "@/components/ChatPeek";
import { HitPop, type Climb } from "@/components/HitPop";
import { HurtFlash } from "@/components/HurtFlash";
import { PanelOnItsWay } from "@/components/PanelOnItsWay";
import { MomentPop } from "@/components/MomentPop";
import { TopHud } from "@/components/TopHud";
import { VictoryMoment } from "@/components/VictoryMoment";
import { WarBar } from "@/components/WarBar";
import { WelcomeFlag } from "@/components/WelcomeFlag";
import { WorldGlobe } from "@/components/WorldGlobe";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import { useChatPeek } from "@/hooks/useChatPeek";
import { useCoinStats } from "@/hooks/useCoin";
import { useMenuPin } from "@/hooks/useMenuPin";
import { useNickname } from "@/hooks/useNickname";
import { strikeLine } from "@/lib/ammo";
import { keepHumanPass, proveHumanEarly } from "@/lib/humanCheck";
import { getSuggestedWords, suggestName } from "@/lib/suggestName";
import { ANSWER_MINUTES, ANSWER_PACE_SECONDS } from "@/lib/boost";
import { MISSIONS, recordMissions } from "@/lib/missions";
import { useCountriesInNewYear } from "@/lib/newYear";
import { useNewYearNews } from "@/hooks/useNewYearNews";
import { useWarMoments } from "@/hooks/useWarMoments";
import { useAwayNews, type AwayNews } from "@/hooks/useAwayNews";
import { useFreshPage } from "@/hooks/useFreshPage";
import { useBoost, useBoostOver, useOwnCode, useSpeedHint } from "@/hooks/useInvite";
import { useReadyAlert } from "@/hooks/useReadyAlert";
import { useWarSounds } from "@/hooks/useSound";
import { useTheme } from "@/hooks/useTheme";
import { MissionBadge, MissionSteps } from "@/components/MissionNote";
import { announceVictory, useWinnerNews, type Victory } from "@/hooks/useWinnerNews";
import { useVoteWorld, type RankedCountryItem } from "@/hooks/useVoteWorld";
import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import { X_HANDLE } from "@/lib/brand";
import { readCareer, recordAttack } from "@/lib/career";
import type { Translate } from "@/lib/languages/translate";
import { loadShot } from "@/lib/nextShot";
import { playVictory } from "@/lib/sound";
import { keepTrying } from "@/lib/keepTrying";
import { mayAskToShare, postOnX } from "@/lib/share";
import { ATTACK_POINTS, HIT_POINTS } from "@/lib/war";
import { parseAskSlug } from "@/lib/ask";
import { parseWarSlug, warPath } from "@/lib/warLink";

const loadCountryDrawer = keepTrying(() => import("@/components/CountryDrawer"));
const loadLeaderboard = keepTrying(() => import("@/components/LeaderboardDrawer"));
const loadAsk = keepTrying(() => import("@/components/AskDrawer"));
const loadAnswer = keepTrying(() => import("@/components/AnswerSheet"));
const loadChat = keepTrying(() => import("@/components/ChatDrawer"));
const loadCoin = keepTrying(() => import("@/components/CoinDrawer"));
const loadAbout = keepTrying(() => import("@/components/AboutDrawer"));
const loadInstall = keepTrying(() => import("@/components/InstallSheet"));
const loadHolder = keepTrying(() => import("@/components/HolderSheet"));
const loadNickname = keepTrying(() => import("@/components/NicknameSheet"));
const loadProfile = keepTrying(() => import("@/components/ProfileSheet"));
const loadPlayer = keepTrying(() => import("@/components/PlayerSheet"));
const loadSearch = keepTrying(() => import("@/components/CountrySearchModal"));

const CountryDrawer = dynamic(loadCountryDrawer, { ssr: false, loading: PanelOnItsWay });
const LeaderboardDrawer = dynamic(loadLeaderboard, { ssr: false, loading: PanelOnItsWay });
const AskDrawer = dynamic(loadAsk, { ssr: false, loading: PanelOnItsWay });
const AnswerSheet = dynamic(loadAnswer, { ssr: false, loading: PanelOnItsWay });
const ChatDrawer = dynamic(loadChat, { ssr: false, loading: PanelOnItsWay });
const CoinDrawer = dynamic(loadCoin, { ssr: false, loading: PanelOnItsWay });
const AboutDrawer = dynamic(loadAbout, { ssr: false, loading: PanelOnItsWay });
const InstallSheet = dynamic(loadInstall, { ssr: false, loading: PanelOnItsWay });
const HolderSheet = dynamic(loadHolder, { ssr: false, loading: PanelOnItsWay });
const NicknameSheet = dynamic(loadNickname, { ssr: false, loading: PanelOnItsWay });
const ProfileSheet = dynamic(loadProfile, { ssr: false, loading: PanelOnItsWay });
const PlayerSheet = dynamic(loadPlayer, { ssr: false, loading: PanelOnItsWay });
const CountrySearchModal = dynamic(loadSearch, { ssr: false, loading: PanelOnItsWay });

const HOME_KEY = "ms_home_v1";
const EARLY_CHECK_MS = 400;
/** A globe that takes longer no longer holds up the bot check. */
const SLOW_MAP_MS = 2_000;
/** Some devices cannot draw it at all. By then the rest goes on without it. */
const NO_MAP_MS = 9_000;
/** The points have jumped out of the blast by then, and nothing covers them. */
const AFTER_HIT_MS = 3_300;
/** And after the crown, when the hit took it: see MomentPop. */
const AFTER_CROWN_MS = 6_500;
const WELCOMED_KEY = "ms_welcomed_v2";
const NAME_HINT_KEY = "ms_name_hint_v1";

/** The site named whoever plays in this browser, which they may not know yet. */
function rememberNamed() {
  try {
    window.localStorage.setItem(NAME_HINT_KEY, "named");
  } catch {
    // Private mode: they find it in the profile.
  }
}

/**
 * True once, and only where the nickname was made: another device on the same
 * connection plays under it as well, but cannot change it.
 */
function mayShowName(): boolean {
  try {
    if (window.localStorage.getItem(NAME_HINT_KEY) !== "named") return false;
    window.localStorage.setItem(NAME_HINT_KEY, "shown");
    return true;
  } catch {
    return false;
  }
}

function readWelcomed(): string | null {
  try {
    return typeof window === "undefined"
      ? null
      : window.localStorage.getItem(WELCOMED_KEY);
  } catch {
    return null;
  }
}



/** What comes after /w/ or /a/ in the link that was followed here. */
function readSlug(kind: "w" | "a"): string | null {
  if (typeof window === "undefined") return null;
  const { pathname, hash } = window.location;
  // After the "#" once they were sent on to their own language.
  const [, found, slug] = /^[/#]([wa])\/([\w-]+)/.exec(hash || pathname) ?? [];
  return found === kind && slug ? slug : null;
}

function readLinked() {
  const slug = readSlug("w");
  return slug ? parseWarSlug(slug) : null;
}

/** The answer somebody posted, to be read on and asked again. */
function readLinkedAnswer() {
  const slug = readSlug("a");
  const link = slug ? parseAskSlug(slug) : null;
  return link && { question: link.question, answer: link.index, rank: Number(link.rank) };
}

const PANELS = [
  "country",
  "leaderboard",
  "ask",
  "answer",
  "chat",
  "coin",
  "about",
  "install",
  "nickname",
  "profile",
  "holder",
  "player",
  "search",
] as const;
type LazyPanel = (typeof PANELS)[number];
const PANEL_LOADERS: Record<LazyPanel, () => Promise<unknown>> = {
  country: loadCountryDrawer,
  leaderboard: loadLeaderboard,
  ask: loadAsk,
  answer: loadAnswer,
  chat: loadChat,
  coin: loadCoin,
  about: loadAbout,
  install: loadInstall,
  nickname: loadNickname,
  profile: loadProfile,
  holder: loadHolder,
  player: loadPlayer,
  search: loadSearch,
};
const PANEL_GAP_MS = 350;

/** What the visitor is choosing a country for. */
type Search = "browse" | "home" | "target";
const SEARCH_TITLES: Record<Search, string> = {
  browse: "Find a country",
  home: "Fight for",
  target: "Attack who?",
};

/** One line about the race, e.g. "3 points behind Germany". */
function describeStanding(
  t: Translate,
  ranked: readonly RankedCountryItem[],
  code: string,
): string {
  const score = ranked.find((entry) => entry.country.code === code)?.votes ?? 0;
  if (score === 0) return t("No points this hour");
  // Below zero, the next one up is a country that is not even playing.
  const rival = ranked.findLast((entry) => entry.votes > Math.max(0, score));
  if (rival) {
    return t("{n} point behind {country}|{n} points behind {country}", {
      n: rival.votes - score,
      country: rival.country.name,
    });
  }
  if (score < 0) return t("No points this hour");
  const runnerUp = ranked.find((entry) => entry.country.code !== code);
  const lead = score - (runnerUp?.votes ?? 0);
  if (lead === 0 && ranked[0]?.country.code !== code) {
    return t("{n} more attack takes the lead|{n} more attacks take the lead", { n: 1 });
  }
  return lead > 0
    ? t("Winning by {n} point|Winning by {n} points", { n: lead })
    : t("Tied for first with {country}", { country: runnerUp?.country.name ?? "" });
}

/** Where an attack takes a country in this hour's ranking, if it moves up at all. */
function climbOf(
  ranked: readonly RankedCountryItem[],
  code: string,
  targetCode: string,
): Climb | null {
  const entry = ranked.find(({ country }) => country.code === code);
  const own = entry?.votes ?? 0;
  const from = entry?.rank ?? 0;
  let to = 1;
  let best = 0;
  let level = 0;
  for (const { country, votes } of ranked) {
    if (country.code === code) continue;
    const after = country.code === targetCode ? votes - HIT_POINTS : votes;
    if (after > Math.max(0, own + ATTACK_POINTS)) to += 1;
    if (after === own + ATTACK_POINTS) level += 1;
    best = Math.max(best, after);
  }
  // Level with the first is behind it: they were there before.
  if (best === own + ATTACK_POINTS) to += level;
  if (own + ATTACK_POINTS <= 0) return null;
  // Without points there was no place to climb from.
  if (own <= 0) return { from: null, to };
  return to < from ? { from, to } : null;
}

/** Whether one more attack brings a country to the top, alone; the first of an hour does. */
function takesLead(
  ranked: readonly RankedCountryItem[],
  code: string,
  targetCode: string,
): boolean {
  let own = 0;
  let before = 0;
  let after = 0;
  for (const { country, votes } of ranked) {
    if (country.code === code) {
      own = votes;
      continue;
    }
    before = Math.max(before, votes);
    after = Math.max(after, country.code === targetCode ? votes - HIT_POINTS : votes);
  }
  return own <= before && own + ATTACK_POINTS > after;
}

export default function HomePage() {
  const t = useT();
  const confirmNickname = useCallback(() => void toast(t("Nickname saved")), [t]);
  const { boostPace, boostEndsAt, receiveBoost } = useBoost();
  const { theme, isDark, toggleTheme } = useTheme();
  const {
    war,
    scoresByCode,
    attacksToday,
    activeUsers,
    recentAttacks,
    winners,
    week,
    lastWeek,
    pastWeeks,
    latestChat,
    roundEndsAt,
    rankedCountries,
    rankByCode,
    countryVisuals,
    attackStream,
    nextAttackAt,
    isLoading,
    isBusy,
    attack,
    answer,
  } = useVoteWorld(theme, receiveBoost);

  useReadyAlert(nextAttackAt);
  useFreshPage();
  const {
    nickname,
    isHolder,
    setIsHolder,
    locatedCode,
    blocked,
    needsCheck,
    claimNickname,
    joinAs,
    forgetNickname,
  } = useNickname(receiveBoost);
  useOwnCode(nickname);
  // What waits for a nickname; the sheet is open while it is set.
  const [pending, setPending] = useState<{ run: () => void } | null>(null);
  // Everyone starts for the country they are in. They may switch, but where
  // they are connected from is then shown to everybody.
  const [chosenHome, setChosenHome] = useState<CountryDefinition | null>(null);
  const located = (locatedCode && getCountryByCode(locatedCode)) || null;
  // The side they chose on an earlier visit. It outlives a reload, or every
  // update of the site would send them back to where they are.
  const [savedHome, setSavedHome] = useState<CountryDefinition | null>(null);
  const home =
    locatedCode === undefined ? null : (chosenHome ?? savedHome ?? located);
  const origin = located && home && located.code !== home.code ? located : null;
  const originCode = origin?.code ?? null;
  // On the first visit only; a change of sides gets a note instead. No side is known until the page has
  // hydrated, so reading storage here can't change what the server rendered.
  const [welcomed, setWelcomed] = useState(readWelcomed);
  const isWelcoming = home !== null && welcomed === null;
  const { isPinned, startMoving, showMenu, togglePin } = useMenuPin();
  const handleTogglePin = useCallback(() => {
    toast(
      togglePin() ? t("Menu always stays") : t("Menu hides while you move the map"),
    );
  }, [t, togglePin]);
  const {
    messages: peekMessages,
    hasPeek,
    hasNewChat,
    endPeek,
    markSeen: markChatSeen,
  } = useChatPeek(latestChat);
  const homeCode = home?.code ?? null;
  const endWelcome = useCallback(() => {
    setWelcomed(homeCode);
    try {
      if (homeCode) window.localStorage.setItem(WELCOMED_KEY, homeCode);
    } catch {
      // Private mode: the flag just comes back next time.
    }
  }, [homeCode]);
  const [activeTab, setActiveTab] = useState<DockTabId>("map");
  const coinStats = useCoinStats(activeTab === "coin");
  /** The country they chose last; the attack button follows it. */
  const [linked] = useState(readLinked);
  const [linkedAnswer] = useState(readLinkedAnswer);
  // Whoever comes from "Poland won the hour" starts by aiming at Poland.
  const [aim, setAim] = useState<CountryDefinition | null>(
    linked && !linked.needsBackup ? linked.country : null,
  );
  const calledBy = linked?.needsBackup ? linked.country.code : null;
  const [selectedCountry, setSelectedCountry] =
    useState<CountryDefinition | null>(null);
  const [homeSignal, setHomeSignal] = useState(0);
  const [isTabSwap, setIsTabSwap] = useState(false);
  const [search, setSearch] = useState<{ open: boolean; mode: Search }>({
    open: false,
    mode: "browse",
  });
  const [rankingPeriod, setRankingPeriod] = useState<RankingPeriod>("hour");
  const [isInstallOpen, setIsInstallOpen] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [isMapLate, setIsMapLate] = useState(false);
  useEffect(() => {
    if (isMapReady) return;
    const timer = window.setTimeout(() => setIsMapLate(true), NO_MAP_MS);
    return () => window.clearTimeout(timer);
  }, [isMapReady]);
  const canBuildPanels = isMapReady || isMapLate;
  const [mounted, setMounted] = useState<ReadonlySet<LazyPanel>>(new Set());

  const mountPanel = useCallback((panel: LazyPanel) => {
    setMounted((prev) => (prev.has(panel) ? prev : new Set(prev).add(panel)));
  }, []);

  // The bot check, out of the way before the first attack: it takes several
  // seconds, and many press sooner. Behind the welcome nobody sees a stutter;
  // otherwise it lets the globe go first, but not for long.
  const isCheckDue = useRef(true);
  useEffect(() => {
    if (!needsCheck || !isCheckDue.current) return;
    const timer = window.setTimeout(
      () => {
        isCheckDue.current = false;
        void proveHumanEarly();
      },
      isMapReady || isWelcoming ? EARLY_CHECK_MS : SLOW_MAP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isMapReady, isWelcoming, needsCheck]);
  const hasPass = locatedCode !== undefined && !needsCheck && !blocked;
  useEffect(() => {
    if (hasPass) keepHumanPass();
  }, [hasPass]);

  // Build the closed panels once the globe is up, so the first tap only has to
  // slide something into view. The country card comes first, the rest one by
  // one: all at once would freeze a phone just as someone starts tapping.
  useEffect(() => {
    if (!canBuildPanels) return;
    let isStopped = false;
    const pause = (ms: number) =>
      new Promise((resolve) => window.setTimeout(resolve, ms));
    const build = async () => {
      if (linkedAnswer && readSlug("a")) {
        await loadAsk().catch(() => undefined);
        if (isStopped) return;
        mountPanel("ask");
        // Only once: a reload later on is somebody in the middle of the game.
        const { pathname, search, hash } = window.location;
        window.history.replaceState(window.history.state, "", (hash ? pathname : "/") + search);
        await pause(PANEL_GAP_MS);
        if (isStopped) return;
        setActiveTab((tab) => (tab === "map" ? "ask" : tab));
      }
      for (const panel of PANELS) {
        await PANEL_LOADERS[panel]().catch(() => undefined);
        if (isStopped) return;
        startTransition(() => mountPanel(panel));
        await pause(PANEL_GAP_MS);
        if (isStopped) return;
      }
    };
    void build();
    return () => {
      isStopped = true;
    };
  }, [canBuildPanels, linkedAnswer, mountPanel]);

  // The world appears by day, then night falls.
  const openInstall = useCallback(() => {
    mountPanel("install");
    setIsInstallOpen(true);
  }, [mountPanel]);
  const closeInstall = useCallback(() => setIsInstallOpen(false), []);

  const openSearch = useCallback(
    (mode: Search) => {
      mountPanel("search");
      setSearch({ open: true, mode });
    },
    [mountPanel],
  );
  const browse = useCallback(() => openSearch("browse"), [openSearch]);
  const pickHome = useCallback(() => openSearch("home"), [openSearch]);
  const pickTarget = useCallback(() => openSearch("target"), [openSearch]);
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        browse();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [browse]);

  const selectCountry = useCallback(
    (country: CountryDefinition) => {
      mountPanel("country");
      setSelectedCountry(country);
      // Looking at your own side keeps the target you had.
      if (country.code !== homeCode && country.code !== originCode) setAim(country);
      setIsTabSwap(false);
      setActiveTab("map");
    },
    [homeCode, mountPanel, originCode],
  );

  const handleTabChange = useCallback(
    (pressed: DockTabId) => {
      // Pressing the open page's tab again puts it away.
      const tab = pressed === activeTab ? "map" : pressed;
      if (tab !== "map") mountPanel(tab);
      if (tab === "chat") endPeek();
      // Tapping the current tab goes back to its start, as on iOS.
      if (tab === "map" && activeTab === "map") setHomeSignal((n) => n + 1);
      setIsTabSwap(pressed !== activeTab);
      setSelectedCountry(null);
      setActiveTab(tab);
    },
    [activeTab, endPeek, mountPanel],
  );

  const openChat = useCallback(() => handleTabChange("chat"), [handleTabChange]);
  const openCoin = useCallback(() => handleTabChange("coin"), [handleTabChange]);

  const backToMap = useCallback(() => {
    setIsTabSwap(false);
    setActiveTab("map");
  }, []);
  const closeCountry = useCallback(() => setSelectedCountry(null), []);
  const aimAt = useCallback((country: CountryDefinition) => {
    setAim(country);
    setSelectedCountry(null);
  }, []);
  const closeSearch = useCallback(
    () => setSearch((prev) => ({ ...prev, open: false })),
    [],
  );
  const handleMapReady = useCallback(() => setIsMapReady(true), []);
  // A tap on the sea closes what is open and brings the menu back.
  const clearSelection = useCallback(() => {
    setSelectedCountry(null);
    setActiveTab("map");
    showMenu();
  }, [showMenu]);

  const askNickname = useCallback(
    (run: () => void) => {
      forgetNickname();
      mountPanel("nickname");
      setPending({ run });
    },
    [forgetNickname, mountPanel],
  );
  const [isAnswerOpen, setIsAnswerOpen] = useState(false);
  const closeAnswer = useCallback(() => setIsAnswerOpen(false), []);
  const openAnswer = useCallback(() => {
    const show = () => {
      // A message on top would cover the question on a small phone.
      toast.dismiss();
      mountPanel("answer");
      setIsAnswerOpen(true);
    };
    // An answer carries a name, so that comes first.
    if (nickname) show();
    else askNickname(show);
  }, [askNickname, mountPanel, nickname]);
  useBoostOver(boostPace, isHolder, openAnswer);
  useSpeedHint(nextAttackAt, !isHolder && boostPace === null && !isAnswerOpen, openAnswer);
  const sendAnswer = useCallback(
    async (text: string) => {
      if (!home) return "Pick your country";
      const problem = await answer(home, text);
      if (problem === NICKNAME_NEEDED) {
        askNickname(() => undefined);
        return "Pick a nickname first.";
      }
      if (problem) return problem;
      setIsAnswerOpen(false);
      toast.success(
        t("You attack every {seconds} seconds for {minutes} minutes", {
          seconds: ANSWER_PACE_SECONDS,
          minutes: ANSWER_MINUTES,
        }),
        { icon: "⚡", duration: 6_000 },
      );
      return null;
    },
    [answer, askNickname, home, t],
  );
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const openProfile = useCallback(() => {
    mountPanel("profile");
    setIsProfileOpen(true);
  }, [mountPanel]);
  const closeProfile = useCallback(() => setIsProfileOpen(false), []);
  const [isHolderOpen, setIsHolderOpen] = useState(false);
  const closeHolder = useCallback(() => setIsHolderOpen(false), []);
  const openHolder = useCallback(() => {
    const show = () => {
      mountPanel("holder");
      setIsHolderOpen(true);
    };
    // The wallet goes with a nickname, so that comes first.
    if (nickname) show();
    else askNickname(show);
  }, [askNickname, mountPanel, nickname]);
  const goToHolder = useCallback(() => {
    setIsAnswerOpen(false);
    openHolder();
  }, [openHolder]);
  const [player, setPlayer] = useState<ShownPlayer | null>(null);
  const showPlayer = useCallback(
    (next: ShownPlayer | null) => {
      mountPanel("player");
      setPlayer(next);
    },
    [mountPanel],
  );
  const closePlayer = useCallback(() => setPlayer(null), []);
  const cancelPending = useCallback(() => setPending(null), []);
  const runPending = useCallback(() => {
    setPending(null);
    pending?.run();
  }, [pending]);

  // -- war

  const confirmJoin = useCallback((country: CountryDefinition) => {
    setChosenHome(country);
    // Back to the map, where the new flag is.
    setIsProfileOpen(false);
    try {
      window.localStorage.setItem(HOME_KEY, country.code);
    } catch {
      // Private mode: the side just won't survive a reload.
    }
    // The first side they pick gets the welcome instead.
    if (!homeCode) return;
    toast(t("You fight for {country}", { country: country.name }), {
      icon: <Flag country={country} />,
      description: t("From now on your points go here: {country}. The ones you made stay.", { country: country.name }),
      duration: 6_000,
    });
  }, [homeCode, t]);
  const joinCountry = useCallback(
    (country: CountryDefinition) => {
      if (country.code === homeCode) {
        toast(t("You already fight for {country}", { country: country.name }), {
          icon: <Flag country={country} />,
        });
      } else {
        confirmJoin(country);
      }
    },
    [confirmJoin, homeCode, t],
  );
  const goBack = useCallback(() => {
    if (located) joinCountry(located);
  }, [joinCountry, located]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const code = window.localStorage.getItem(HOME_KEY);
        const saved = code ? getCountryByCode(code) : undefined;
        if (saved) setSavedHome(saved);
      } catch {
        // Storage blocked.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  /** Says why when it is their own country, chosen or real. */
  const refuseOwn = useCallback(
    (country: CountryDefinition) => {
      if (country.code !== homeCode && country.code !== originCode) return false;
      toast(t("You can't attack {country}", { country: country.name }), {
        icon: <Flag country={country} />,
        description:
          country.code === homeCode
            ? t("That's your own country.")
            : t("That's where you are, whoever you fight for."),
        duration: 3_500,
      });
      return true;
    },
    [homeCode, originCode, t],
  );
  const [isJoining, setIsJoining] = useState(false);
  /** They turned the VPN off without loading the page again. */
  const [isBlockedNoMore, setIsBlockedNoMore] = useState(false);
  /** Read once the missile has landed. */
  const climb = useRef<Climb | null>(null);
  const attackCountry = useCallback(
    async (target: CountryDefinition) => {
      if (!home || refuseOwn(target)) return;
      // Somebody new: the first press strikes, under a name they can change
      // whenever they like. A form in between only drives people away.
      const join = async () => {
        const joined = await joinAs(suggestName());
        if (joined === "new") rememberNamed();
        return joined !== null;
      };
      const launch = async (isNamed = false) => {
        const made = await attack(home, target);
        if (made === NICKNAME_NEEDED) {
          if (!isNamed) {
            setIsJoining(true);
            const hasJoined = await join();
            if (hasJoined) await launch(true);
            setIsJoining(false);
            if (hasJoined) return;
          }
          askNickname(() => void launch(true));
          return;
        }
        if (!made) return;
        climb.current = climbOf(rankedCountries, home.code, target.code);
        setIsBlockedNoMore(true);
        // Still the target when the minute is over.
        setAim(target);
        setSelectedCountry(null);
        const promotion = recordAttack();
        const [first] = rankedCountries;
        // Nobody can hit their own crown, so defending it counts as well.
        const { finished, done, goals } = recordMissions(
          target.code,
          first !== undefined &&
            first.votes > 0 &&
            [target.code, home.code].includes(first.country.code),
        );
        // Their very first: only the offer of a shorter wait, no ranks or missions.
        if (readCareer().attacks === 1) return;
        const [mission] = finished;
        const isLead = takesLead(rankedCountries, home.code, target.code);
        const clearAt = isLead ? AFTER_CROWN_MS : AFTER_HIT_MS;
        // One message at a time: what else there is to say waits for the mission.
        const sayLater = (say: () => void) =>
          window.setTimeout(
            say,
            clearAt + (mission ? (done === MISSIONS.length ? 8_400 : 5_400) : 0),
          );
        if (mission) {
          const isAll = done === MISSIONS.length;
          window.setTimeout(
            () =>
              toast(isAll ? t("All missions done. Here is your star.") : t("Mission done"), {
                icon: <MissionBadge isAll={isAll} />,
                description: (
                  <>
                    <MissionSteps
                      label={t(mission.label, { n: goals[mission.id] })}
                      done={done}
                      of={MISSIONS.length}
                    />
                    {isAll ? (
                      <button
                        type="button"
                        onClick={() => {
                          toast.dismiss();
                          openProfile();
                        }}
                        className="mission-next press mt-3 block min-h-10 w-full rounded-[12px] bg-ink px-3 py-1.5 text-[15px] leading-tight font-semibold text-page"
                      >
                        {t("New missions")}
                      </button>
                    ) : null}
                  </>
                ),
                duration: isAll ? 8_000 : 5_000,
              }),
            clearAt,
          );
        }
        // Something to be proud of, or every fifth attack: a moment to tell others.
        const { attacks } = readCareer();
        if ((isLead || (attacks > 0 && attacks % 5 === 0)) && mayAskToShare()) {
          sayLater(() =>
            toast(
              isLead
                ? t("You put {country} in first place", { country: home.name })
                : t("Direct hit on {country}", { country: target.name }),
              {
                icon: <Flag country={isLead ? home : target} />,
                description: promotion
                  ? t("You are now {rank}", { rank: t(promotion.title) })
                  : isLead
                    ? t("Let everybody know.")
                    : t("Call your friends for backup."),
                duration: 10_000,
                action: {
                  label: t("Post"),
                  onClick: () =>
                    postOnX(
                      `${strikeLine(home.flag, made.ammo ?? "rocket", target.flag)}\n${
                        isLead
                          ? t("I put {country} in first place.", { country: home.name })
                          : t("{country} needs backup.", { country: home.name })
                      }\n\n${t("One tap to attack, a new winner every hour.")} @${X_HANDLE}`,
                      warPath(home, isLead ? "lead" : undefined),
                    ),
                },
              },
            ),
          );
          return;
        }
        // The points themselves jump out of the blast, see HitPop.
        if (promotion) {
          sayLater(() =>
            toast(t("You are now {rank}", { rank: t(promotion.title) }), {
              icon: <Flag country={home} />,
              duration: 5_000,
            }),
          );
        } else if (nickname && getSuggestedWords(nickname) && mayShowName()) {
          sayLater(() =>
            toast(t("Your nickname"), {
              icon: <Flag country={home} />,
              description: <bdi>{nickname}</bdi>,
              duration: 7_000,
              action: { label: t("Change"), onClick: openProfile },
            }),
          );
        }
      };
      if (nickname) return void (await launch());
      // Named before they strike: asking without a name costs them a round trip.
      setIsJoining(true);
      const hasJoined = await join();
      await launch(hasJoined);
      setIsJoining(false);
    },
    [askNickname, attack, home, joinAs, nickname, rankedCountries, refuseOwn, t, openProfile],
  );
  // There is always somebody to hit, so a first visit takes one press: whoever
  // leads, else the last winner, else a country that attacked lately.
  const enemy = useMemo(() => {
    if (!home) return null;
    const codes = [
      ...rankedCountries
        .filter(({ votes }) => votes > 0)
        .map(({ country }) => country.code),
      ...winners.map(({ countryCode }) => countryCode),
      ...recentAttacks.map(({ countryCode }) => countryCode),
    ];
    const rivals = codes.filter((entry) => entry !== home.code && entry !== originCode);
    // Not the country that called for backup, if there is anybody else.
    const code = rivals.find((entry) => entry !== calledBy) ?? rivals[0];
    return (code && getCountryByCode(code)) || null;
  }, [calledBy, home, originCode, rankedCountries, recentAttacks, winners]);
  /** The last few that hit this side, to hit back. */
  const hitBy = useMemo(() => {
    const codes = recentAttacks
      .filter(({ targetCode }) => targetCode === home?.code)
      .map(({ countryCode }) => countryCode)
      .filter((code) => code !== originCode);
    return [...new Set(codes)]
      .slice(0, 3)
      .flatMap((code) => getCountryByCode(code) ?? []);
  }, [home, originCode, recentAttacks]);
  const canAttack = (country: CountryDefinition | null) =>
    country !== null && country.code !== homeCode && country.code !== originCode;
  // The first suggestion stays: the button must never swap countries under a
  // finger because somebody else took the lead.
  const [suggested, setSuggested] = useState<CountryDefinition | null>(null);
  if (enemy && !canAttack(suggested)) setSuggested(enemy);
  const target = canAttack(aim) ? aim : canAttack(suggested) ? suggested : enemy;

  const homeRank = (homeCode && rankByCode[homeCode]) || 0;
  const showAwayNews = useCallback(
    ({ hits, hoursWon, rival }: AwayNews) => {
      // Already back in the fight: the button could do nothing.
      if (!home || nextAttackAt) return;
      const winner = rival ? getCountryByCode(rival) : null;
      const isWinnerOpen =
        winner && winner.code !== home.code && winner.code !== originCode;
      const revenge = isWinnerOpen ? winner : (hitBy[0] ?? target);
      toast(t("While you were away"), {
        icon: <Flag country={winner ?? home} />,
        description: [
          winner && t("{country} won the hour", { country: winner.name }),
          hoursWon > 0 && t("Won {n} hour|Won {n} hours", { n: hoursWon }),
          hits > 0 && t("Hit {n} time|Hit {n} times", { n: hits }),
          !winner && homeRank > 0 && t("Rank #{rank}", { rank: String(homeRank) }),
        ]
          .filter(Boolean)
          .join(" · "),
        duration: 8_000,
        action: revenge
          ? { label: t("Attack"), onClick: () => void attackCountry(revenge) }
          : undefined,
      });
    },
    [attackCountry, hitBy, home, homeRank, nextAttackAt, originCode, t, target],
  );
  useAwayNews(home, war, winners, isLoading, showAwayNews);

  useWarSounds(attackStream, activeTab !== "map");
  // Fireworks for whoever is looking at the globe, a line for everybody else.
  const [victory, setVictory] = useState<Victory | null>(null);
  const endVictory = useCallback(() => setVictory(null), []);
  const strikeAgain = useCallback(() => {
    setVictory(null);
    loadShot();
  }, []);
  const showVictory = useCallback(
    (won: Victory) => {
      const isBusyElsewhere =
        isWelcoming ||
        document.visibilityState !== "visible" ||
        document.querySelector("aside[data-open=true]") !== null;
      if (isBusyElsewhere) announceVictory(t, won);
      else {
        setVictory(won);
        playVictory();
      }
    },
    [isWelcoming, t],
  );
  useWinnerNews(winners, week, lastWeek, roundEndsAt, isLoading, showVictory);

  const moment = useWarMoments({
    ranked: rankedCountries,
    homeCode: homeCode ?? null,
    roundEndsAt,
    isOff: isLoading || isWelcoming || victory !== null,
    attackStream,
  });

  const isGreeting = moment?.kind === "newYear";

  const canShowNotice = home !== null && !isWelcoming && !isLoading;
  const revellers = useCountriesInNewYear();
  useNewYearNews(t, revellers, homeCode ?? null, canShowNotice);
  // Said on every visit, before they try and wonder why nothing works.
  useEffect(() => {
    if (!canShowNotice || !blocked) return;
    toast.warning(t(blocked), { id: "blocked", duration: 12_000 });
  }, [blocked, canShowNotice, t]);

  const handleSearched = useCallback(
    (country: CountryDefinition) => {
      if (search.mode === "home") {
        joinCountry(country);
      } else if (search.mode === "target") {
        if (refuseOwn(country)) return;
        // Straight back to the big button, now with this flag above it.
        setAim(country);
        setSelectedCountry(null);
        setActiveTab("map");
      } else {
        selectCountry(country);
      }
    },
    [joinCountry, refuseOwn, search.mode, selectCountry],
  );

  const topCountries = useMemo(
    () => rankedCountries.slice(0, 10).filter(({ votes }) => votes > 0),
    [rankedCountries],
  );
  /** Everybody who attacked or was hit, also with no points left. */
  const fighting = useMemo(
    () =>
      rankedCountries
        .filter(({ country, votes }) => votes > 0 || war[country.code])
        .sort(
          (a, b) =>
            b.votes - a.votes ||
            (war[b.country.code]?.attacks ?? 0) - (war[a.country.code]?.attacks ?? 0),
        ),
    [rankedCountries, war],
  );
  const selectedCode = selectedCountry?.code ?? null;
  const selectedVotes = selectedCode ? (scoresByCode[selectedCode] ?? 0) : 0;
  const selectedRank = selectedCode ? (rankByCode[selectedCode] ?? 0) : 0;

  const standing = useMemo(
    () => (selectedCode ? describeStanding(t, rankedCountries, selectedCode) : ""),
    [rankedCountries, selectedCode, t],
  );

  const callBackup = useCallback(() => {
    if (!home) return;
    postOnX(
      `${home.flag} ${t("{country} needs backup.", { country: home.name })}\n${describeStanding(t, rankedCountries, home.code)}.\n\n${t("One tap to attack, a new winner every hour.")} @${X_HANDLE}`,
      warPath(home),
    );
  }, [home, rankedCountries, t]);
  const openRanking = useCallback(() => {
    setRankingPeriod("hour");
    handleTabChange("leaderboard");
  }, [handleTabChange]);
  const openWinners = useCallback(() => {
    setRankingPeriod("winners");
    handleTabChange("leaderboard");
  }, [handleTabChange]);

  // What people say pops up over the globe: the last few at first, then each
  // new one.
  const peek =
    isMapReady &&
    locatedCode !== undefined &&
    !isWelcoming &&
    activeTab === "map" &&
    selectedCountry === null &&
    victory === null &&
    hasPeek &&
    peekMessages.length > 0 ? (
      <div className="lg:absolute lg:bottom-0 lg:left-full lg:ml-4 lg:w-80">
        <ChatPeek
          key={peekMessages.at(-1)?.id}
          messages={peekMessages}
          onOpen={openChat}
          onDone={endPeek}
        />
      </div>
    ) : null;

  return (
    <main
      data-map={activeTab === "map" && !selectedCountry}
      className="fixed inset-0 overflow-hidden bg-ground"
    >
      <WorldGlobe
        selectedCountry={selectedCountry}
        countryVisuals={countryVisuals}
        attackStream={attackStream}
        champion={isGreeting ? home : (victory?.country ?? null)}
        revellers={revellers}
        homeSignal={homeSignal}
        isWelcoming={isWelcoming}
        homeLongitude={home?.coordinates[0] ?? null}
        isCovered={activeTab !== "map"}
        isMenuFixed={
          isPinned && activeTab === "map" && !selectedCountry && !victory && !isWelcoming
        }
        theme={theme}
        onSelectCountry={selectCountry}
        onClearSelection={clearSelection}
        onReady={handleMapReady}
        onExplore={startMoving}
        onCatch={showMenu}
      />

      <div className="room pointer-events-none fixed inset-0 z-20">
        <TopHud
          attacksToday={attacksToday}
          activeUsers={activeUsers}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onSearchClick={browse}
          isPinned={isPinned}
          onTogglePin={handleTogglePin}
          coinChange={coinStats?.change24h ?? null}
          onCoinClick={openCoin}
        />
        <WarBar
          attacks={recentAttacks}
          attackStream={attackStream}
          chat={
            <>
              {/* Would cover what little of the globe a short screen shows. */}
              {peek ? <div className="short:hidden flat:hidden">{peek}</div> : null}
              <ChatBar
                latest={latestChat && latestChat.at(-1)}
                activeUsers={activeUsers}
                hasNew={hasNewChat}
                onOpen={openChat}
                className={peek ? "max-lg:hidden short:flex" : undefined}
              />
            </>
          }
          isLoading={isLoading}
          nextAttackAt={nextAttackAt}
          boostPace={boostPace}
          boostEndsAt={boostEndsAt}
          blocked={isBlockedNoMore ? null : blocked}
          nickname={nickname}
          home={home}
          isLocating={locatedCode === undefined}
          origin={origin}
          homePoints={(homeCode && scoresByCode[homeCode]) || 0}
          target={target}
          top={topCountries}
          fighting={fighting}
          winners={winners}
          roundEndsAt={roundEndsAt}
          isHolder={isHolder}
          isBusy={isBusy || isJoining}
          isCovered={selectedCountry !== null || activeTab !== "map"}
          onShowProfile={openProfile}
          onPickCountry={pickHome}
          onShowPlayer={showPlayer}
          onPickTarget={pickTarget}
          onAttack={attackCountry}
          hitter={hitBy[0] && hitBy[0].code !== target?.code ? hitBy[0] : null}
          onHitBack={aimAt}
          onSpeedUp={openAnswer}
          onOpenRanking={openRanking}
          onOpenWinners={openWinners}
        />
      </div>
      <FloatingDock
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />

      {mounted.has("country") ? (
        <CountryDrawer
          country={selectedCountry}
          home={home}
          originCode={originCode}
          target={target}
          score={selectedVotes}
          rank={selectedRank}
          attacks={(selectedCode && war[selectedCode]?.attacks) || 0}
          hits={(selectedCode && war[selectedCode]?.hits) || 0}
          wins={week.find(({ countryCode }) => countryCode === selectedCode)?.wins ?? 0}
          roundEndsAt={roundEndsAt}
          standing={standing}
          nextAttackAt={nextAttackAt}
          isBusy={isBusy || isJoining}
          onClose={closeCountry}
          onJoin={joinCountry}
          onAttack={attackCountry}
          onAim={aimAt}
          onPickTarget={pickTarget}
          canSpeedUp={!isHolder && !boostPace}
          onSpeedUp={openAnswer}
          onCallBackup={callBackup}
        />
      ) : null}

      {mounted.has("leaderboard") ? (
        <LeaderboardDrawer
          open={activeTab === "leaderboard"}
          period={rankingPeriod}
          onPeriodChange={setRankingPeriod}
          nickname={nickname}
          instant={isTabSwap}
          onClose={backToMap}
          home={home}
          entries={rankedCountries}
          winners={winners}
          week={week}
          pastWeeks={pastWeeks}
          attacks={recentAttacks}
          war={war}
          roundEndsAt={roundEndsAt}
          onSelectCountry={selectCountry}
          onInstallClick={openInstall}
          onShowPlayer={showPlayer}
        />
      ) : null}

      {mounted.has("ask") ? (
        <AskDrawer
          open={activeTab === "ask"}
          instant={isTabSwap}
          onClose={backToMap}
          rank={homeRank}
          first={linkedAnswer}
        />
      ) : null}

      {mounted.has("answer") ? (
        <AnswerSheet
          open={isAnswerOpen}
          onClose={closeAnswer}
          onAnswer={sendAnswer}
          onHolderClick={goToHolder}
        />
      ) : null}

      {mounted.has("chat") ? (
        <ChatDrawer
          open={activeTab === "chat"}
          instant={isTabSwap}
          onClose={backToMap}
          onSeen={markChatSeen}
          activeUsers={activeUsers}
          defaultCountryCode={home?.code ?? null}
          nickname={nickname}
          onClaimNickname={claimNickname}
          onNicknameNeeded={forgetNickname}
          onShowPlayer={showPlayer}
        />
      ) : null}

      {mounted.has("coin") ? (
        <CoinDrawer
          open={activeTab === "coin"}
          stats={coinStats}
          isHolder={isHolder}
          onHolderClick={openHolder}
          instant={isTabSwap}
          onClose={backToMap}
        />
      ) : null}

      {mounted.has("about") ? (
        <AboutDrawer
          open={activeTab === "about"}
          instant={isTabSwap}
          onClose={backToMap}
          onHolderClick={openHolder}
        />
      ) : null}

      {mounted.has("install") ? (
        <InstallSheet open={isInstallOpen} onClose={closeInstall} />
      ) : null}

      {mounted.has("nickname") ? (
        <NicknameSheet
          open={pending !== null}
          onClose={cancelPending}
          onClaim={claimNickname}
          onDone={runPending}
        />
      ) : null}

      {mounted.has("profile") ? (
        <ProfileSheet
          open={isProfileOpen}
          nickname={nickname}
          home={home}
          origin={origin}
          isDark={isDark}
          onClose={closeProfile}
          onClaim={claimNickname}
          onSaved={confirmNickname}
          onPickCountry={pickHome}
          onGoBack={goBack}
          onToggleTheme={toggleTheme}
        />
      ) : null}

      {mounted.has("holder") ? (
        <HolderSheet
          open={isHolderOpen}
          onClose={closeHolder}
          onChange={setIsHolder}
        />
      ) : null}

      {mounted.has("player") ? (
        <PlayerSheet
          player={player}
          canAim={(country) => home !== null && canAttack(country)}
          onAim={(country) => {
            // Back to the big button, now with this flag above it.
            setAim(country);
            closePlayer();
            setSelectedCountry(null);
            setActiveTab("map");
          }}
          onClose={closePlayer}
        />
      ) : null}

      {mounted.has("search") ? (
        <CountrySearchModal
          open={search.open}
          title={t(SEARCH_TITLES[search.mode])}
          note={
            search.mode === "home" && located
              ? t("Everyone sees that you are in {country}", { country: located.name })
              : undefined
          }
          onClose={closeSearch}
          scoresByCode={scoresByCode}
          hereCode={search.mode === "target" ? null : (located?.code ?? null)}
          leadersFirst={search.mode === "target"}
          hitBy={search.mode === "target" ? hitBy : undefined}
          onSelectCountry={handleSearched}
        />
      ) : null}

      <HurtFlash attackStream={attackStream} homeCode={homeCode ?? null} />
      <HitPop attackStream={attackStream} climb={climb} />
      {moment ? (
        <MomentPop
          moment={moment}
          home={home}
          homePoints={(homeCode && scoresByCode[homeCode]) || 0}
          top={topCountries}
        />
      ) : null}
      {victory && !isGreeting ? (
        <VictoryMoment
          key={victory.country.code}
          victory={victory}
          onDone={endVictory}
          onStrike={home && target ? strikeAgain : null}
        />
      ) : null}
      {isWelcoming && home ? (
        <WelcomeFlag
          key={home.code}
          country={home}
          news={linked && linked.country.code !== home.code ? linked : null}
          onDone={endWelcome}
        />
      ) : null}
    </main>
  );
}
