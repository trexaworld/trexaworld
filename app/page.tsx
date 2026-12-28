"use client";

import dynamic from "next/dynamic";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { ComplainBar } from "@/components/ComplainBar";
import { FloatingDock, type DockTabId } from "@/components/FloatingDock";
import { TopHud } from "@/components/TopHud";
import { WorldGlobe } from "@/components/WorldGlobe";
import type { CountryDefinition } from "@/data/countries";
import { useCoinStats } from "@/hooks/useCoin";
import { useNickname } from "@/hooks/useNickname";
import { useTheme } from "@/hooks/useTheme";
import { useVoteWorld } from "@/hooks/useVoteWorld";
import { NICKNAME_NEEDED } from "@/lib/chatLimits";
import {
  complaintSlug,
  parseComplaintSlug,
  type ComplaintReasonId,
  type FiledComplaint,
  type ResolvedComplaint,
} from "@/lib/complaints";
import { formatCompactNumber } from "@/lib/utils";

const loadCountryDrawer = () => import("@/components/CountryDrawer");
const loadLeaderboard = () => import("@/components/LeaderboardDrawer");
const loadActivity = () => import("@/components/ActivityDrawer");
const loadChat = () => import("@/components/ChatDrawer");
const loadCoin = () => import("@/components/CoinDrawer");
const loadInstall = () => import("@/components/InstallSheet");
const loadNickname = () => import("@/components/NicknameSheet");
const loadCertificate = () => import("@/components/CertificateModal");
const loadSearch = () => import("@/components/CountrySearchModal");

const CountryDrawer = dynamic(loadCountryDrawer, { ssr: false });
const LeaderboardDrawer = dynamic(loadLeaderboard, { ssr: false });
const ActivityDrawer = dynamic(loadActivity, { ssr: false });
const ChatDrawer = dynamic(loadChat, { ssr: false });
const CoinDrawer = dynamic(loadCoin, { ssr: false });
const InstallSheet = dynamic(loadInstall, { ssr: false });
const NicknameSheet = dynamic(loadNickname, { ssr: false });
const CertificateModal = dynamic(loadCertificate, { ssr: false });
const CountrySearchModal = dynamic(loadSearch, { ssr: false });

const LAST_COMPLAINT_KEY = "ms_last_complaint_v2";

const PANELS = [
  "country",
  "leaderboard",
  "activity",
  "chat",
  "coin",
  "install",
  "nickname",
  "search",
] as const;
type LazyPanel = (typeof PANELS)[number];

const NO_REASONS: Readonly<Record<string, number>> = {};

interface Draft {
  country: CountryDefinition;
  reason: ComplaintReasonId;
  note: string | null;
}

function toCertificate(filed: FiledComplaint): ResolvedComplaint | null {
  const complaint = parseComplaintSlug(complaintSlug(filed));
  return complaint
    ? { ...complaint, note: filed.note ?? null, name: filed.name ?? null }
    : null;
}

