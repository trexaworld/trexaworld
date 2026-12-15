"use client";

import dynamic from "next/dynamic";
import { memo, useCallback, useEffect, useMemo, useState } from "react";

import { FloatingDock, type DockTabId } from "@/components/FloatingDock";
import { IntroSplash } from "@/components/IntroSplash";
import { LiveTicker } from "@/components/LiveTicker";
import { TopHud } from "@/components/TopHud";
import { WorldMap } from "@/components/WorldMap";
import type { CountryDefinition } from "@/data/countries";
import { useTheme } from "@/hooks/useTheme";
import { useVoteWorld, type RankedCountryItem } from "@/hooks/useVoteWorld";
import { formatCompactNumber } from "@/lib/utils";

const CountryDrawer = dynamic(() => import("@/components/CountryDrawer"), {
  ssr: false,
});
const LeaderboardDrawer = dynamic(
  () => import("@/components/LeaderboardDrawer"),
  { ssr: false },
);
const ActivityDrawer = dynamic(() => import("@/components/ActivityDrawer"), {
  ssr: false,
});
const CountrySearchModal = dynamic(
  () => import("@/components/CountrySearchModal"),
  { ssr: false },
);

const LeaderChip = memo(function LeaderChip({
  leader,
  onSelect,
}: {
  leader: RankedCountryItem;
  onSelect: (country: CountryDefinition) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(leader.country)}
      className="pointer-events-auto fixed bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] left-[calc(env(safe-area-inset-left)+0.75rem)] z-20 flex min-h-[48px] max-w-[14.5rem] cursor-pointer items-center gap-2.5 rounded-2xl border border-black/[0.08] bg-white/[0.96] px-3 py-2 text-left shadow-[0_10px_28px_rgba(0,0,0,0.08)] transition-transform active:scale-[0.98] sm:bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] sm:left-[calc(env(safe-area-inset-left)+1rem)] lg:bottom-[calc(env(safe-area-inset-bottom)+1.15rem)] lg:left-4 dark:border-white/[0.1] dark:bg-[#0D121B]/[0.96] dark:shadow-[0_14px_36px_rgba(0,0,0,0.55)]"
    >
      <span className="text-2xl leading-none">{leader.country.flag}</span>
      <span className="min-w-0">
        <span className="block text-[10px] font-semibold tracking-[0.08em] text-[#86868B] uppercase dark:text-[#98989F]">
          Leading
        </span>
        <span className="block truncate text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
          {leader.country.name}
        </span>
        <span className="block text-[11px] text-[#86868B] tabular-nums dark:text-[#98989F]">
          #{leader.rank} · {formatCompactNumber(leader.votes)}{" "}
          {leader.votes === 1 ? "person" : "people"}
        </span>
      </span>
    </button>
  );
});

