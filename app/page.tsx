"use client";

import dynamic from "next/dynamic";
import { toast } from "sonner";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { ChevronUp } from "lucide-react";

import { Flag } from "@/components/Flag";
import { ChatBar } from "@/components/ChatBar";
import { ChatPeek } from "@/components/ChatPeek";
import type { RankingPeriod } from "@/components/LeaderboardDrawer";
import { FloatingDock, type DockTabId } from "@/components/FloatingDock";
import { TopHud } from "@/components/TopHud";
import { WarBar } from "@/components/WarBar";
import { WelcomeFlag } from "@/components/WelcomeFlag";
import { WorldGlobe } from "@/components/WorldGlobe";
import { getCountryByCode, type CountryDefinition } from "@/data/countries";
import { useChatPeek } from "@/hooks/useChatPeek";
import { useCoinStats } from "@/hooks/useCoin";
import { useNickname } from "@/hooks/useNickname";
import { useTheme } from "@/hooks/useTheme";
import { useWinnerNews } from "@/hooks/useWinnerNews";
import { useWorldFocus } from "@/hooks/useWorldFocus";
import { useVoteWorld, type RankedCountryItem } from "@/hooks/useVoteWorld";
import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import { X_HANDLE } from "@/lib/brand";
import {
  complaintSlug,
  parseComplaintSlug,
  type ComplaintReasonId,
  type FiledComplaint,
  type ResolvedComplaint,
} from "@/lib/complaints";
import { postOnX } from "@/lib/share";
import { formatCompactNumber } from "@/lib/utils";
import { ATTACK_POINTS } from "@/lib/war";
import { warPath } from "@/lib/warLink";

const loadCountryDrawer = () => import("@/components/CountryDrawer");
const loadLeaderboard = () => import("@/components/LeaderboardDrawer");
const loadComplaints = () => import("@/components/ComplaintsDrawer");
const loadChat = () => import("@/components/ChatDrawer");
const loadCoin = () => import("@/components/CoinDrawer");
const loadAbout = () => import("@/components/AboutDrawer");
const loadInstall = () => import("@/components/InstallSheet");
const loadNickname = () => import("@/components/NicknameSheet");
const loadCertificate = () => import("@/components/CertificateModal");
const loadSearch = () => import("@/components/CountrySearchModal");

const CountryDrawer = dynamic(loadCountryDrawer, { ssr: false });
const LeaderboardDrawer = dynamic(loadLeaderboard, { ssr: false });
const ComplaintsDrawer = dynamic(loadComplaints, { ssr: false });
const ChatDrawer = dynamic(loadChat, { ssr: false });
const CoinDrawer = dynamic(loadCoin, { ssr: false });
const AboutDrawer = dynamic(loadAbout, { ssr: false });
const InstallSheet = dynamic(loadInstall, { ssr: false });
const NicknameSheet = dynamic(loadNickname, { ssr: false });
const CertificateModal = dynamic(loadCertificate, { ssr: false });
const CountrySearchModal = dynamic(loadSearch, { ssr: false });

const LAST_COMPLAINT_KEY = "ms_last_complaint_v2";
const HOME_KEY = "ms_home_v1";
const WELCOMED_KEY = "ms_welcomed_v1";
const PINNED_KEY = "ms_pinned_v1";
const SHORT_PHONE = "(max-width: 1023px) and (max-height: 760px)";

function readWelcomed(): string | null {
  try {
    return typeof window === "undefined"
      ? null
      : window.localStorage.getItem(WELCOMED_KEY);
  } catch {
    return null;
  }
}

const NO_CODES: readonly string[] = [];

const PANELS = [
  "country",
  "leaderboard",
  "activity",
  "chat",
  "coin",
  "about",
  "install",
  "nickname",
  "search",
] as const;
type LazyPanel = (typeof PANELS)[number];
const PANEL_LOADERS: Record<LazyPanel, () => Promise<unknown>> = {
  country: loadCountryDrawer,
  leaderboard: loadLeaderboard,
  activity: loadComplaints,
  chat: loadChat,
  coin: loadCoin,
  about: loadAbout,
  install: loadInstall,
  nickname: loadNickname,
  search: loadSearch,
};
const PANEL_GAP_MS = 350;
const SUNRISE_MS = 1_100;
const SUNRISE_AT_LATEST_MS = 6_000;

