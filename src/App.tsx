/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AddToPlaylistModal } from './components/AddToPlaylistModal';
import { DetailViewPanel } from './components/DetailViewPanel';
import { FloatingPlayerAndDock } from './components/FloatingChrome';
import { HomeView } from './components/HomeView';
import { IPhoneFrame } from './components/IPhoneFrame';
import { LibraryView } from './components/LibraryView';
import { NewView } from './components/NewView';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RadioView } from './components/RadioView';
import { SearchView } from './components/SearchView';
import { SettingsSheet } from './components/SettingsSheet';
import { SiriShortcutsModal } from './components/SiriShortcutsModal';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { usePWAInstall } from './hooks/usePWAInstall';
import { fetchHomeFeed, fetchRadioStations, searchCatalog } from './lib/api';
import { describeSiriIntent, parseSiriUrlParams, type SiriIntent } from './lib/siriIntents';
import type { AppTab, DetailView, HomeFeedData, Track } from './types/music';

function SonoraShell() {
  const {
    currentTrack,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    playTrack,
    playRadioStation,
    pausePlayback,
    resumePlayback,
    nextTrack,
    prevTrack,
    toggleShuffle,
    toggleLikeTrack,
    downloadTrack,
    likedTracks,
    downloadedTracks,
    recentlyPlayed,
    startDiscoveryStation,
  } = usePlayer();
  const { isInstalled: isStandalone } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [detailStack, setDetailStack] = useState<NonNullable<DetailView>[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [feed, setFeed] = useState<HomeFeedData | null>(null);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [siriModalOpen, setSiriModalOpen] = useState(false);
  const [siriToast, setSiriToast] = useState<string | null>(null);
  const [nowPlayingPanel, setNowPlayingPanel] = useState<'artwork' | 'lyrics' | 'queue'>('artwork');
  const [isTabMinimized, setIsTabMinimized] = useState(false);
  const [isScrolledPastTitle, setIsScrolledPastTitle] = useState(false);
  const scrollRef = useRef<HTMLElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const lastScrollTopRef = useRef(0);
  const scrollAccumRef = useRef(0);
  const scrollToggleLockRef = useRef(0);
  const siriToastTimerRef = useRef<number | null>(null);
  const handledInitialSiriRef = useRef(false);

  const loadFeed = useCallback(() => {
    setFeedLoading(true);
    setFeedError(null);
    fetchHomeFeed()
      .then((data) => setFeed(data))
      .catch(() => setFeedError('Unable to reach the music catalog right now.'))
      .finally(() => setFeedLoading(false));
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  const currentDetail = detailStack.length > 0 ? detailStack[detailStack.length - 1] : null;

  const resetScrollImmediate = useCallback(() => {
    lastScrollTopRef.current = 0;
    scrollAccumRef.current = 0;
    setIsTabMinimized(false);
    setIsScrolledPastTitle(false);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, []);

  const scrollToTop = useCallback(() => {
    lastScrollTopRef.current = 0;
    scrollAccumRef.current = 0;
    setIsTabMinimized(false);
    setIsScrolledPastTitle(false);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleMainScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = scrollRef.current;
      if (!el) return;
      const now = performance.now();
      const top = Math.max(0, el.scrollTop);
      setIsScrolledPastTitle((prev) => {
        const next = top > 42;
        return prev === next ? prev : next;
      });
      if (activeTab === 'search') return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const delta = top - lastScrollTopRef.current;
      lastScrollTopRef.current = top;

      // Ignore rubber-band bounce at the very bottom edge
      if (maxScroll > 80 && top >= maxScroll - 24) return;

      // Near top -> always expanded immediately
      if (top < 32) {
        scrollAccumRef.current = 0;
        setIsTabMinimized((prev) => (prev ? false : prev));
        return;
      }

      // Brief cooldown after a state flip prevents scroll jitter
      if (now < scrollToggleLockRef.current) return;

      if ((delta > 0 && scrollAccumRef.current < 0) || (delta < 0 && scrollAccumRef.current > 0)) {
        scrollAccumRef.current = 0;
      }
      scrollAccumRef.current += delta;

      if (scrollAccumRef.current > 28 && top > 60) {
        scrollAccumRef.current = 0;
        setIsTabMinimized((prev) => {
          if (prev) return prev;
          scrollToggleLockRef.current = now + 260;
          return true;
        });
      } else if (scrollAccumRef.current < -22) {
        scrollAccumRef.current = 0;
        setIsTabMinimized((prev) => {
          if (!prev) return prev;
          scrollToggleLockRef.current = now + 260;
          return false;
        });
      }
    });
  }, [activeTab]);

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      setActiveTab(tab);
      setDetailStack([]);
      resetScrollImmediate();
    },
    [resetScrollImmediate]
  );

  const handleSearchQueryChange = useCallback(
    (q: string) => {
      setSearchQuery(q);
      // If user starts typing while viewing an Artist/Album from Search, pop straight back to live results
      setDetailStack((prev) => (prev.length > 0 ? [] : prev));
    },
    []
  );

  const handleNavigate = useCallback(
    (view: DetailView) => {
      if (!view) {
        setDetailStack([]);
        setIsTabMinimized(false);
        return;
      }
      setDetailStack((prev) => [...prev, view]);
      resetScrollImmediate();
    },
    [resetScrollImmediate]
  );

  const handleBack = useCallback(() => {
    setDetailStack((prev) => prev.slice(0, -1));
    setIsTabMinimized(false);
    setIsScrolledPastTitle(false);
  }, []);

  const handleOpenNowPlaying = useCallback((panel: 'artwork' | 'lyrics' | 'queue') => {
    setNowPlayingPanel(panel);
    setIsNowPlayingOpen(true);
  }, [setIsNowPlayingOpen]);

  const showSiriToast = useCallback((message: string) => {
    setSiriToast(message);
    if (siriToastTimerRef.current) window.clearTimeout(siriToastTimerRef.current);
    siriToastTimerRef.current = window.setTimeout(() => setSiriToast(null), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (siriToastTimerRef.current) window.clearTimeout(siriToastTimerRef.current);
    };
  }, []);

  const executeSiriIntent = useCallback(
    async (intent: SiriIntent) => {
      showSiriToast(describeSiriIntent(intent));

      switch (intent.type) {
        case 'play-discovery':
          await startDiscoveryStation();
          handleOpenNowPlaying('artwork');
          return;
        case 'play-favorites': {
          if (likedTracks.length === 0) {
            setActiveTab('library');
            setDetailStack([{ type: 'liked' }]);
            showSiriToast('No favorites yet — star songs to build this shortcut');
            return;
          }
          const list = intent.shuffle
            ? [...likedTracks].sort(() => Math.random() - 0.5)
            : likedTracks;
          playTrack(list[0], list, 0);
          handleOpenNowPlaying('artwork');
          return;
        }
        case 'play-downloaded': {
          const list = downloadedTracks.map((d) => d.track);
          if (list.length === 0) {
            setActiveTab('library');
            setDetailStack([{ type: 'downloaded' }]);
            showSiriToast('No offline downloads yet');
            return;
          }
          const ordered = intent.shuffle ? [...list].sort(() => Math.random() - 0.5) : list;
          playTrack(ordered[0], ordered, 0);
          handleOpenNowPlaying('artwork');
          return;
        }
        case 'play-recent':
          if (recentlyPlayed.length > 0) {
            playTrack(recentlyPlayed[0], recentlyPlayed, 0);
            handleOpenNowPlaying('artwork');
          } else {
            await startDiscoveryStation();
          }
          return;
        case 'play-radio':
          setActiveTab('radio');
          setDetailStack([]);
          try {
            const { stations } = await fetchRadioStations(intent.tag);
            if (stations[0]) {
              playRadioStation(stations[0]);
            }
          } catch {
            // Keep Radio tab visible if fetch fails
          }
          return;
        case 'play-query':
          try {
            const data = await searchCatalog(intent.query);
            const candidates = [...data.songs, ...data.audiusTracks];
            if (candidates.length > 0) {
              playTrack(candidates[0], candidates, 0);
              handleOpenNowPlaying('artwork');
            } else {
              setSearchQuery(intent.query);
              setActiveTab('search');
              setDetailStack([]);
              showSiriToast(`No playable matches for “${intent.query}”`);
            }
          } catch {
            setSearchQuery(intent.query);
            setActiveTab('search');
            setDetailStack([]);
          }
          return;
        case 'open-search':
          if (intent.query) setSearchQuery(intent.query);
          setActiveTab('search');
          setDetailStack([]);
          return;
        case 'open-lyrics':
          handleOpenNowPlaying('lyrics');
          return;
        case 'open-queue':
          handleOpenNowPlaying('queue');
          return;
        case 'open-library':
          setActiveTab('library');
          setDetailStack([]);
          return;
        case 'pause':
          pausePlayback();
          return;
        case 'resume':
          resumePlayback();
          return;
        case 'next':
          nextTrack();
          return;
        case 'prev':
          prevTrack();
          return;
        case 'toggle-shuffle':
          toggleShuffle();
          return;
        case 'like-current':
          if (currentTrack) toggleLikeTrack(currentTrack);
          return;
        case 'download-current':
          if (currentTrack) void downloadTrack(currentTrack);
          return;
      }
    },
    [
      currentTrack,
      downloadTrack,
      downloadedTracks,
      handleOpenNowPlaying,
      likedTracks,
      nextTrack,
      pausePlayback,
      playRadioStation,
      playTrack,
      prevTrack,
      recentlyPlayed,
      resumePlayback,
      showSiriToast,
      startDiscoveryStation,
      toggleLikeTrack,
      toggleShuffle,
    ]
  );

  // Execute incoming Siri / Apple Shortcuts deep link once on startup
  useEffect(() => {
    if (handledInitialSiriRef.current || typeof window === 'undefined') return;
    const intent = parseSiriUrlParams(window.location.search);
    if (!intent) return;
    handledInitialSiriRef.current = true;
    // Strip query parameters so page refreshes do not re-run the shortcut
    window.history.replaceState({}, '', window.location.pathname);
    void executeSiriIntent(intent);
  }, [executeSiriIntent]);

  const viewTransitionKey = currentDetail
    ? `detail-${currentDetail.type}-${'albumId' in currentDetail ? currentDetail.albumId : 'artistId' in currentDetail ? currentDetail.artistId : 'playlistId' in currentDetail ? currentDetail.playlistId : 'name' in currentDetail ? currentDetail.name : 'liked'}`
    : `tab-${activeTab}`;

  const compactHeaderTitle = currentDetail
    ? currentDetail.type === 'album'
      ? currentDetail.seed?.title || 'Album'
      : currentDetail.type === 'artist'
        ? currentDetail.name
        : currentDetail.type === 'genre'
          ? currentDetail.name
          : currentDetail.type === 'liked'
            ? 'Favorite Songs'
            : currentDetail.type === 'downloaded'
              ? 'Downloaded'
              : 'Playlist'
    : activeTab === 'home'
      ? 'Home'
      : activeTab === 'new'
        ? 'New'
        : activeTab === 'radio'
          ? 'Radio'
          : activeTab === 'library'
            ? 'Library'
            : 'Search';

  return (
    <IPhoneFrame
      isNowPlayingOpen={isNowPlayingOpen}
      onTapDynamicIsland={() => handleOpenNowPlaying('artwork')}
    >
      {/* Background App Layer (scales subtly back like iOS when Now Playing sheet opens) */}
      <div
        className={`relative flex-1 min-h-0 flex flex-col origin-top transition-[transform,opacity,border-radius] duration-400 apple-spring ${
          isNowPlayingOpen ? 'scale-[0.94] opacity-65 rounded-[36px] overflow-hidden' : 'scale-100 opacity-100'
        }`}
      >
        {/* Main Scrollable iOS Display Container with Container Queries */}
        <main
          ref={scrollRef}
          onScroll={handleMainScroll}
          className={`@container flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 ${
            isStandalone
              ? 'pt-[max(14px,env(safe-area-inset-top))]'
              : 'pt-[max(14px,env(safe-area-inset-top))] sm:pt-[56px]'
          } ${
            currentTrack
              ? 'pb-[calc(168px+env(safe-area-inset-bottom))]'
              : 'pb-[calc(104px+env(safe-area-inset-bottom))]'
          }`}
        >
          <div key={viewTransitionKey} className="animate-liquid-tab">
            {currentDetail ? (
              <DetailViewPanel
                view={currentDetail}
                onBack={handleBack}
                onNavigate={handleNavigate}
                onAddToPlaylist={setPlaylistModalTrack}
              />
            ) : activeTab === 'home' ? (
              <HomeView
                feed={feed}
                loading={feedLoading}
                error={feedError}
                onRetry={loadFeed}
                onNavigate={handleNavigate}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            ) : activeTab === 'new' ? (
              <NewView
                feed={feed}
                loading={feedLoading}
                onNavigate={handleNavigate}
                onAddToPlaylist={setPlaylistModalTrack}
              />
            ) : activeTab === 'radio' ? (
              <RadioView />
            ) : activeTab === 'library' ? (
              <LibraryView onNavigate={handleNavigate} />
            ) : (
              <SearchView
                initialQuery={searchQuery}
                onQueryChange={handleSearchQueryChange}
                onNavigate={handleNavigate}
                onAddToPlaylist={setPlaylistModalTrack}
              />
            )}
          </div>
        </main>

        {/* Progressive Top Scroll Blur behind Status Bar & Dynamic Island */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 inset-x-0 z-10 ios-top-scroll-blur bg-[#F5F5F7]/65 dark:bg-black/55 transition-[height] duration-200 ${
            isScrolledPastTitle
              ? isStandalone
                ? 'h-[calc(44px+env(safe-area-inset-top))]'
                : 'h-[calc(44px+env(safe-area-inset-top))] sm:h-[88px]'
              : 'h-[62px]'
          }`}
        />

        {/* Scroll-Reactive Apple Music Compact Centered Inline Title */}
        <div
          className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center transition-all duration-200 ${
            isStandalone
              ? 'top-[max(8px,env(safe-area-inset-top))]'
              : 'top-[max(8px,env(safe-area-inset-top))] sm:top-[52px]'
          } ${
            isScrolledPastTitle
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 -translate-y-1.5'
          }`}
        >
          <button
            type="button"
            tabIndex={isScrolledPastTitle ? 0 : -1}
            onClick={scrollToTop}
            aria-label={`Scroll to top of ${compactHeaderTitle}`}
            className={`px-4 py-1 rounded-full text-[15px] font-bold tracking-[-0.015em] text-zinc-950 dark:text-white truncate max-w-[68%] ${
              isScrolledPastTitle ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            {compactHeaderTitle}
          </button>
        </div>

        {/* Progressive Bottom Optical Blur behind Liquid Glass Dock */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-0 h-[118px] z-10 ios-bottom-scroll-blur bg-gradient-to-t from-[#F5F5F7]/75 via-[#F5F5F7]/25 to-transparent dark:from-black/75 dark:via-black/28 dark:to-transparent"
        />

        {/* Detached iOS 27 Liquid Glass Tab Bar + Scroll-Reactive Inline Mini-Player + Search Orb */}
        <FloatingPlayerAndDock
          activeTab={activeTab}
          isMinimized={isTabMinimized}
          onExpandDock={() => setIsTabMinimized(false)}
          searchQuery={searchQuery}
          onSearchQueryChange={handleSearchQueryChange}
          onSelectTab={handleSelectTab}
          onOpenNowPlaying={handleOpenNowPlaying}
        />
      </div>

      {/* Full-Bleed Reference Now Playing Sheet */}
      <NowPlayingSheet
        initialPanel={nowPlayingPanel}
        onNavigate={handleNavigate}
        onAddToPlaylist={setPlaylistModalTrack}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* iOS Bottom Sheet Modals (contained inside the iPhone screen) */}
      <AddToPlaylistModal
        track={playlistModalTrack}
        onClose={() => setPlaylistModalTrack(null)}
      />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenSiri={() => setSiriModalOpen(true)}
      />

      <SiriShortcutsModal
        open={siriModalOpen}
        onClose={() => setSiriModalOpen(false)}
        onRunIntent={(intent) => void executeSiriIntent(intent)}
      />

      {/* Subtle Siri / Shortcut action feedback toast */}
      {siriToast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-[max(16px,env(safe-area-inset-top))] sm:top-[58px] left-1/2 -translate-x-1/2 z-[60] max-w-[88%] px-4 py-2 rounded-full liquid-glass-dark-control text-white text-xs font-semibold shadow-xl truncate animate-sheet-up"
        >
          {siriToast}
        </div>
      )}

      <OfflineIndicator />
    </IPhoneFrame>
  );
}

export default function App() {
  return (
    <PlayerProvider>
      <SonoraShell />
    </PlayerProvider>
  );
}