export default function HomePage() {
  const { theme, isDark, toggleTheme } = useTheme();
  const {
    scoresByCode,
    totalVotes,
    votedCountriesCount,
    activeUsers,
    recentVotes,
    rankedCountries,
    rankByCode,
    countryVisuals,
    lastVotePulse,
    cooldown,
    isLoading,
    isVoting,
    castVote,
  } = useVoteWorld(theme);

  const [activeTab, setActiveTab] = useState<DockTabId>("map");
  const [selectedCountry, setSelectedCountry] =
    useState<CountryDefinition | null>(null);
  const [focusCoordinates, setFocusCoordinates] = useState<
    readonly [number, number] | null
  >(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [mountedPanels, setMountedPanels] = useState({
    country: false,
    leaderboard: false,
    activity: false,
    search: false,
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setMountedPanels((prev) => (prev.search ? prev : { ...prev, search: true }));
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const selectAndFocusCountry = useCallback((country: CountryDefinition) => {
    setMountedPanels((prev) =>
      prev.country ? prev : { ...prev, country: true },
    );
    setSelectedCountry(country);
    setFocusCoordinates([country.coordinates[0], country.coordinates[1]]);
    setActiveTab("map");
  }, []);

  const handleTabChange = useCallback((tab: DockTabId) => {
    if (tab === "leaderboard") {
      setMountedPanels((prev) =>
        prev.leaderboard ? prev : { ...prev, leaderboard: true },
      );
    } else if (tab === "activity") {
      setMountedPanels((prev) =>
        prev.activity ? prev : { ...prev, activity: true },
      );
    }
    setActiveTab((prev) => (prev === tab && tab !== "map" ? "map" : tab));
  }, []);

  const handleOpenSearch = useCallback(() => {
    setMountedPanels((prev) => (prev.search ? prev : { ...prev, search: true }));
    setIsSearchOpen(true);
  }, []);

  const handleCloseSearch = useCallback(() => setIsSearchOpen(false), []);
  const handleCloseCountry = useCallback(() => setSelectedCountry(null), []);
  const handleReturnToMap = useCallback(() => setActiveTab("map"), []);
  const handleClearMapSelection = useCallback(() => {
    setSelectedCountry(null);
    setActiveTab("map");
  }, []);
  const handleMapReady = useCallback(() => setIsMapReady(true), []);
  const handleIntroComplete = useCallback(() => setShowIntro(false), []);
  const handleVote = useCallback(
    (country: CountryDefinition, nick?: string) => {
      void castVote(country, nick);
    },
    [castVote],
  );

  const selectedVotes = selectedCountry
    ? (scoresByCode[selectedCountry.code] ?? 0)
    : 0;
  const selectedRank = selectedCountry
    ? (rankByCode[selectedCountry.code] ?? 0)
    : 0;
  const selectedStanding = useMemo(() => {
    if (!selectedCountry) {
      return {
        votesToNextRank: null as number | null,
        nextRankCountryName: null as string | null,
        leadMargin: null as number | null,
      };
    }

    const idx = rankedCountries.findIndex(
      (entry) => entry.country.code === selectedCountry.code,
    );
    if (idx < 0) {
      return {
        votesToNextRank: null,
        nextRankCountryName: null,
        leadMargin: null,
      };
    }

    if (selectedRank === 1) {
      const runnerUp = rankedCountries.find(
        (entry) => entry.country.code !== selectedCountry.code && entry.votes > 0,
      );
      return {
        votesToNextRank: null,
        nextRankCountryName: null,
        leadMargin: runnerUp ? selectedVotes - runnerUp.votes : null,
      };
    }

    if (selectedRank > 1) {
      const targetAbove = rankedCountries
        .slice(0, idx)
        .reverse()
        .find((entry) => entry.votes > selectedVotes);
      if (targetAbove) {
        return {
          votesToNextRank: targetAbove.votes - selectedVotes + 1,
          nextRankCountryName: targetAbove.country.name,
          leadMargin: null,
        };
      }
    }

    return {
      votesToNextRank: null,
      nextRankCountryName: null,
      leadMargin: null,
    };
  }, [rankedCountries, selectedCountry, selectedRank, selectedVotes]);
  const leader = useMemo(
    () => rankedCountries.find((entry) => entry.votes > 0) ?? null,
    [rankedCountries],
  );
  const showEmptyHint =
    !showIntro &&
    !isLoading &&
    totalVotes === 0 &&
    !selectedCountry &&
    activeTab === "map" &&
    !isSearchOpen;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#DCE6F2] dark:bg-[#070B12]">
      <WorldMap
        selectedCountryCode={selectedCountry?.code ?? null}
        countryVisuals={countryVisuals}
        focusCoordinates={focusCoordinates}
        votePulse={lastVotePulse}
        onSelectCountry={selectAndFocusCountry}
        onClearSelection={handleClearMapSelection}
        onMapReady={handleMapReady}
        theme={theme}
      />

      <TopHud
        totalVotes={totalVotes}
        votedCountriesCount={votedCountriesCount}
        activeUsers={activeUsers}
        canVote={cooldown.canVote}
        nextVoteAt={cooldown.nextVoteAt}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onSearchClick={handleOpenSearch}
      />

      <LiveTicker events={recentVotes} onEventClick={selectAndFocusCountry} />

      {showEmptyHint ? (
        <div className="pointer-events-none fixed inset-x-0 top-[22%] z-10 flex justify-center px-5 sm:top-[26%]">
          <div className="max-w-[22rem] rounded-[28px] border border-black/[0.08] bg-white/[0.96] px-6 py-5 text-center shadow-[0_18px_50px_rgba(0,0,0,0.1)] dark:border-white/[0.1] dark:bg-[#0D121B]/[0.96] dark:shadow-[0_20px_54px_rgba(0,0,0,0.65)]">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#86868B] uppercase dark:text-[#98989F]">
              This week
            </p>
            <p className="mt-1.5 text-[22px] leading-tight font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              The map is open.
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-[#86868B] dark:text-[#98989F]">
              Tap any country to vote. One vote every 4 hours. Resets Monday.
            </p>
          </div>
        </div>
      ) : null}

      {leader && activeTab === "map" && !selectedCountry ? (
        <LeaderChip leader={leader} onSelect={selectAndFocusCountry} />
      ) : null}

      {mountedPanels.country ? (
        <CountryDrawer
          country={activeTab === "map" ? selectedCountry : null}
          votes={selectedVotes}
          rank={selectedRank}
          totalGlobalVotes={totalVotes}
          votesToNextRank={selectedStanding.votesToNextRank}
          nextRankCountryName={selectedStanding.nextRankCountryName}
          leadMargin={selectedStanding.leadMargin}
          canVote={cooldown.canVote}
          nextVoteAt={cooldown.nextVoteAt}
          ipAddress={cooldown.maskedIp}
          lastVotedCountryCode={cooldown.lastVotedCountryCode}
          isSubmitting={isVoting}
          onClose={handleCloseCountry}
          onVote={handleVote}
        />
      ) : null}

      {mountedPanels.leaderboard ? (
        <LeaderboardDrawer
          open={activeTab === "leaderboard"}
          onClose={handleReturnToMap}
          entries={rankedCountries}
          totalGlobalVotes={totalVotes}
          onSelectCountry={selectAndFocusCountry}
        />
      ) : null}

      {mountedPanels.activity ? (
        <ActivityDrawer
          open={activeTab === "activity"}
          onClose={handleReturnToMap}
          events={recentVotes}
          onSelectCountry={selectAndFocusCountry}
        />
      ) : null}

      <FloatingDock
        activeTab={activeTab}
        onTabChange={handleTabChange}
        votedCountriesCount={votedCountriesCount}
        recentVotesCount={recentVotes.length}
      />

      {mountedPanels.search ? (
        <CountrySearchModal
          open={isSearchOpen}
          onClose={handleCloseSearch}
          scoresByCode={scoresByCode}
          rankByCode={rankByCode}
          lastVotedCountryCode={cooldown.lastVotedCountryCode}
          onSelectCountry={selectAndFocusCountry}
        />
      ) : null}

      {showIntro ? (
        <IntroSplash ready={isMapReady} onComplete={handleIntroComplete} />
      ) : null}
    </main>
  );
}