/** What the visitor is choosing a country for. */
type Search = "browse" | "home" | "target" | "complaint";
const SEARCH_TITLES: Record<Search, string> = {
  browse: "Find a country",
  home: "Fight for",
  target: "Attack who?",
  complaint: "Complain from",
};

function toCertificate(filed: FiledComplaint): ResolvedComplaint | null {
  const complaint = parseComplaintSlug(complaintSlug(filed));
  return complaint
    ? {
        ...complaint,
        note: filed.note ?? null,
        name: filed.name ?? null,
        originCode: filed.originCode ?? null,
      }
    : null;
}

function countComplaints(reasons: Readonly<Record<string, number>> | undefined) {
  return Object.values(reasons ?? {}).reduce((sum, count) => sum + count, 0);
}

/** One line about the race, e.g. "3 points behind Germany". */
function describeStanding(
  ranked: readonly RankedCountryItem[],
  code: string,
): string {
  const score = ranked.find((entry) => entry.country.code === code)?.votes ?? 0;
  if (score === 0) return "No points this hour";
  const points = (count: number) =>
    `${formatCompactNumber(count)} ${count === 1 ? "point" : "points"}`;
  const rival = ranked.findLast((entry) => entry.votes > score);
  if (rival) return `${points(rival.votes - score)} behind ${rival.country.name}`;
  const runnerUp = ranked.find((entry) => entry.country.code !== code);
  const lead = score - (runnerUp?.votes ?? 0);
  return lead > 0
    ? `Winning by ${points(lead)}`
    : `Tied for first with ${runnerUp?.country.name}`;
}

