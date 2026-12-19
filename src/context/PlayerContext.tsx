import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchAlbumDetail,
  fetchRecommendations,
  fetchTrackLyrics,
  resolveFullTrackIds,
  searchCatalog,
  type ResolvedTrackStream,
} from '../lib/api';
import {
  clearAllDownloads,
  deleteDownloadedTrack,
  downloadTrackWithProgress,
  getDownloadedRecord,
  listDownloadedMeta,
} from '../lib/downloads';
import {
  emptyTasteProfile,
  recordAlbumSignal,
  recordSearchSignal,
  recordTrackSignal,
  seedGenresInProfile,
  summarizeTasteProfile,
  type TasteProfileState,
} from '../lib/tasteProfile';
import { extractPaletteFromImage, getDeterministicPalette, type AmbientPalette } from '../lib/colorExtractor';
import type {
  AlbumSummary,
  AudioSourceKind,
  DownloadedTrackMeta,
  EnginePreference,
  LyricsPayload,
  PinnedItem,
  RadioStation,
  RecommendationsPayload,
  RepeatMode,
  TasteProfileSummary,
  Track,
  UserPlaylist,
} from '../types/music';

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (vol: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
            onError?: (e: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface PlayerTimeContextValue {
  currentTime: number;
  duration: number;
}

interface PlayerContextValue {
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  activeSource: AudioSourceKind | null;
  playbackNotice: string | null;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  isNowPlayingOpen: boolean;
  setIsNowPlayingOpen: (open: boolean) => void;
  palette: AmbientPalette;
  lyrics: LyricsPayload | null;
  lyricsLoading: boolean;

  // Library & Preferences
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  enginePreference: EnginePreference;
  setEnginePreference: (pref: EnginePreference) => void;
  likedTracks: Track[];
  isTrackLiked: (trackId: string) => boolean;
  toggleLikeTrack: (track: Track) => void;
  savedAlbums: AlbumSummary[];
  isAlbumSaved: (albumId: string) => boolean;
  toggleSaveAlbum: (album: AlbumSummary) => void;
  playlists: UserPlaylist[];
  createPlaylist: (name: string, description?: string, initialTrack?: Track) => UserPlaylist;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  recentlyPlayed: Track[];
  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;

  // Offline Downloads
  downloadedTracks: DownloadedTrackMeta[];
  downloadProgress: Record<string, number>;
  totalDownloadBytes: number;
  isTrackDownloaded: (trackId: string) => boolean;
  downloadTrack: (track: Track) => Promise<void>;
  downloadMany: (tracks: Track[]) => Promise<void>;
  removeDownload: (trackId: string) => Promise<void>;
  clearDownloads: () => Promise<void>;

  // Music Pins (iOS 26/27)
  pinnedItems: PinnedItem[];
  isPinned: (kind: PinnedItem['kind'], id: string) => boolean;
  togglePinTrack: (track: Track) => void;
  togglePinAlbum: (album: AlbumSummary) => void;
  togglePinPlaylist: (playlistId: string) => void;

  // AutoMix transitions
  autoMix: boolean;
  toggleAutoMix: () => void;

  // Personalized Recommendation Algorithm & Infinite AutoPlay
  tasteSummary: TasteProfileSummary;
  recommendations: RecommendationsPayload | null;
  recommendationsLoading: boolean;
  refreshRecommendations: (force?: boolean) => Promise<void>;
  seedTasteGenres: (genres: string[]) => void;
  resetTasteProfile: () => void;
  autoPlay: boolean;
  toggleAutoPlay: () => void;
  startDiscoveryStation: () => Promise<void>;

  // Playback Controls
  playTrack: (track: Track, newQueue?: Track[], startIndex?: number) => void;
  playAlbumNow: (album: AlbumSummary) => Promise<boolean>;
  playQueryNow: (query: string) => Promise<boolean>;
  playRadioStation: (station: RadioStation) => void;
  togglePlayPause: () => void;
  pausePlayback: () => void;
  resumePlayback: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueueNext: (track: Track) => void;
  addToQueueLast: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  jumpToQueueIndex: (index: number) => void;
  clearUpcomingQueue: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
const PlayerTimeContext = createContext<PlayerTimeContextValue>({ currentTime: 0, duration: 0 });

const STORAGE_KEYS = {
  liked: 'sonora_liked_tracks_v1',
  albums: 'sonora_saved_albums_v1',
  playlists: 'sonora_playlists_v1',
  recent: 'sonora_recent_tracks_v1',
  searches: 'sonora_recent_searches_v1',
  theme: 'sonora_theme_v1',
  engine: 'sonora_engine_pref_v1',
  pins: 'sonora_pins_v1',
  autoMix: 'sonora_automix_v1',
  taste: 'sonora_taste_profile_v1',
  autoPlay: 'sonora_autoplay_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [activeSource, setActiveSource] = useState<AudioSourceKind | null>(null);
  const [playbackNotice, setPlaybackNotice] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [palette, setPalette] = useState<AmbientPalette>(() => getDeterministicPalette('sonora'));
  const [lyrics, setLyrics] = useState<LyricsPayload | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  // Persisted library & settings
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = readStorage<'dark' | 'light'>(STORAGE_KEYS.theme, 'dark');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [enginePreference, setEnginePreferenceState] = useState<EnginePreference>(() => {
    const saved = readStorage<EnginePreference>(STORAGE_KEYS.engine, 'auto');
    return saved === 'direct-only' || saved === 'preview-only' ? saved : 'auto';
  });
  const [likedTracks, setLikedTracks] = useState<Track[]>(() => readStorage(STORAGE_KEYS.liked, []));
  const [savedAlbums, setSavedAlbums] = useState<AlbumSummary[]>(() =>
    readStorage(STORAGE_KEYS.albums, [])
  );
  const [playlists, setPlaylists] = useState<UserPlaylist[]>(() =>
    readStorage(STORAGE_KEYS.playlists, [])
  );
  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>(() =>
    readStorage(STORAGE_KEYS.recent, [])
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readStorage(STORAGE_KEYS.searches, [])
  );
  const [downloadedTracks, setDownloadedTracks] = useState<DownloadedTrackMeta[]>([]);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [pinnedItems, setPinnedItems] = useState<PinnedItem[]>(() =>
    readStorage<PinnedItem[]>(STORAGE_KEYS.pins, [])
  );
  const [autoMix, setAutoMix] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.autoMix, true)
  );
  const [autoPlay, setAutoPlay] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.autoPlay, true)
  );
  const [tasteProfile, setTasteProfile] = useState<TasteProfileState>(() => {
    const saved = readStorage<TasteProfileState | null>(STORAGE_KEYS.taste, null);
    if (saved && saved.artists && saved.genres && Array.isArray(saved.heardTrackIds)) {
      return saved;
    }
    return emptyTasteProfile();
  });
  const [recommendations, setRecommendations] = useState<RecommendationsPayload | null>(null);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);

  const tasteSummary = useMemo(
    () => summarizeTasteProfile(tasteProfile, likedTracks),
    [tasteProfile, likedTracks]
  );

  const currentTrack = queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;

  // Refs for stable playback handlers
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const ytReadyResolversRef = useRef<Array<() => void>>([]);
  const ytCandidatesRef = useRef<string[]>([]);
  const ytCandidateIdxRef = useRef(0);
  const activeDriverRef = useRef<'html5' | 'youtube' | null>(null);
  const playRequestIdRef = useRef(0);
  const currentTrackRef = useRef<Track | null>(null);
  const queueRef = useRef<Track[]>([]);
  const queueIndexRef = useRef(-1);
  const repeatRef = useRef<RepeatMode>('off');
  const shuffleRef = useRef(false);
  const volumeRef = useRef(0.85);
  const isMutedRef = useRef(false);
  const enginePrefRef = useRef<EnginePreference>(enginePreference);
  const ytFallbackTimerRef = useRef<number | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const autoMixRef = useRef<boolean>(autoMix);
  const autoMixAdvancedRef = useRef<boolean>(false);
  const fadeInTimerRef = useRef<number | null>(null);
  const autoPlayRef = useRef<boolean>(autoPlay);
  const autoPlayFetchingRef = useRef<boolean>(false);
  const completedTrackIdRef = useRef<string | null>(null);
  const currentTimeRef = useRef<number>(0);
  const durationRef = useRef<number>(0);
  const isNowPlayingOpenRef = useRef<boolean>(false);
  const lastMediaPosSyncRef = useRef<number>(0);
  const tasteProfileRef = useRef<TasteProfileState>(tasteProfile);
  const tasteSummaryRef = useRef<TasteProfileSummary>(tasteSummary);
  const lastRecSignatureRef = useRef<string>('');
  const downloadedIdsRef = useRef<Set<string>>(new Set());
  const streamResolveCacheRef = useRef<Map<string, ResolvedTrackStream>>(new Map());
  const activeSourceRef = useRef<AudioSourceKind | null>(null);
  const directFallbackRef = useRef<() => void>(() => {});

  const likedTrackIdSet = useMemo(() => new Set(likedTracks.map((t) => t.id)), [likedTracks]);
  const savedAlbumIdSet = useMemo(() => new Set(savedAlbums.map((a) => a.id)), [savedAlbums]);
  const downloadedIdSet = useMemo(
    () => new Set(downloadedTracks.map((d) => d.track.id)),
    [downloadedTracks]
  );
  const pinnedKeySet = useMemo(
    () => new Set(pinnedItems.map((item) => `${item.kind}:${item.id}`)),
    [pinnedItems]
  );

  currentTrackRef.current = currentTrack;
  queueRef.current = queue;
  queueIndexRef.current = queueIndex;
  repeatRef.current = repeat;
  shuffleRef.current = shuffle;
  volumeRef.current = volume;
  isMutedRef.current = isMuted;
  enginePrefRef.current = enginePreference;
  autoMixRef.current = autoMix;
  autoPlayRef.current = autoPlay;
  isNowPlayingOpenRef.current = isNowPlayingOpen;
  tasteProfileRef.current = tasteProfile;
  tasteSummaryRef.current = tasteSummary;
  downloadedIdsRef.current = downloadedIdSet;
  activeSourceRef.current = activeSource;

  // Immediately sync live playback clock when Now Playing sheet opens
  useEffect(() => {
    if (isNowPlayingOpen) {
      setCurrentTime(currentTimeRef.current);
      setDuration(durationRef.current);
    }
  }, [isNowPlayingOpen]);

  // Pre-warm YouTube IFrame API script lightly so Tier 2 full-track fallback is instant if ever needed
  useEffect(() => {
    if (typeof document === 'undefined' || window.YT?.Player) return;
    if (document.getElementById('yt-iframe-api-script')) return;
    const script = document.createElement('script');
    script.id = 'yt-iframe-api-script';
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  // Persist user library lists
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.liked, JSON.stringify(likedTracks));
    } catch { /* noop */ }
  }, [likedTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.albums, JSON.stringify(savedAlbums));
    } catch { /* noop */ }
  }, [savedAlbums]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists));
    } catch { /* noop */ }
  }, [playlists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(recentlyPlayed));
    } catch { /* noop */ }
  }, [recentlyPlayed]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.searches, JSON.stringify(recentSearches));
    } catch { /* noop */ }
  }, [recentSearches]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.pins, JSON.stringify(pinnedItems));
    } catch { /* noop */ }
  }, [pinnedItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.autoMix, JSON.stringify(autoMix));
    } catch { /* noop */ }
  }, [autoMix]);

  // Load offline downloads index from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    listDownloadedMeta().then((items) => {
      if (!cancelled) setDownloadedTracks(items);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setEnginePreference = useCallback((pref: EnginePreference) => {
    setEnginePreferenceState(pref);
    try {
      localStorage.setItem(STORAGE_KEYS.engine, JSON.stringify(pref));
    } catch { /* noop */ }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Load ambient palette and synced lyrics when current track changes
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }

    let cancelled = false;
    extractPaletteFromImage(currentTrack.artwork, currentTrack.title + currentTrack.artist).then(
      (pal) => {
        if (!cancelled) setPalette(pal);
      }
    );

    if (currentTrack.isLive) {
      setLyrics({ found: false, synced: false, lines: [], plainText: '' });
      setLyricsLoading(false);
    } else {
      setLyricsLoading(true);
      (async () => {
        try {
          const offlineRec = await getDownloadedRecord(currentTrack.id);
          if (cancelled) return;
          if (offlineRec?.lyrics?.found) {
            setLyrics(offlineRec.lyrics);
            return;
          }
          const res = await fetchTrackLyrics(currentTrack);
          if (!cancelled) setLyrics(res);
        } catch {
          if (!cancelled) setLyrics({ found: false, synced: false, lines: [], plainText: '' });
        } finally {
          if (!cancelled) setLyricsLoading(false);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id]);

  // Clear YT fallback watchdog
  const clearYtFallbackTimer = useCallback(() => {
    if (ytFallbackTimerRef.current !== null) {
      window.clearTimeout(ytFallbackTimerRef.current);
      ytFallbackTimerRef.current = null;
    }
  }, []);

  // Helper to revoke any active offline blob URL
  const revokeActiveBlobUrl = useCallback(() => {
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
  }, []);

  const clearFadeInTimer = useCallback(() => {
    if (fadeInTimerRef.current !== null) {
      window.clearInterval(fadeInTimerRef.current);
      fadeInTimerRef.current = null;
    }
  }, []);

  const triggerAutoMixFadeIn = useCallback(
    (driver: 'html5' | 'youtube') => {
      clearFadeInTimer();
      if (isMutedRef.current || volumeRef.current <= 0.05) return;
      const target = volumeRef.current;
      let step = 0;
      const totalSteps = 10;
      const apply = (v: number) => {
        if (driver === 'html5' && audioRef.current) {
          audioRef.current.volume = v;
        } else if (driver === 'youtube') {
          try {
            ytPlayerRef.current?.setVolume(Math.round(v * 100));
          } catch { /* noop */ }
        }
      };
      apply(target * 0.18);
      fadeInTimerRef.current = window.setInterval(() => {
        step += 1;
        const pct = step / totalSteps;
        apply(target * (0.18 + 0.82 * pct));
        if (step >= totalSteps) {
          clearFadeInTimer();
        }
      }, 110);
    },
    [clearFadeInTimer]
  );

  // Start HTML5 audio stream
  const startHtml5Audio = useCallback(
    (
      url: string,
      kind: AudioSourceKind,
      fallbackDuration: number,
      notice?: string,
      fadeIn = false
    ) => {
      clearYtFallbackTimer();
      clearFadeInTimer();
      try {
        ytPlayerRef.current?.stopVideo();
      } catch { /* noop */ }

      const audio = audioRef.current;
      if (!audio) return;

      activeDriverRef.current = 'html5';
      setActiveSource(kind);
      setPlaybackNotice(notice || null);
      setIsBuffering(true);
      currentTimeRef.current = 0;
      const nextDur = kind === 'radio' ? 0 : fallbackDuration;
      durationRef.current = nextDur;
      setCurrentTime(0);
      setDuration(nextDur);

      audio.src = url;
      const targetVol = isMutedRef.current ? 0 : volumeRef.current;
      audio.volume = fadeIn ? targetVol * 0.18 : targetVol;
      audio
        .play()
        .then(() => {
          if (fadeIn) triggerAutoMixFadeIn('html5');
        })
        .catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackNotice('Tap Play to begin audio playback.');
        });
    },
    [clearYtFallbackTimer, clearFadeInTimer, triggerAutoMixFadeIn]
  );

  // Fallback helper when YouTube videoId fails or is blocked
  const fallbackFromYouTube = useCallback(() => {
    clearYtFallbackTimer();
    const candidates = ytCandidatesRef.current;
    const nextCandidateIdx = ytCandidateIdxRef.current + 1;

    if (nextCandidateIdx < candidates.length && nextCandidateIdx < 3 && ytPlayerRef.current) {
      ytCandidateIdxRef.current = nextCandidateIdx;
      setIsBuffering(true);
      try {
        ytPlayerRef.current.loadVideoById(candidates[nextCandidateIdx]);
        ytPlayerRef.current.setVolume(isMutedRef.current ? 0 : Math.round(volumeRef.current * 100));
        ytFallbackTimerRef.current = window.setTimeout(() => {
          if (activeDriverRef.current === 'youtube' && ytPlayerRef.current?.getPlayerState() !== 1) {
            fallbackFromYouTube();
          }
        }, 4500);
        return;
      } catch {
        // continue to preview fallback
      }
    }

    const track = currentTrackRef.current;
    if (track?.previewUrl) {
      startHtml5Audio(
        track.previewUrl,
        'itunes-preview',
        30,
        'Playing 30s Apple AAC preview'
      );
    } else {
      setIsBuffering(false);
      setIsPlaying(false);
      setPlaybackNotice('Stream unavailable for this track.');
    }
  }, [clearYtFallbackTimer, startHtml5Audio]);

  // Ensure YouTube IFrame API is mounted & ready
  const ensureYouTubeReady = useCallback((): Promise<boolean> => {
    if (ytReadyRef.current && ytPlayerRef.current) {
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      const timeout = window.setTimeout(() => resolve(false), 6000);
      ytReadyResolversRef.current.push(() => {
        window.clearTimeout(timeout);
        resolve(Boolean(ytPlayerRef.current));
      });

      const mountPlayer = () => {
        if (ytPlayerRef.current || !ytContainerRef.current || !window.YT?.Player) return;
        ytPlayerRef.current = new window.YT.Player(ytContainerRef.current, {
          height: '200',
          width: '200',
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              ytReadyRef.current = true;
              const resolvers = ytReadyResolversRef.current.splice(0);
              resolvers.forEach((fn) => fn());
            },
            onStateChange: (event) => {
              if (activeDriverRef.current !== 'youtube') return;
              const state = event.data;
              if (state === 1) {
                // PLAYING
                clearYtFallbackTimer();
                setIsBuffering(false);
                setIsPlaying(true);
                try {
                  const d = ytPlayerRef.current?.getDuration() || 0;
                  if (d > 0) setDuration(d);
                } catch { /* noop */ }
              } else if (state === 2) {
                // PAUSED
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (state === 3) {
                // BUFFERING
                setIsBuffering(true);
              } else if (state === 5) {
                // CUED -> nudge playback immediately
                try {
                  ytPlayerRef.current?.playVideo();
                } catch { /* noop */ }
              } else if (state === 0) {
                // ENDED
                handleTrackEndedRef.current();
              }
            },
            onError: () => {
              if (activeDriverRef.current !== 'youtube') return;
              fallbackFromYouTube();
            },
          },
        });
      };

      if (window.YT?.Player) {
        mountPlayer();
      } else {
        const prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          prevReady?.();
          mountPlayer();
        };
        if (!document.getElementById('yt-iframe-api-script')) {
          const script = document.createElement('script');
          script.id = 'yt-iframe-api-script';
          script.src = 'https://www.youtube.com/iframe_api';
          script.async = true;
          document.head.appendChild(script);
        }
      }
    });
  }, [clearYtFallbackTimer, fallbackFromYouTube]);

  // Core playback launcher for a Track (offline-first IndexedDB lookup + AutoMix support)
  const startTrackPlayback = useCallback(
    async (track: Track, isAutoMixTransition = false) => {
      const reqId = ++playRequestIdRef.current;
      autoMixAdvancedRef.current = false;
      clearYtFallbackTimer();
      clearFadeInTimer();
      revokeActiveBlobUrl();

      // Detach active driver BEFORE pausing so stale pause/error events never race with the new track
      activeDriverRef.current = null;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      try {
        ytPlayerRef.current?.pauseVideo();
      } catch { /* noop */ }

      setPlaybackNotice(null);
      setIsBuffering(true);
      setIsPlaying(true);
      currentTimeRef.current = 0;
      const initialDur = track.isLive ? 0 : track.duration || 0;
      durationRef.current = initialDur;
      setCurrentTime(0);
      setDuration(initialDur);

      // Update Recently Played & record play signal in Taste Profile
      if (!track.isLive) {
        completedTrackIdRef.current = null;
        setRecentlyPlayed((prev) => {
          const filtered = prev.filter((t) => t.id !== track.id);
          return [track, ...filtered].slice(0, 24);
        });
        setTasteProfile((prev) => recordTrackSignal(prev, track, 'play'));
      }

      // 0. Offline-First: only await IndexedDB if this track is actually downloaded
      if (!track.isLive && downloadedIdsRef.current.has(track.id)) {
        const offlineRecord = await getDownloadedRecord(track.id);
        if (reqId !== playRequestIdRef.current) return;
        if (offlineRecord) {
          const blobUrl = URL.createObjectURL(offlineRecord.blob);
          activeBlobUrlRef.current = blobUrl;
          startHtml5Audio(
            blobUrl,
            'offline',
            offlineRecord.isFullTrack ? track.duration || 180 : 30,
            offlineRecord.isFullTrack ? undefined : 'Offline 30s Apple AAC preview',
            isAutoMixTransition
          );
          return;
        }
      }

      // 1. Live Radio Station -> Direct HTML5 audio (starts synchronously in click gesture)
      if (track.source === 'radio' && track.directStreamUrl) {
        startHtml5Audio(track.directStreamUrl, 'radio', 0);
        return;
      }

      // 2. Audius Direct Full-Length Hi-Fi Stream -> Direct HTML5 audio (starts synchronously)
      if (track.source === 'audius' && track.directStreamUrl) {
        startHtml5Audio(
          track.directStreamUrl,
          'audius',
          track.duration || 180,
          undefined,
          isAutoMixTransition
        );
        return;
      }

      // 3. Apple Catalog Track
      const pref = enginePrefRef.current;
      if (pref === 'preview-only' && track.previewUrl) {
        startHtml5Audio(
          track.previewUrl,
          'itunes-preview',
          30,
          'Official Apple AAC preview',
          isAutoMixTransition
        );
        return;
      }

      // Multi-Tier Full-Track Resolver:
      //   Tier 1 -> Direct 320kbps/160kbps full-length AAC/MP4 in native HTML5 <audio>
      //   Tier 2 -> Pre-warmed YouTube Music full-track fallback
      //   Tier 3 -> Official 30s Apple AAC preview (last resort only)
      const cacheKey = `${track.title.toLowerCase()}::${track.artist.toLowerCase()}`;
      const cachedStream = streamResolveCacheRef.current.get(cacheKey);

      const startYouTubeCandidates = async (videoIds: string[]): Promise<boolean> => {
        if (pref !== 'auto' || videoIds.length === 0) return false;
        const ytReady = await Promise.race([
          ensureYouTubeReady(),
          new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 5500)),
        ]);
        if (reqId !== playRequestIdRef.current) return true;
        if (!ytReady || !ytPlayerRef.current) return false;

        ytCandidatesRef.current = videoIds;
        ytCandidateIdxRef.current = 0;
        activeDriverRef.current = 'youtube';
        setActiveSource('youtube');
        setPlaybackNotice(null);

        const targetVol = isMutedRef.current ? 0 : Math.round(volumeRef.current * 100);
        ytPlayerRef.current.setVolume(
          isAutoMixTransition ? Math.round(targetVol * 0.2) : targetVol
        );
        ytPlayerRef.current.loadVideoById(videoIds[0]);
        try {
          ytPlayerRef.current.playVideo();
        } catch { /* noop */ }
        if (isAutoMixTransition) {
          triggerAutoMixFadeIn('youtube');
        }

        ytFallbackTimerRef.current = window.setTimeout(() => {
          if (
            reqId === playRequestIdRef.current &&
            activeDriverRef.current === 'youtube' &&
            ytPlayerRef.current?.getPlayerState() !== 1
          ) {
            fallbackFromYouTube();
          }
        }, 6500);
        return true;
      };

      // Quietly pre-resolve the next track in queue so transitions are instantaneous
      const cacheStreamResult = (key: string, res: ResolvedTrackStream) => {
        const map = streamResolveCacheRef.current;
        if (map.size >= 80) {
          const oldest = map.keys().next().value;
          if (oldest) map.delete(oldest);
        }
        map.set(key, res);
      };

      const preResolveNextInQueue = () => {
        const nextCandidate = queueRef.current[queueIndexRef.current + 1];
        if (!nextCandidate || nextCandidate.isLive || nextCandidate.source !== 'apple') return;
        const nextKey = `${nextCandidate.title.toLowerCase()}::${nextCandidate.artist.toLowerCase()}`;
        if (streamResolveCacheRef.current.has(nextKey)) return;
        resolveFullTrackIds(nextCandidate.title, nextCandidate.artist, nextCandidate.duration)
          .then((res) => {
            if (res.directAudioUrl || res.videoIds.length > 0) {
              cacheStreamResult(nextKey, res);
            }
          })
          .catch(() => {});
      };

      try {
        const resolved: ResolvedTrackStream = cachedStream
          ? cachedStream
          : await Promise.race([
              resolveFullTrackIds(track.title, track.artist, track.duration),
              new Promise<ResolvedTrackStream>((resolve) =>
                window.setTimeout(
                  () =>
                    resolve({
                      directAudioUrl: null,
                      directDuration: null,
                      directBitrate: null,
                      directProvider: null,
                      videoIds: track.youtubeVideoId ? [track.youtubeVideoId] : [],
                    }),
                  5000
                )
              ),
            ]);

        if (reqId !== playRequestIdRef.current) return;

        if (!cachedStream && (resolved.directAudioUrl || resolved.videoIds.length > 0)) {
          cacheStreamResult(cacheKey, resolved);
        }

        const fallbackVideoIds =
          resolved.videoIds.length > 0
            ? resolved.videoIds
            : track.youtubeVideoId
              ? [track.youtubeVideoId]
              : [];

        // Tier 1: Direct 320kbps/160kbps Full-Length Native HTML5 Audio
        if (resolved.directAudioUrl) {
          directFallbackRef.current = () => {
            if (reqId !== playRequestIdRef.current) return;
            void startYouTubeCandidates(fallbackVideoIds).then((started) => {
              if (!started && reqId === playRequestIdRef.current && track.previewUrl) {
                startHtml5Audio(
                  track.previewUrl,
                  'itunes-preview',
                  30,
                  'Playing 30s Apple AAC preview'
                );
              }
            });
          };
          startHtml5Audio(
            resolved.directAudioUrl,
            'direct-full',
            resolved.directDuration || track.duration || 180,
            undefined,
            isAutoMixTransition
          );
          preResolveNextInQueue();
          return;
        }

        // Tier 2: Full-Track YouTube Music IFrame Fallback
        if (fallbackVideoIds.length > 0) {
          const startedYt = await startYouTubeCandidates(fallbackVideoIds);
          if (startedYt) {
            preResolveNextInQueue();
            return;
          }
        }
      } catch {
        if (reqId !== playRequestIdRef.current) return;
      }

      // Tier 3 (Last Resort): Official 30s Apple AAC preview
      if (track.previewUrl) {
        startHtml5Audio(
          track.previewUrl,
          'itunes-preview',
          30,
          'Playing 30s Apple AAC preview',
          isAutoMixTransition
        );
      } else {
        setIsBuffering(false);
        setIsPlaying(false);
        setPlaybackNotice('No playable stream found for this track.');
      }
    },
    [
      clearYtFallbackTimer,
      clearFadeInTimer,
      revokeActiveBlobUrl,
      ensureYouTubeReady,
      fallbackFromYouTube,
      startHtml5Audio,
      triggerAutoMixFadeIn,
    ]
  );

  // Ref for track-ended callback
  const handleTrackEndedRef = useRef<() => void>(() => {});

  const extendQueueWithAutoPlay = useCallback(async (seedTrack?: Track | null) => {
    if (autoPlayFetchingRef.current) return;
    autoPlayFetchingRef.current = true;
    try {
      const summary = tasteSummaryRef.current;
      const profile = tasteProfileRef.current;
      const artists = [
        ...(seedTrack && !seedTrack.isLive ? [seedTrack.artist] : []),
        ...summary.topArtists.map((a) => a.name),
      ];
      const genres = [
        ...(seedTrack?.genre ? [seedTrack.genre] : []),
        ...summary.topGenres.map((g) => g.name),
      ];
      if (artists.length === 0 && genres.length === 0) {
        setIsPlaying(false);
        return;
      }
      const existingQueueIds = queueRef.current.map((t) => t.id);
      const excludeIds = [...new Set([...profile.heardTrackIds, ...existingQueueIds])].slice(0, 160);
      const res = await fetchRecommendations({
        topArtists: artists.slice(0, 5),
        topGenres: genres.slice(0, 4),
        excludeIds,
        excludeArtists: summary.skippedArtists,
      });
      const fresh = res.madeForYou.filter((t) => !existingQueueIds.includes(t.id));
      if (fresh.length === 0) {
        setIsPlaying(false);
        return;
      }
      const nextIdx = queueRef.current.length;
      setQueue((prev) => [...prev, ...fresh.slice(0, 8)]);
      setQueueIndex(nextIdx);
      startTrackPlayback(fresh[0], true);
    } catch {
      setIsPlaying(false);
    } finally {
      autoPlayFetchingRef.current = false;
    }
  }, [startTrackPlayback]);

  const nextTrack = useCallback(
    (isAutoMixTransition = false, isManualSkip = false) => {
      const q = queueRef.current;
      const idx = queueIndexRef.current;
      if (q.length === 0) return;

      // Record early skip negative signal when listener skips manually before 15s
      const cur = currentTrackRef.current;
      if (
        isManualSkip &&
        cur &&
        !cur.isLive &&
        currentTimeRef.current >= 2 &&
        currentTimeRef.current < 15 &&
        completedTrackIdRef.current !== cur.id
      ) {
        setTasteProfile((prev) => recordTrackSignal(prev, cur, 'skip'));
      }

      if (shuffleRef.current && q.length > 1) {
        let randomIdx = Math.floor(Math.random() * q.length);
        if (randomIdx === idx) randomIdx = (idx + 1) % q.length;
        setQueueIndex(randomIdx);
        startTrackPlayback(q[randomIdx], isAutoMixTransition);
        return;
      }

      if (idx + 1 < q.length) {
        const nextIdx = idx + 1;
        setQueueIndex(nextIdx);
        startTrackPlayback(q[nextIdx], isAutoMixTransition);
      } else if (repeatRef.current === 'all') {
        setQueueIndex(0);
        startTrackPlayback(q[0], isAutoMixTransition);
      } else if (autoPlayRef.current && cur && !cur.isLive) {
        void extendQueueWithAutoPlay(cur);
      } else {
        setIsPlaying(false);
      }
    },
    [startTrackPlayback, extendQueueWithAutoPlay]
  );

  const seekTo = useCallback((seconds: number) => {
    if (currentTrackRef.current?.isLive) return;
    const clamped = Math.max(0, seconds);
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
    if (activeDriverRef.current === 'youtube' && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.seekTo(clamped, true);
      } catch { /* noop */ }
    } else if (activeDriverRef.current === 'html5' && audioRef.current) {
      audioRef.current.currentTime = clamped;
    }
    if ('mediaSession' in navigator && typeof navigator.mediaSession.setPositionState === 'function') {
      const effectiveDur = durationRef.current || currentTrackRef.current?.duration || 0;
      if (effectiveDur > 0) {
        try {
          navigator.mediaSession.setPositionState({
            duration: effectiveDur,
            playbackRate: 1,
            position: Math.max(0, Math.min(effectiveDur, clamped)),
          });
          lastMediaPosSyncRef.current = performance.now();
        } catch { /* noop */ }
      }
    }
  }, []);

  const prevTrack = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (q.length === 0) return;

    if (currentTimeRef.current > 3.5 && !currentTrackRef.current?.isLive) {
      seekTo(0);
      return;
    }

    if (idx > 0) {
      const prevIdx = idx - 1;
      setQueueIndex(prevIdx);
      startTrackPlayback(q[prevIdx]);
    } else if (repeatRef.current === 'all') {
      const lastIdx = q.length - 1;
      setQueueIndex(lastIdx);
      startTrackPlayback(q[lastIdx]);
    } else {
      seekTo(0);
    }
  }, [seekTo, startTrackPlayback]);

  handleTrackEndedRef.current = () => {
    if (repeatRef.current === 'one' && currentTrackRef.current) {
      seekTo(0);
      if (activeDriverRef.current === 'youtube') {
        ytPlayerRef.current?.playVideo();
      } else {
        audioRef.current?.play().catch(() => {});
      }
      return;
    }
    nextTrack();
  };

  // Mount persistent HTML5 audio element & poll YouTube clock
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;

    const onPlaying = () => {
      if (activeDriverRef.current !== 'html5') return;
      setIsBuffering(false);
      setIsPlaying(true);
    };
    const onPause = () => {
      if (activeDriverRef.current !== 'html5') return;
      setIsPlaying(false);
    };
    const onWaiting = () => {
      if (activeDriverRef.current !== 'html5') return;
      setIsBuffering(true);
    };
    const maybeApplyAutoMix = (driver: 'html5' | 'youtube', time: number, dur: number) => {
      const cur = currentTrackRef.current;
      // Record strong completion affinity signal once listener hears >= 60% of a track
      if (
        cur &&
        !cur.isLive &&
        Number.isFinite(dur) &&
        dur >= 18 &&
        time / dur >= 0.6 &&
        completedTrackIdRef.current !== cur.id
      ) {
        completedTrackIdRef.current = cur.id;
        setTasteProfile((prev) => recordTrackSignal(prev, cur, 'complete'));
      }

      if (
        !autoMixRef.current ||
        autoMixAdvancedRef.current ||
        cur?.isLive ||
        repeatRef.current === 'one' ||
        !Number.isFinite(dur) ||
        dur < 16
      ) {
        return;
      }
      const hasNext =
        queueIndexRef.current + 1 < queueRef.current.length ||
        repeatRef.current === 'all' ||
        (shuffleRef.current && queueRef.current.length > 1);
      if (!hasNext) return;

      const remaining = dur - time;
      const fadeWindow = dur < 40 ? 2.5 : 4.0;
      if (remaining > 0.35 && remaining <= fadeWindow && !isMutedRef.current) {
        const factor = Math.max(0.12, remaining / fadeWindow);
        const target = volumeRef.current * factor;
        if (driver === 'html5') {
          audio.volume = target;
        } else {
          try {
            ytPlayerRef.current?.setVolume(Math.round(target * 100));
          } catch { /* noop */ }
        }
      } else if (remaining > 0 && remaining <= 0.35) {
        autoMixAdvancedRef.current = true;
        nextTrack(true, false);
      }
    };

    const syncClockTick = (t: number, d: number | null) => {
      currentTimeRef.current = t;
      if (d !== null && Number.isFinite(d) && d > 0 && Math.abs(d - durationRef.current) > 0.25) {
        durationRef.current = d;
        if (isNowPlayingOpenRef.current) setDuration(d);
      }
      // Only trigger React renders when Now Playing sheet is actually visible on screen
      if (isNowPlayingOpenRef.current) {
        setCurrentTime(t);
      }
      // Throttle iOS Lock Screen / MediaSession position sync to once per ~1.5s
      const now = performance.now();
      const cur = currentTrackRef.current;
      const effectiveDur = durationRef.current || cur?.duration || 0;
      if (
        cur &&
        !cur.isLive &&
        effectiveDur > 0 &&
        now - lastMediaPosSyncRef.current >= 1500 &&
        'mediaSession' in navigator &&
        typeof navigator.mediaSession.setPositionState === 'function'
      ) {
        lastMediaPosSyncRef.current = now;
        try {
          navigator.mediaSession.setPositionState({
            duration: effectiveDur,
            playbackRate: 1,
            position: Math.max(0, Math.min(effectiveDur, t)),
          });
        } catch { /* noop */ }
      }
    };

    const onTimeUpdate = () => {
      if (activeDriverRef.current !== 'html5') return;
      const t = audio.currentTime || 0;
      const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null;
      syncClockTick(t, d);
      if (d !== null) {
        maybeApplyAutoMix('html5', t, d);
      }
    };
    const onEnded = () => {
      if (activeDriverRef.current !== 'html5') return;
      handleTrackEndedRef.current();
    };
    const onError = () => {
      if (activeDriverRef.current !== 'html5' || !audio.currentSrc) return;
      if (activeSourceRef.current === 'direct-full') {
        directFallbackRef.current();
        return;
      }
      setIsBuffering(false);
      setIsPlaying(false);
      setPlaybackNotice('Could not connect to audio stream.');
    };

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    const pollId = window.setInterval(() => {
      if (activeDriverRef.current === 'youtube' && ytPlayerRef.current) {
        try {
          const state = ytPlayerRef.current.getPlayerState();
          if (state === 1) {
            const t = ytPlayerRef.current.getCurrentTime();
            const d = ytPlayerRef.current.getDuration();
            if (Number.isFinite(t)) {
              syncClockTick(t, Number.isFinite(d) && d > 0 ? d : null);
            }
            if (Number.isFinite(d) && d > 0) {
              maybeApplyAutoMix('youtube', t, d);
            }
          }
        } catch { /* noop */ }
      }
    }, 250);

    return () => {
      window.clearInterval(pollId);
      clearYtFallbackTimer();
      clearFadeInTimer();
      revokeActiveBlobUrl();
      audio.pause();
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [clearYtFallbackTimer, clearFadeInTimer, revokeActiveBlobUrl, nextTrack]);

  const resumePlayback = useCallback(() => {
    if (!currentTrackRef.current) return;
    if (activeDriverRef.current === 'youtube' && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.playVideo();
        setIsPlaying(true);
      } catch { /* noop */ }
    } else if (activeDriverRef.current === 'html5' && audioRef.current) {
      audioRef.current.play().catch(() => {});
    } else {
      startTrackPlayback(currentTrackRef.current);
    }
  }, [startTrackPlayback]);

  const pausePlayback = useCallback(() => {
    if (activeDriverRef.current === 'youtube' && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch { /* noop */ }
      setIsPlaying(false);
    } else if (activeDriverRef.current === 'html5' && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      setIsPlaying(false);
    }
  }, []);

  // Full iOS MediaSession integration for Siri, AirPods, CarPlay & Lock Screen
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (!currentTrack) {
      try {
        ms.metadata = null;
        ms.playbackState = 'none';
      } catch { /* noop */ }
      return;
    }

    const baseArt = currentTrack.artworkLarge || currentTrack.artwork || '';
    const makeMzSize = (url: string, size: number) =>
      /mzstatic\.com/i.test(url) ? url.replace(/\/\d+x\d+(bb)?\./i, `/${size}x${size}bb.`) : url;

    const artwork: MediaImage[] = baseArt
      ? [
          { src: makeMzSize(baseArt, 96), sizes: '96x96', type: 'image/jpeg' },
          { src: makeMzSize(baseArt, 192), sizes: '192x192', type: 'image/jpeg' },
          { src: makeMzSize(baseArt, 256), sizes: '256x256', type: 'image/jpeg' },
          { src: makeMzSize(baseArt, 512), sizes: '512x512', type: 'image/jpeg' },
        ]
      : [];

    try {
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'Sonora Music',
        artwork,
      });
    } catch { /* noop */ }

    const safeSet = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch { /* unsupported action on this browser */ }
    };

    safeSet('play', () => resumePlayback());
    safeSet('pause', () => pausePlayback());
    safeSet('stop', () => {
      pausePlayback();
      seekTo(0);
    });
    safeSet('nexttrack', () => nextTrack(false, true));
    safeSet('previoustrack', () => prevTrack());
    safeSet('seekbackward', (details) => {
      const offset = details.seekOffset || 15;
      seekTo(Math.max(0, currentTimeRef.current - offset));
    });
    safeSet('seekforward', (details) => {
      const offset = details.seekOffset || 15;
      const limit = currentTrack.duration || Infinity;
      seekTo(Math.min(limit, currentTimeRef.current + offset));
    });
    safeSet('seekto', (details) => {
      if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
        seekTo(details.seekTime);
      }
    });
  }, [currentTrack, nextTrack, prevTrack, pausePlayback, resumePlayback, seekTo]);

  // Keep iOS Lock Screen & Dynamic Island playbackState accurate
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = !currentTrack
        ? 'none'
        : isPlaying
          ? 'playing'
          : 'paused';
    } catch { /* noop */ }
  }, [currentTrack, isPlaying]);

  // Sync positionState on track change or play/pause transition (live ticks are throttled inside syncClockTick)
  useEffect(() => {
    if (!currentTrack || currentTrack.isLive || !('mediaSession' in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== 'function') return;
    const effectiveDur = durationRef.current > 0 ? durationRef.current : currentTrack.duration || 0;
    if (effectiveDur <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: effectiveDur,
        playbackRate: isPlaying ? 1 : 0,
        position: Math.max(0, Math.min(effectiveDur, currentTimeRef.current)),
      });
      lastMediaPosSyncRef.current = performance.now();
    } catch { /* noop */ }
  }, [currentTrack, isPlaying]);

  const playTrack = useCallback(
    (track: Track, newQueue?: Track[], startIndex?: number) => {
      if (newQueue && newQueue.length > 0) {
        const idx =
          typeof startIndex === 'number' && startIndex >= 0 && startIndex < newQueue.length
            ? startIndex
            : Math.max(
                0,
                newQueue.findIndex((t) => t.id === track.id)
              );
        setQueue(newQueue);
        setQueueIndex(idx);
        startTrackPlayback(newQueue[idx]);
      } else {
        setQueue([track]);
        setQueueIndex(0);
        startTrackPlayback(track);
      }
    },
    [startTrackPlayback]
  );

  const playAlbumNow = useCallback(
    async (album: AlbumSummary): Promise<boolean> => {
      try {
        const detail = await fetchAlbumDetail(album.id);
        if (detail.tracks.length > 0) {
          playTrack(detail.tracks[0], detail.tracks, 0);
          return true;
        }
      } catch {
        // fall through to search fallback
      }
      try {
        const found = await searchCatalog(`${album.title} ${album.artist}`);
        const tracks = [...found.songs, ...found.audiusTracks];
        if (tracks.length > 0) {
          playTrack(tracks[0], tracks, 0);
          return true;
        }
      } catch {
        // ignore
      }
      return false;
    },
    [playTrack]
  );

  const playQueryNow = useCallback(
    async (query: string): Promise<boolean> => {
      try {
        const found = await searchCatalog(query);
        const tracks = [...found.songs, ...found.audiusTracks];
        if (tracks.length > 0) {
          playTrack(tracks[0], tracks, 0);
          return true;
        }
      } catch {
        // ignore
      }
      return false;
    },
    [playTrack]
  );

  const playRadioStation = useCallback(
    (station: RadioStation) => {
      const radioTrack: Track = {
        id: `radio-${station.id}`,
        title: station.name,
        artist: station.country || 'Live Broadcast',
        album: station.subtitle || 'Live Radio',
        artwork: station.artwork || '/src/assets/images/radio_live_studio_1797607343229.jpg',
        artworkLarge: station.artwork || '/src/assets/images/radio_live_studio_1797607343229.jpg',
        duration: 0,
        genre: station.genre,
        source: 'radio',
        directStreamUrl: station.streamUrl,
        isLive: true,
        bitrate: station.bitrate,
        country: station.country,
        qualityLabel: `${station.bitrate || 128} kbps Live`,
      };
      playTrack(radioTrack, [radioTrack], 0);
    },
    [playTrack]
  );

  const togglePlayPause = useCallback(() => {
    if (!currentTrackRef.current) return;
    if (activeDriverRef.current === 'youtube' && ytPlayerRef.current) {
      const state = ytPlayerRef.current.getPlayerState();
      if (state === 1) {
        pausePlayback();
      } else {
        resumePlayback();
      }
    } else if (activeDriverRef.current === 'html5' && audioRef.current) {
      if (audioRef.current.paused) {
        resumePlayback();
      } else {
        pausePlayback();
      }
    } else {
      startTrackPlayback(currentTrackRef.current);
    }
  }, [pausePlayback, resumePlayback, startTrackPlayback]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (clamped > 0 && isMutedRef.current) {
      setIsMuted(false);
    }
    if (audioRef.current) audioRef.current.volume = clamped;
    try {
      ytPlayerRef.current?.setVolume(Math.round(clamped * 100));
    } catch { /* noop */ }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      const effectiveVol = next ? 0 : volumeRef.current;
      if (audioRef.current) audioRef.current.volume = effectiveVol;
      try {
        ytPlayerRef.current?.setVolume(Math.round(effectiveVol * 100));
      } catch { /* noop */ }
      return next;
    });
  }, []);

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }, []);

  // Queue mutations
  const addToQueueNext = useCallback((track: Track) => {
    setQueue((prev) => {
      if (prev.length === 0) return [track];
      const idx = Math.max(0, queueIndexRef.current);
      const copy = [...prev];
      copy.splice(idx + 1, 0, track);
      return copy;
    });
  }, []);

  const addToQueueLast = useCallback((track: Track) => {
    setQueue((prev) => [...prev, track]);
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      if (index < 0 || index >= prev.length || index === queueIndexRef.current) return prev;
      const next = prev.filter((_, i) => i !== index);
      if (index < queueIndexRef.current) {
        setQueueIndex((qi) => Math.max(0, qi - 1));
      }
      return next;
    });
  }, []);

  const jumpToQueueIndex = useCallback(
    (index: number) => {
      const q = queueRef.current;
      if (index < 0 || index >= q.length) return;
      setQueueIndex(index);
      startTrackPlayback(q[index]);
    },
    [startTrackPlayback]
  );

  const clearUpcomingQueue = useCallback(() => {
    setQueue((prev) => {
      const idx = queueIndexRef.current;
      if (idx < 0 || idx >= prev.length) return [];
      return prev.slice(0, idx + 1);
    });
  }, []);

  // Library mutations (O(1) Set lookups)
  const isTrackLiked = useCallback(
    (trackId: string) => likedTrackIdSet.has(trackId),
    [likedTrackIdSet]
  );

  const toggleLikeTrack = useCallback((track: Track) => {
    setLikedTracks((prev) => {
      const removing = prev.some((t) => t.id === track.id);
      setTasteProfile((tp) => recordTrackSignal(tp, track, removing ? 'unlike' : 'like'));
      if (removing) {
        return prev.filter((t) => t.id !== track.id);
      }
      return [track, ...prev];
    });
  }, []);

  const isAlbumSaved = useCallback(
    (albumId: string) => savedAlbumIdSet.has(albumId),
    [savedAlbumIdSet]
  );

  const toggleSaveAlbum = useCallback((album: AlbumSummary) => {
    setSavedAlbums((prev) => {
      if (prev.some((a) => a.id === album.id)) {
        return prev.filter((a) => a.id !== album.id);
      }
      setTasteProfile((tp) => recordAlbumSignal(tp, album));
      return [album, ...prev];
    });
  }, []);

  const createPlaylist = useCallback(
    (name: string, description = '', initialTrack?: Track): UserPlaylist => {
      const playlist: UserPlaylist = {
        id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim() || 'Untitled Playlist',
        description: description.trim(),
        createdAt: Date.now(),
        tracks: initialTrack ? [initialTrack] : [],
      };
      if (initialTrack) {
        setTasteProfile((tp) => recordTrackSignal(tp, initialTrack, 'playlist-add'));
      }
      setPlaylists((prev) => [playlist, ...prev]);
      return playlist;
    },
    []
  );

  const deletePlaylist = useCallback((playlistId: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    setPinnedItems((prev) => prev.filter((item) => !(item.kind === 'playlist' && item.id === playlistId)));
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    setTasteProfile((tp) => recordTrackSignal(tp, track, 'playlist-add'));
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.tracks.some((t) => t.id === track.id)) return pl;
        return { ...pl, tracks: [...pl.tracks, track] };
      })
    );
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== trackId) }
          : pl
      )
    );
  }, []);

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setTasteProfile((tp) => recordSearchSignal(tp, clean));
    setRecentSearches((prev) => [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 8));
  }, []);

  const clearRecentSearches = useCallback(() => setRecentSearches([]), []);

  // Offline Download actions
  const totalDownloadBytes = useMemo(
    () => downloadedTracks.reduce((sum, item) => sum + item.sizeBytes, 0),
    [downloadedTracks]
  );

  const isTrackDownloaded = useCallback(
    (trackId: string) => downloadedIdSet.has(trackId),
    [downloadedIdSet]
  );

  const downloadTrack = useCallback(async (track: Track) => {
    setDownloadProgress((prev) => (track.id in prev ? prev : { ...prev, [track.id]: 4 }));
    try {
      const meta = await downloadTrackWithProgress(track, (pct) => {
        setDownloadProgress((prev) => ({ ...prev, [track.id]: pct }));
      });
      setDownloadedTracks((prev) => [meta, ...prev.filter((d) => d.track.id !== track.id)]);
      setTasteProfile((tp) => recordTrackSignal(tp, track, 'download'));
    } catch (err) {
      setPlaybackNotice(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      window.setTimeout(() => {
        setDownloadProgress((prev) => {
          if (!(track.id in prev)) return prev;
          const next = { ...prev };
          delete next[track.id];
          return next;
        });
      }, 350);
    }
  }, []);

  const downloadMany = useCallback(
    async (tracks: Track[]) => {
      const pending = tracks.filter(
        (t) => !downloadedTracks.some((d) => d.track.id === t.id)
      );
      if (pending.length === 0) return;
      // Run 2 concurrent downloads at a time for crisp progress without saturating the network
      for (let i = 0; i < pending.length; i += 2) {
        await Promise.allSettled(pending.slice(i, i + 2).map((t) => downloadTrack(t)));
      }
    },
    [downloadedTracks, downloadTrack]
  );

  const removeDownload = useCallback(async (trackId: string) => {
    try {
      await deleteDownloadedTrack(trackId);
      setDownloadedTracks((prev) => prev.filter((item) => item.track.id !== trackId));
    } catch {
      setPlaybackNotice('Could not remove offline file.');
    }
  }, []);

  const clearDownloads = useCallback(async () => {
    try {
      await clearAllDownloads();
      setDownloadedTracks([]);
    } catch {
      setPlaybackNotice('Could not clear offline downloads.');
    }
  }, []);

  // Music Pins actions (iOS 26/27)
  const isPinned = useCallback(
    (kind: PinnedItem['kind'], id: string) => pinnedKeySet.has(`${kind}:${id}`),
    [pinnedKeySet]
  );

  const togglePinTrack = useCallback((track: Track) => {
    setPinnedItems((prev) => {
      if (prev.some((item) => item.kind === 'track' && item.id === track.id)) {
        return prev.filter((item) => !(item.kind === 'track' && item.id === track.id));
      }
      setTasteProfile((tp) => recordTrackSignal(tp, track, 'pin'));
      return [{ kind: 'track' as const, id: track.id, track, pinnedAt: Date.now() }, ...prev].slice(0, 12);
    });
  }, []);

  const togglePinAlbum = useCallback((album: AlbumSummary) => {
    setPinnedItems((prev) => {
      if (prev.some((item) => item.kind === 'album' && item.id === album.id)) {
        return prev.filter((item) => !(item.kind === 'album' && item.id === album.id));
      }
      return [{ kind: 'album' as const, id: album.id, album, pinnedAt: Date.now() }, ...prev].slice(0, 12);
    });
  }, []);

  const togglePinPlaylist = useCallback((playlistId: string) => {
    setPinnedItems((prev) => {
      if (prev.some((item) => item.kind === 'playlist' && item.id === playlistId)) {
        return prev.filter((item) => !(item.kind === 'playlist' && item.id === playlistId));
      }
      return [{ kind: 'playlist' as const, id: playlistId, playlistId, pinnedAt: Date.now() }, ...prev].slice(0, 12);
    });
  }, []);

  const toggleAutoMix = useCallback(() => {
    setAutoMix((prev) => !prev);
  }, []);

  const toggleAutoPlay = useCallback(() => {
    setAutoPlay((prev) => !prev);
  }, []);

  // Persist Taste Profile & AutoPlay
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.taste, JSON.stringify(tasteProfile));
    } catch { /* noop */ }
  }, [tasteProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.autoPlay, JSON.stringify(autoPlay));
    } catch { /* noop */ }
  }, [autoPlay]);

  const refreshRecommendations = useCallback(async (force = false) => {
    const summary = tasteSummaryRef.current;
    const profile = tasteProfileRef.current;
    if (!summary.hasProfile) {
      setRecommendations(null);
      return;
    }
    setRecommendationsLoading(true);
    try {
      const excludeIds = [
        ...likedTracks.map((t) => t.id),
        ...profile.heardTrackIds,
      ].slice(0, 160);
      const data = await fetchRecommendations({
        topArtists: summary.topArtists.map((a) => a.name),
        topGenres: summary.topGenres.map((g) => g.name),
        excludeIds: [...new Set(excludeIds)],
        excludeArtists: summary.skippedArtists,
        force,
      });
      setRecommendations(data);
    } catch {
      // Keep previous recommendations visible if offline/transient error
    } finally {
      setRecommendationsLoading(false);
    }
  }, [likedTracks]);

  // Auto-refresh personalized recommendations when top taste shifts (debounced)
  useEffect(() => {
    if (!tasteSummary.hasProfile) {
      lastRecSignatureRef.current = '';
      return;
    }
    const sig = `${tasteSummary.topArtists.slice(0, 3).map((a) => a.name).join('|')}::${tasteSummary.topGenres.slice(0, 3).map((g) => g.name).join('|')}::${tasteSummary.skippedArtists.length}`;
    if (sig === lastRecSignatureRef.current) return;
    lastRecSignatureRef.current = sig;

    const timer = window.setTimeout(() => {
      void refreshRecommendations(false);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [tasteSummary, refreshRecommendations]);

  const seedTasteGenres = useCallback((genres: string[]) => {
    lastRecSignatureRef.current = '';
    setTasteProfile((prev) => seedGenresInProfile(prev, genres));
  }, []);

  const resetTasteProfile = useCallback(() => {
    lastRecSignatureRef.current = '';
    setTasteProfile(emptyTasteProfile());
    setRecommendations(null);
  }, []);

  const startDiscoveryStation = useCallback(async () => {
    if (recommendations?.madeForYou?.length) {
      playTrack(recommendations.madeForYou[0], recommendations.madeForYou, 0);
      return;
    }
    const summary = tasteSummaryRef.current;
    if (!summary.hasProfile) return;
    setRecommendationsLoading(true);
    try {
      const data = await fetchRecommendations({
        topArtists: summary.topArtists.map((a) => a.name),
        topGenres: summary.topGenres.map((g) => g.name),
        excludeIds: tasteProfileRef.current.heardTrackIds,
        excludeArtists: summary.skippedArtists,
        force: true,
      });
      setRecommendations(data);
      if (data.madeForYou.length > 0) {
        playTrack(data.madeForYou[0], data.madeForYou, 0);
      }
    } finally {
      setRecommendationsLoading(false);
    }
  }, [recommendations, playTrack]);

  // Spacebar shortcut for play/pause when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' && currentTrackRef.current) {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'Escape' && isNowPlayingOpen) {
        setIsNowPlayingOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isNowPlayingOpen, togglePlayPause]);

  const handleManualNextTrack = useCallback(() => nextTrack(false, true), [nextTrack]);

  const timeContextValue = useMemo<PlayerTimeContextValue>(
    () => ({ currentTime, duration }),
    [currentTime, duration]
  );

  const contextValue = useMemo<PlayerContextValue>(
    () => ({
      currentTrack,
      queue,
      queueIndex,
      isPlaying,
      isBuffering,
      activeSource,
      playbackNotice,
      volume,
      isMuted,
      shuffle,
      repeat,
      isNowPlayingOpen,
      setIsNowPlayingOpen,
      palette,
      lyrics,
      lyricsLoading,
      theme,
      toggleTheme,
      enginePreference,
      setEnginePreference,
      likedTracks,
      isTrackLiked,
      toggleLikeTrack,
      savedAlbums,
      isAlbumSaved,
      toggleSaveAlbum,
      playlists,
      createPlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      recentlyPlayed,
      recentSearches,
      addRecentSearch,
      clearRecentSearches,
      downloadedTracks,
      downloadProgress,
      totalDownloadBytes,
      isTrackDownloaded,
      downloadTrack,
      downloadMany,
      removeDownload,
      clearDownloads,
      pinnedItems,
      isPinned,
      togglePinTrack,
      togglePinAlbum,
      togglePinPlaylist,
      autoMix,
      toggleAutoMix,
      tasteSummary,
      recommendations,
      recommendationsLoading,
      refreshRecommendations,
      seedTasteGenres,
      resetTasteProfile,
      autoPlay,
      toggleAutoPlay,
      startDiscoveryStation,
      playTrack,
      playAlbumNow,
      playQueryNow,
      playRadioStation,
      togglePlayPause,
      pausePlayback,
      resumePlayback,
      nextTrack: handleManualNextTrack,
      prevTrack,
      seekTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addToQueueNext,
      addToQueueLast,
      removeFromQueue,
      jumpToQueueIndex,
      clearUpcomingQueue,
    }),
    [
      currentTrack,
      queue,
      queueIndex,
      isPlaying,
      isBuffering,
      activeSource,
      playbackNotice,
      volume,
      isMuted,
      shuffle,
      repeat,
      isNowPlayingOpen,
      palette,
      lyrics,
      lyricsLoading,
      theme,
      toggleTheme,
      enginePreference,
      setEnginePreference,
      likedTracks,
      isTrackLiked,
      toggleLikeTrack,
      savedAlbums,
      isAlbumSaved,
      toggleSaveAlbum,
      playlists,
      createPlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      recentlyPlayed,
      recentSearches,
      addRecentSearch,
      clearRecentSearches,
      downloadedTracks,
      downloadProgress,
      totalDownloadBytes,
      isTrackDownloaded,
      downloadTrack,
      downloadMany,
      removeDownload,
      clearDownloads,
      pinnedItems,
      isPinned,
      togglePinTrack,
      togglePinAlbum,
      togglePinPlaylist,
      autoMix,
      toggleAutoMix,
      tasteSummary,
      recommendations,
      recommendationsLoading,
      refreshRecommendations,
      seedTasteGenres,
      resetTasteProfile,
      autoPlay,
      toggleAutoPlay,
      startDiscoveryStation,
      playTrack,
      playAlbumNow,
      playQueryNow,
      playRadioStation,
      togglePlayPause,
      pausePlayback,
      resumePlayback,
      handleManualNextTrack,
      prevTrack,
      seekTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addToQueueNext,
      addToQueueLast,
      removeFromQueue,
      jumpToQueueIndex,
      clearUpcomingQueue,
    ]
  );

  return (
    <PlayerContext.Provider value={contextValue}>
      <PlayerTimeContext.Provider value={timeContextValue}>
        {children}
        {/* Invisible viewport-anchored 200x200 YouTube fallback bridge (avoids browser 1x1 offscreen throttling) */}
        <div
          aria-hidden="true"
          className="fixed bottom-0 right-0 w-[200px] h-[200px] overflow-hidden opacity-[0.001] pointer-events-none -z-10"
        >
          <div ref={ytContainerRef} />
        </div>
      </PlayerTimeContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}

export function usePlayerTime(): PlayerTimeContextValue {
  return useContext(PlayerTimeContext);
}