export default function HomePage() {
  const { theme, isDark, toggleTheme } = useTheme();
  const {
    scoresByCode,
    reasonTotals,
    reasonsByCountry,
    totalVotes,
    activeUsers,
    recentVotes,
    rankedCountries,
    rankByCode,
    countryVisuals,
    lastVotePulse,
    canVote,
    nextVoteAt,
    lastVotedCountryCode,
    isLoading,
    isVoting,
    fileComplaint,
  } = useVoteWorld(theme);

  const { nickname, claimNickname, forgetNickname } = useNickname();
  // The complaint waiting for a nickname; the sheet is open while it is set.
  const [draft, setDraft] = useState<Draft | null>(null);
  const [activeTab, setActiveTab] = useState<DockTabId>("map");
  const coinStats = useCoinStats(activeTab === "coin");
  const [selectedCountry, setSelectedCountry] =
    useState<CountryDefinition | null>(null);
  const [homeSignal, setHomeSignal] = useState(0);
  const [isTabSwap, setIsTabSwap] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isInstallOpen, setIsInstallOpen] = useState(false);
  const [certificate, setCertificate] = useState<ResolvedComplaint | null>(
    null,
  );
  const [isCertificateOpen, setIsCertificateOpen] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [mounted, setMounted] = useState<ReadonlySet<LazyPanel>>(new Set());

  const mountPanel = useCallback((panel: LazyPanel) => {
    setMounted((prev) => (prev.has(panel) ? prev : new Set(prev).add(panel)));
  }, []);

  // Build the closed panels once the globe is up, so the first tap only has to
  // slide something into view.
  useEffect(() => {
    if (!isMapReady) return;
    const timer = window.setTimeout(() => {
      void Promise.allSettled([
        loadCountryDrawer(),
        loadCertificate(),
        loadLeaderboard(),
        loadActivity(),
        loadChat(),
        loadSearch(),
        loadCoin(),
        loadInstall(),
        loadNickname(),
      ]).then(() => startTransition(() => setMounted(new Set(PANELS))));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [isMapReady]);

  const openInstall = useCallback(() => {
    mountPanel("install");
    setIsInstallOpen(true);
  }, [mountPanel]);
  const closeInstall = useCallback(() => setIsInstallOpen(false), []);

  const openSearch = useCallback(() => {
    mountPanel("search");
    setIsSearchOpen(true);
  }, [mountPanel]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openSearch]);

  const selectCountry = useCallback(
    (country: CountryDefinition) => {
      mountPanel("country");
      setSelectedCountry(country);
      setIsTabSwap(false);
      setActiveTab("map");
    },
    [mountPanel],
  );

  const handleTabChange = useCallback(
    (tab: DockTabId) => {
      if (tab !== "map") mountPanel(tab);
      // Tapping the current tab goes back to its start, as on iOS.
      if (tab === "map" && activeTab === "map") setHomeSignal((n) => n + 1);
      setIsTabSwap(true);
      setSelectedCountry(null);
      setActiveTab(tab);
    },
    [activeTab, mountPanel],
  );

  const openCoin = useCallback(() => handleTabChange("coin"), [handleTabChange]);

  const backToMap = useCallback(() => {
    setIsTabSwap(false);
    setActiveTab("map");
  }, []);
  const closeCountry = useCallback(() => setSelectedCountry(null), []);
  const closeSearch = useCallback(() => setIsSearchOpen(false), []);
  const closeCertificate = useCallback(() => setIsCertificateOpen(false), []);
  const handleMapReady = useCallback(() => setIsMapReady(true), []);
  const clearSelection = useCallback(() => {
    setSelectedCountry(null);
    setActiveTab("map");
  }, []);

  const askNickname = useCallback(
    (next: Draft) => {
      mountPanel("nickname");
      setDraft(next);
    },
    [mountPanel],
  );
  const submit = useCallback(
    async (next: Draft) => {
      const filed = await fileComplaint(next.country, next.reason, next.note);
      if (filed === NICKNAME_NEEDED) {
        forgetNickname();
        askNickname(next);
        return;
      }
      if (!filed) return;
      try {
        window.localStorage.setItem(LAST_COMPLAINT_KEY, JSON.stringify(filed));
      } catch {
        // Private mode: the certificate just won't survive a reload.
      }
      setCertificate(toCertificate(filed));
      setIsCertificateOpen(true);
      setSelectedCountry(null);
    },
    [askNickname, fileComplaint, forgetNickname],
  );
  const handleFile = useCallback(
    (
      country: CountryDefinition,
      reason: ComplaintReasonId,
      note: string | null,
    ) => {
      // The server checks the words first, then asks for a nickname if needed.
      void submit({ country, reason, note });
    },
    [submit],
  );
  const cancelDraft = useCallback(() => setDraft(null), []);
  const fileDraft = useCallback(() => {
    if (!draft) return;
    setDraft(null);
    void submit(draft);
  }, [draft, submit]);

  // After a reload, "Show my certificate" still works during the cooldown.
  const showCertificate = useCallback(() => {
    if (certificate) setIsCertificateOpen(true);
  }, [certificate]);
  useEffect(() => {
    if (canVote || certificate) return;
    const frame = requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(LAST_COMPLAINT_KEY);
        if (saved) setCertificate(toCertificate(JSON.parse(saved)));
      } catch {
        // Storage unavailable or unreadable.
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [canVote, certificate]);

  const selectedCode = selectedCountry?.code ?? null;
  const selectedVotes = selectedCode ? (scoresByCode[selectedCode] ?? 0) : 0;
  const selectedRank = selectedCode ? (rankByCode[selectedCode] ?? 0) : 0;

  const standing = useMemo(() => {
    if (!selectedCode) return "";
    if (selectedVotes === 0) return "Suspiciously calm this week";
    const rival = rankedCountries.findLast(
      (entry) => entry.votes > selectedVotes,
    );
    if (rival) {
      const gap = rival.votes - selectedVotes + 1;
      return `${formatCompactNumber(gap)} more to pass ${rival.country.name}`;
    }
    const runnerUp = rankedCountries.find(
      (entry) => entry.country.code !== selectedCode,
    );
    const lead = selectedVotes - (runnerUp?.votes ?? 0);
    return lead > 0
      ? `Angriest on Earth, ahead by ${formatCompactNumber(lead)}`
      : `Tied for first with ${runnerUp?.country.name}`;
  }, [rankedCountries, selectedCode, selectedVotes]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-ground">
      <WorldGlobe
        selectedCountry={selectedCountry}
        countryVisuals={countryVisuals}
        votePulse={lastVotePulse}
        homeSignal={homeSignal}
        isCovered={activeTab !== "map"}
        theme={theme}
        onSelectCountry={selectCountry}
        onClearSelection={clearSelection}
        onReady={handleMapReady}
      />

      <TopHud
        totalVotes={totalVotes}
        activeUsers={activeUsers}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onSearchClick={openSearch}
        onInstallClick={openInstall}
        coinChange={coinStats?.change24h ?? null}
        onCoinClick={openCoin}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-72 bg-linear-to-t from-ground from-55% to-transparent lg:from-40%"
      />
      <ComplainBar
        events={recentVotes}
        isLoading={isLoading}
        canVote={canVote}
        nextVoteAt={nextVoteAt}
        hasCertificate={certificate !== null}
        onSelectCountry={selectCountry}
        onComplain={openSearch}
        onShowCertificate={showCertificate}
      />
      <FloatingDock activeTab={activeTab} onTabChange={handleTabChange} />

      {mounted.has("country") ? (
        <CountryDrawer
          country={selectedCountry}
          votes={selectedVotes}
          rank={selectedRank}
          reasonCounts={
            (selectedCode && reasonsByCountry[selectedCode]) || NO_REASONS
          }
          standing={standing}
          canVote={canVote}
          nextVoteAt={nextVoteAt}
          isSubmitting={isVoting}
          hasCertificate={certificate !== null}
          onClose={closeCountry}
          onFile={handleFile}
          onShowCertificate={showCertificate}
        />
      ) : null}

      {mounted.has("leaderboard") ? (
        <LeaderboardDrawer
          open={activeTab === "leaderboard"}
          instant={isTabSwap}
          onClose={backToMap}
          entries={rankedCountries}
          reasonTotals={reasonTotals}
          onSelectCountry={selectCountry}
        />
      ) : null}

      {mounted.has("activity") ? (
        <ActivityDrawer
          open={activeTab === "activity"}
          instant={isTabSwap}
          onClose={backToMap}
          events={recentVotes}
          onSelectCountry={selectCountry}
        />
      ) : null}

      {mounted.has("chat") ? (
        <ChatDrawer
          open={activeTab === "chat"}
          instant={isTabSwap}
          onClose={backToMap}
          complaints={recentVotes}
          activeUsers={activeUsers}
          defaultCountryCode={lastVotedCountryCode}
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

      {mounted.has("install") ? (
        <InstallSheet open={isInstallOpen} onClose={closeInstall} />
      ) : null}

      {mounted.has("nickname") ? (
        <NicknameSheet
          open={draft !== null}
          onClose={cancelDraft}
          onClaim={claimNickname}
          onDone={fileDraft}
        />
      ) : null}

      {mounted.has("search") ? (
        <CountrySearchModal
          open={isSearchOpen}
          onClose={closeSearch}
          scoresByCode={scoresByCode}
          onSelectCountry={selectCountry}
        />
      ) : null}

      {certificate ? (
        <CertificateModal
          open={isCertificateOpen}
          complaint={certificate}
          rank={rankByCode[certificate.country.code] ?? 0}
          onClose={closeCertificate}
        />
      ) : null}
    </main>
  );
}