export default function HomePage() {
  const { theme, isDark, toggleTheme, lightUp } = useTheme();
  const {
    war,
    scoresByCode,
    reasonsByCountry,
    attackCount,
    activeUsers,
    recentVotes,
    recentAttacks,
    winners,
    week,
    lastWeek,
    latestChat,
    roundEndsAt,
    rankedCountries,
    rankByCode,
    countryVisuals,
    attackStream,
    nextComplaintAt,
    nextAttackAt,
    isLoading,
    isBusy,
    fileComplaint,
    attack,
  } = useVoteWorld(theme);

  useWinnerNews(winners, week, lastWeek, isLoading);
  const { nickname, locatedCode, claimNickname, forgetNickname } = useNickname();
  // What waits for a nickname; the sheet is open while it is set.
  const [pending, setPending] = useState<{ run: () => void } | null>(null);
  // Everyone starts for the country they are in. They may switch, but where
  // they are connected from is then shown to everybody.
  const [chosenHome, setChosenHome] = useState<CountryDefinition | null>(null);
  const located = (locatedCode && getCountryByCode(locatedCode)) || null;
  // Remembered only for visitors whose country cannot be told.
  const [savedHome, setSavedHome] = useState<CountryDefinition | null>(null);
  const home =
    locatedCode === undefined ? null : (chosenHome ?? located ?? savedHome);
  const originCode =
    located && home && located.code !== home.code ? located.code : null;
  // Once per country, not on every visit. No side is known until the page has
  // hydrated, so reading storage here can't change what the server rendered.
  const [welcomed, setWelcomed] = useState(readWelcomed);
  const isWelcoming = home !== null && welcomed !== home.code;
  const {
    messages: peekMessages,
    isOpening,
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
  const [complaintCountry, setComplaintCountry] =
    useState<CountryDefinition | null>(null);
  // Has nothing to do with the side they fight for: it starts where they are.
  const complainer = complaintCountry ?? located ?? home;
  const [activeTab, setActiveTab] = useState<DockTabId>("map");
  const coinStats = useCoinStats(activeTab === "coin");
  /** The country they chose last; the attack button follows it. */
  const [aim, setAim] = useState<CountryDefinition | null>(null);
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
  const [certificate, setCertificate] = useState<ResolvedComplaint | null>(
    null,
  );
  const [isCertificateOpen, setIsCertificateOpen] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  // Everything shows at first; after that the board waits as one line.
  const [isBoardOpen, setIsBoardOpen] = useState(true);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        // A short screen has no room for the board and the globe at once.
        if (window.matchMedia(SHORT_PHONE).matches) setIsBoardOpen(false);
        if (window.localStorage.getItem(PINNED_KEY)) {
          setIsPinned(true);
          setIsBoardOpen(false);
        }
      } catch {
        // Storage blocked: it just starts unpinned.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const [mounted, setMounted] = useState<ReadonlySet<LazyPanel>>(new Set());

  const mountPanel = useCallback((panel: LazyPanel) => {
    setMounted((prev) => (prev.has(panel) ? prev : new Set(prev).add(panel)));
  }, []);

  // Build the closed panels once the globe is up, so the first tap only has to
  // slide something into view. The country card comes first, the rest one by
  // one: all at once would freeze a phone just as someone starts tapping.
  useEffect(() => {
    if (!isMapReady) return;
    let isStopped = false;
    const pause = (ms: number) =>
      new Promise((resolve) => window.setTimeout(resolve, ms));
    const build = async () => {
      for (const panel of PANELS) {
        await PANEL_LOADERS[panel]().catch(() => undefined);
        if (isStopped) return;
        startTransition(() => mountPanel(panel));
        await pause(PANEL_GAP_MS);
        if (isStopped) return;
      }
      void loadCertificate().catch(() => undefined);
    };
    void build();
    return () => {
      isStopped = true;
    };
  }, [isMapReady, mountPanel]);

  const {
    isOpened: isImmersive,
    isWorldOnly,
    reveal,
    hide: hideControls,
    toggle: toggleControls,
  } = useWorldFocus(
    isMapReady,
    activeTab !== "map" ||
      selectedCountry !== null ||
      search.open ||
      isWelcoming ||
      isOpening ||
      isInstallOpen ||
      isCertificateOpen ||
      pending !== null,
    isPinned,
  );

  const expandBoard = useCallback(() => setIsBoardOpen(true), []);
  const togglePin = useCallback(() => {
    const next = !isPinned;
    setIsPinned(next);
    // Pinned or not, the calm line is enough; it opens when pressed.
    if (next) setIsBoardOpen(false);
    reveal();
    try {
      if (next) window.localStorage.setItem(PINNED_KEY, "1");
      else window.localStorage.removeItem(PINNED_KEY);
    } catch {
      // Private mode: it lasts until the page closes.
    }
  }, [isPinned, reveal]);
  const foldBoard = useCallback(() => setIsBoardOpen(false), []);
  useEffect(() => {
    if (!isWorldOnly) return;
    const timer = window.setTimeout(foldBoard, 450);
    return () => window.clearTimeout(timer);
  }, [foldBoard, isWorldOnly]);

  // The world appears at night, then the sun comes up.
  const isSunriseReady = isMapReady && locatedCode !== undefined && !isWelcoming;
  useEffect(() => {
    const timer = window.setTimeout(
      lightUp,
      isSunriseReady ? SUNRISE_MS : SUNRISE_AT_LATEST_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isSunriseReady, lightUp]);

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
  const pickComplaintCountry = useCallback(
    () => openSearch("complaint"),
    [openSearch],
  );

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
      setAim(country);
      // Out of the way of the country they are looking at.
      setIsBoardOpen(false);
      setIsTabSwap(false);
      setActiveTab("map");
    },
    [mountPanel],
  );

  const handleTabChange = useCallback(
    (tab: DockTabId) => {
      if (tab !== "map") mountPanel(tab);
      if (tab === "chat") endPeek();
      // Tapping the current tab goes back to its start, as on iOS.
      if (tab === "map" && activeTab === "map") setHomeSignal((n) => n + 1);
      setIsTabSwap(true);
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
  const closeSearch = useCallback(
    () => setSearch((prev) => ({ ...prev, open: false })),
    [],
  );
  const closeCertificate = useCallback(() => setIsCertificateOpen(false), []);
  const handleMapReady = useCallback(() => setIsMapReady(true), []);
  const handleExplore = useCallback(() => {
    endPeek();
    hideControls();
  }, [endPeek, hideControls]);
  // A tap on the sea closes what is open, or shows and hides the controls.
  const clearSelection = useCallback(() => {
    if (selectedCountry === null && activeTab === "map") toggleControls();
    setSelectedCountry(null);
    setActiveTab("map");
  }, [activeTab, selectedCountry, toggleControls]);

  const askNickname = useCallback(
    (run: () => void) => {
      forgetNickname();
      mountPanel("nickname");
      setPending({ run });
    },
    [forgetNickname, mountPanel],
  );
  const changeNickname = useCallback(() => {
    mountPanel("nickname");
    setPending({ run: () => toast("Nickname saved") });
  }, [mountPanel]);
  const cancelPending = useCallback(() => setPending(null), []);
  const runPending = useCallback(() => {
    setPending(null);
    pending?.run();
  }, [pending]);

  // -- war

  const joinCountry = useCallback((country: CountryDefinition) => {
    setChosenHome(country);
    try {
      window.localStorage.setItem(HOME_KEY, country.code);
    } catch {
      // Private mode: the side just won't survive a reload.
    }
  }, []);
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

  const attackCountry = useCallback(
    async (target: CountryDefinition) => {
      if (!home || target.code === home.code) return;
      const launch = async () => {
        const made = await attack(home, target);
        if (made === NICKNAME_NEEDED) {
          askNickname(() => void launch());
          return;
        }
        if (!made) return;
        setSelectedCountry(null);
        toast(`Direct hit on ${target.name}`, {
          icon: <Flag country={target} />,
          description: `+${ATTACK_POINTS} for ${home.name}, −1 for ${target.name}`,
          duration: 3_000,
        });
      };
      await launch();
    },
    [askNickname, attack, home],
  );
  const enemy = useMemo(
    () =>
      (home &&
        rankedCountries.find(
          ({ country, votes }) => votes > 0 &&
            country.code !== home.code &&
            country.code !== originCode,
        )?.country) ||
      null,
    [home, originCode, rankedCountries],
  );
  // Your own country, chosen or real, is never a target.
  const ownCodes = useMemo(
    () =>
      search.mode === "target"
        ? [homeCode, originCode].filter((code) => code !== null)
        : NO_CODES,
    [homeCode, originCode, search.mode],
  );

  // -- complaints, which have nothing to do with the war

  const handleFile = useCallback(
    (
      country: CountryDefinition,
      reason: ComplaintReasonId,
      note: string | null,
      onFiled: () => void,
    ) => {
      // The server checks the words first, then asks for a nickname if needed.
      const send = async () => {
        const filed = await fileComplaint(country, reason, note);
        if (filed === NICKNAME_NEEDED) {
          askNickname(() => void send());
          return;
        }
        if (!filed) return;
        try {
          window.localStorage.setItem(LAST_COMPLAINT_KEY, JSON.stringify(filed));
        } catch {
          // Private mode: the certificate just won't survive a reload.
        }
        setCertificate(toCertificate(filed));
        onFiled();
        setIsCertificateOpen(true);
      };
      void send();
    },
    [askNickname, fileComplaint],
  );

  const handleSearched = useCallback(
    (country: CountryDefinition) => {
      if (search.mode === "complaint") {
        setComplaintCountry(country);
        return;
      }
      if (search.mode === "home") joinCountry(country);
      else selectCountry(country);
    },
    [joinCountry, search.mode, selectCountry],
  );

  // After a reload, the certificate is still there.
  const showCertificate = useCallback(() => {
    if (certificate) setIsCertificateOpen(true);
  }, [certificate]);
  useEffect(() => {
    if (certificate) return;
    const frame = requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(LAST_COMPLAINT_KEY);
        if (saved) setCertificate(toCertificate(JSON.parse(saved)));
      } catch {
        // Storage unavailable or unreadable.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [certificate]);

  const topCountries = useMemo(
    () => rankedCountries.slice(0, 3).filter(({ votes }) => votes > 0),
    [rankedCountries],
  );
  const selectedCode = selectedCountry?.code ?? null;
  const selectedVotes = selectedCode ? (scoresByCode[selectedCode] ?? 0) : 0;
  const selectedRank = selectedCode ? (rankByCode[selectedCode] ?? 0) : 0;

  const standing = useMemo(
    () => (selectedCode ? describeStanding(rankedCountries, selectedCode) : ""),
    [rankedCountries, selectedCode],
  );

  const callBackup = useCallback(() => {
    if (!home) return;
    postOnX(
      `${home.flag} ${home.name} needs backup.\n${describeStanding(rankedCountries, home.code)}.\n\nOne tap to attack, a new winner every hour. @${X_HANDLE}`,
      warPath(home),
    );
  }, [home, rankedCountries]);
  const complaintRank = useMemo(() => {
    if (!certificate) return 0;
    const own = countComplaints(reasonsByCountry[certificate.country.code]);
    return (
      1 +
      Object.values(reasonsByCountry).filter(
        (reasons) => countComplaints(reasons) > own,
      ).length
    );
  }, [certificate, reasonsByCountry]);
  const openRanking = useCallback(() => {
    setRankingPeriod("hour");
    handleTabChange("leaderboard");
  }, [handleTabChange]);
  const openWinners = useCallback(() => {
    setRankingPeriod("winners");
    handleTabChange("leaderboard");
  }, [handleTabChange]);

  const peek =
    isMapReady &&
    locatedCode !== undefined &&
    !isWelcoming &&
    activeTab === "map" &&
    hasPeek &&
    peekMessages.length > 0 ? (
      <ChatPeek messages={peekMessages} onOpen={openChat} onDone={endPeek} />
    ) : null;

  return (
    <main
      data-world-only={isWorldOnly}
      className="fixed inset-0 overflow-hidden bg-ground"
    >
      <WorldGlobe
        selectedCountry={selectedCountry}
        countryVisuals={countryVisuals}
        attackStream={attackStream}
        homeSignal={homeSignal}
        homeLongitude={home?.coordinates[0] ?? null}
        isImmersive={isImmersive}
        isCovered={activeTab !== "map"}
        theme={theme}
        onSelectCountry={selectCountry}
        onClearSelection={clearSelection}
        onReady={handleMapReady}
        onExplore={handleExplore}
      />

      <TopHud
        attackCount={attackCount}
        activeUsers={activeUsers}
        isImmersive={isImmersive}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onSearchClick={browse}
        isPinned={isPinned}
        onTogglePin={togglePin}
        coinChange={coinStats?.change24h ?? null}
        onCoinClick={openCoin}
      />

      <div
        aria-hidden="true"
        className="chrome pointer-events-none fixed inset-x-0 bottom-0 z-10 h-72 bg-linear-to-t from-ground from-55% to-transparent lg:from-40%"
      />
      <WarBar
        chat={
          isWorldOnly
            ? null
            : (peek ?? (isBoardOpen ? (
                <ChatBar
                  latest={latestChat?.at(-1)}
                  activeUsers={activeUsers}
                  hasNew={hasNewChat}
                  onOpen={openChat}
                />
              ) : null))
        }
        attacks={recentAttacks}
        attackStream={attackStream}
        isLoading={isLoading}
        nextAttackAt={nextAttackAt}
        home={home}
        homeRank={homeCode ? (rankByCode[homeCode] ?? 0) : 0}
        isLocating={locatedCode === undefined}
        target={
          aim && aim.code !== home?.code && aim.code !== originCode ? aim : enemy
        }
        top={topCountries}
        nickname={nickname}
        onNicknameClick={changeNickname}
        winners={winners}
        roundEndsAt={roundEndsAt}
        isBusy={isBusy}
        isCovered={selectedCountry !== null}
        isCompact={!isBoardOpen}
        activeUsers={activeUsers}
        hasNewChat={hasNewChat}
        onOpenChat={openChat}
        onExpand={expandBoard}
        onCollapse={isImmersive || isPinned ? foldBoard : null}
        onPickCountry={pickHome}
        onPickTarget={pickTarget}
        onAttack={attackCountry}
        onCallBackup={callBackup}
        onOpenRanking={openRanking}
        onOpenWinners={openWinners}
      />
      {isImmersive ? (
        <button
          type="button"
          onClick={reveal}
          aria-label="Show controls"
          className="world-handle fixed bottom-[calc(env(safe-area-inset-bottom)*0.6)] left-1/2 z-10 flex -translate-x-1/2 cursor-pointer flex-col items-center justify-end gap-2.5 pb-3 text-[15px] font-semibold text-ink"
        >
          <span className="world-hint">Tap a country</span>
          <span className="surface flex h-11 items-center gap-1.5 rounded-full px-5">
            <ChevronUp className="h-4 w-4 text-sub" strokeWidth={2.6} />
            Menu
          </span>
        </button>
      ) : null}
      {/* A new message still shows when only the planet is left. */}
      {isWorldOnly && peek ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)*0.6+4rem)] z-10 flex justify-center px-5">
          {peek}
        </div>
      ) : null}
      <FloatingDock
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />

      {mounted.has("country") ? (
        <CountryDrawer
          country={selectedCountry}
          home={home}
          originCode={originCode}
          target={enemy}
          score={selectedVotes}
          rank={selectedRank}
          attacks={(selectedCode && war[selectedCode]?.attacks) || 0}
          hits={(selectedCode && war[selectedCode]?.hits) || 0}
          standing={standing}
          nextAttackAt={nextAttackAt}
          isBusy={isBusy}
          onClose={closeCountry}
          onJoin={joinCountry}
          onAttack={attackCountry}
          onPickTarget={pickTarget}
          onCallBackup={callBackup}
        />
      ) : null}

      {mounted.has("leaderboard") ? (
        <LeaderboardDrawer
          open={activeTab === "leaderboard"}
          period={rankingPeriod}
          onPeriodChange={setRankingPeriod}
          instant={isTabSwap}
          onClose={backToMap}
          entries={rankedCountries}
          winners={winners}
          week={week}
          lastWeek={lastWeek}
          attacks={recentAttacks}
          war={war}
          roundEndsAt={roundEndsAt}
          onSelectCountry={selectCountry}
          nickname={nickname}
          onNicknameClick={changeNickname}
          onInstallClick={openInstall}
        />
      ) : null}

      {mounted.has("activity") ? (
        <ComplaintsDrawer
          open={activeTab === "activity"}
          instant={isTabSwap}
          onClose={backToMap}
          country={complainer}
          originCode={
            located && complainer && located.code !== complainer.code
              ? located.code
              : null
          }
          events={recentVotes}
          reasonsByCountry={reasonsByCountry}
          nextComplaintAt={nextComplaintAt}
          isBusy={isBusy}
          hasCertificate={certificate !== null}
          onChangeCountry={pickComplaintCountry}
          onFile={handleFile}
          onShowCertificate={showCertificate}
        />
      ) : null}

      {mounted.has("chat") ? (
        <ChatDrawer
          open={activeTab === "chat"}
          instant={isTabSwap}
          onClose={backToMap}
          onSeen={markChatSeen}
          complaints={recentVotes}
          activeUsers={activeUsers}
          defaultCountryCode={home?.code ?? certificate?.country.code ?? null}
          nickname={nickname}
          onClaimNickname={claimNickname}
          onNicknameNeeded={forgetNickname}
        />
      ) : null}

      {mounted.has("coin") ? (
        <CoinDrawer
          open={activeTab === "coin"}
          stats={coinStats}
          instant={isTabSwap}
          onClose={backToMap}
        />
      ) : null}

      {mounted.has("about") ? (
        <AboutDrawer
          open={activeTab === "about"}
          instant={isTabSwap}
          onClose={backToMap}
        />
      ) : null}

      {mounted.has("install") ? (
        <InstallSheet open={isInstallOpen} onClose={closeInstall} />
      ) : null}

      {mounted.has("nickname") ? (
        <NicknameSheet
          open={pending !== null}
          current={nickname}
          onClose={cancelPending}
          onClaim={claimNickname}
          onDone={runPending}
        />
      ) : null}

      {mounted.has("search") ? (
        <CountrySearchModal
          open={search.open}
          title={SEARCH_TITLES[search.mode]}
          onClose={closeSearch}
          scoresByCode={scoresByCode}
          withoutCodes={ownCodes}
          hereCode={located?.code ?? null}
          onSelectCountry={handleSearched}
        />
      ) : null}

      {certificate ? (
        <CertificateModal
          open={isCertificateOpen}
          complaint={certificate}
          rank={complaintRank}
          onClose={closeCertificate}
        />
      ) : null}
      {isWelcoming && home ? (
        <WelcomeFlag key={home.code} country={home} onDone={endWelcome} />
      ) : null}
    </main>
  );
}
