import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  AudioLines,
  AudioWaveform,
  Check,
  ChevronDown,
  Disc3,
  Infinity as InfinityIcon,
  ListPlus,
  Loader2,
  MoreHorizontal,
  Pin,
  PinOff,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SlidersHorizontal,
  Smartphone,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { usePlayer, usePlayerTime } from '../context/PlayerContext';
import { formatTime } from '../lib/api';
import { canDownloadTrack } from '../lib/downloads';
import type { DetailView, Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface NowPlayingSheetProps {
  initialPanel?: 'artwork' | 'lyrics' | 'queue';
  onNavigate: (view: DetailView) => void;
  onAddToPlaylist: (track: Track) => void;
  onOpenSettings: () => void;
}

/* Custom Apple Music SF-Symbol-accurate transport & bottom bar glyphs */
function AppleRewindIcon({ size = 'lg' }: { size?: 'sm' | 'lg' }) {
  const w = size === 'sm' ? 28 : 36;
  const h = size === 'sm' ? 19 : 24;
  return (
    <svg width={w} height={h} viewBox="0 0 36 24" fill="currentColor" aria-hidden="true">
      <path d="M17.4 4.2c1.1-.65 2.45.14 2.45 1.42v12.76c0 1.28-1.35 2.07-2.45 1.42L6.6 13.42a1.64 1.64 0 0 1 0-2.84L17.4 4.2Z" />
      <path d="M32.4 4.2c1.1-.65 2.45.14 2.45 1.42v12.76c0 1.28-1.35 2.07-2.45 1.42L21.6 13.42a1.64 1.64 0 0 1 0-2.84L32.4 4.2Z" />
    </svg>
  );
}

function AppleFastForwardIcon({ size = 'lg' }: { size?: 'sm' | 'lg' }) {
  const w = size === 'sm' ? 28 : 36;
  const h = size === 'sm' ? 19 : 24;
  return (
    <svg width={w} height={h} viewBox="0 0 36 24" fill="currentColor" aria-hidden="true">
      <path d="M3.6 4.2C2.5 3.55 1.15 4.34 1.15 5.62v12.76c0 1.28 1.35 2.07 2.45 1.42l10.8-6.38a1.64 1.64 0 0 0 0-2.84L3.6 4.2Z" />
      <path d="M18.6 4.2c-1.1-.65-2.45.14-2.45 1.42v12.76c0 1.28 1.35 2.07 2.45 1.42l10.8-6.38a1.64 1.64 0 0 0 0-2.84L18.6 4.2Z" />
    </svg>
  );
}

function ApplePauseIcon({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
      <rect x="7.5" y="4.5" width="7.8" height="27" rx="2.6" />
      <rect x="20.7" y="4.5" width="7.8" height="27" rx="2.6" />
    </svg>
  );
}

function ApplePlayIcon({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
      <path d="M10.2 5.4c-1.7-1-3.8.23-3.8 2.2v20.8c0 1.97 2.1 3.2 3.8 2.2l18.2-10.4c1.7-.97 1.7-3.43 0-4.4L10.2 5.4Z" />
    </svg>
  );
}

function AppleLyricsIcon({ filled = false }: { filled?: boolean }) {
  if (filled) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M5 3.5h14A2.5 2.5 0 0 1 21.5 6v9a2.5 2.5 0 0 1-2.5 2.5h-6.1L8.9 20.8a.4.4 0 0 1-.65-.31V17.5H5A2.5 2.5 0 0 1 2.5 15V6A2.5 2.5 0 0 1 5 3.5Z" />
        <circle cx="9.2" cy="10.2" r="1.15" fill="rgba(20,20,26,0.9)" />
        <circle cx="14.2" cy="10.2" r="1.15" fill="rgba(20,20,26,0.9)" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 4h14a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 19 18h-6.2l-3.8 3.2V18H5a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 5 4Z" />
      <path d="M9.6 9.5a1 1 0 1 1-1 1v-.5c0-1 .5-1.6 1.3-2" fill="currentColor" />
      <path d="M14.6 9.5a1 1 0 1 1-1 1v-.5c0-1 .5-1.6 1.3-2" fill="currentColor" />
    </svg>
  );
}

function AppleAirPlayIcon() {
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15.8 7.8 20.5h8.4L12 15.8Z" fill="currentColor" stroke="none" />
      <path d="M8.8 14.5a4.6 4.6 0 1 1 6.4 0" />
      <path d="M6.1 17.1a8.2 8.2 0 1 1 11.8 0" />
      <circle cx="12" cy="11.2" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

function AppleQueueIcon({
  repeat,
  shuffle,
  autoPlay,
}: {
  repeat: 'off' | 'all' | 'one';
  shuffle: boolean;
  autoPlay: boolean;
}) {
  const badgeActive = repeat !== 'off' || shuffle || autoPlay;
  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="4.5" cy="7.5" r="1.15" fill="currentColor" stroke="none" />
        <line x1="8.5" y1="7.5" x2="18.5" y2="7.5" />
        <circle cx="4.5" cy="12.5" r="1.15" fill="currentColor" stroke="none" />
        <line x1="8.5" y1="12.5" x2="18.5" y2="12.5" />
        <circle cx="4.5" cy="17.5" r="1.15" fill="currentColor" stroke="none" />
        <line x1="8.5" y1="17.5" x2="18.5" y2="17.5" />
      </svg>
      <span
        className={`absolute -top-2 -right-2.5 w-[17px] h-[17px] rounded-full flex items-center justify-center transition-colors ${
          badgeActive ? 'bg-white/92 text-zinc-900 shadow-sm' : 'bg-white/22 text-white/90'
        }`}
      >
        {repeat === 'one' ? (
          <Repeat1 size={10} strokeWidth={2.5} />
        ) : repeat === 'all' ? (
          <Repeat size={10} strokeWidth={2.5} />
        ) : shuffle ? (
          <Shuffle size={9.5} strokeWidth={2.5} />
        ) : autoPlay ? (
          <InfinityIcon size={10.5} strokeWidth={2.5} />
        ) : (
          <Repeat size={10} strokeWidth={2.5} />
        )}
      </span>
    </div>
  );
}

function AppleSpeakerLow() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8.8 2.6a.75.75 0 0 1 1.2.6v9.6a.75.75 0 0 1-1.2.6L5.3 10.6H3a1.4 1.4 0 0 1-1.4-1.4V6.8A1.4 1.4 0 0 1 3 5.4h2.3l3.5-2.8Z" />
    </svg>
  );
}

function AppleSpeakerHigh() {
  return (
    <svg width="17" height="15" viewBox="0 0 22 18" fill="currentColor" aria-hidden="true">
      <path d="M8.6 3.1a.75.75 0 0 1 1.2.6v10.6a.75.75 0 0 1-1.2.6L5 12H2.7a1.4 1.4 0 0 1-1.4-1.4V7.4A1.4 1.4 0 0 1 2.7 6H5l3.6-2.9Z" />
      <path d="M13 6.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15.8 3.9a7.2 7.2 0 0 1 0 10.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/* Pulsing 3-dot Apple Music Sing instrumental interlude */
function InstrumentalDots() {
  return (
    <div className="flex items-center gap-2.5 py-2 px-0.5" aria-label="Instrumental break">
      <span className="w-3 h-3 rounded-full bg-white/90 sing-dot-1" />
      <span className="w-3 h-3 rounded-full bg-white/90 sing-dot-2" />
      <span className="w-3 h-3 rounded-full bg-white/90 sing-dot-3" />
    </div>
  );
}

interface WordSlice {
  word: string;
  start: number;
  end: number;
}

/**
 * Estimates smooth syllable-weighted word timestamps inside a synced lyric line
 * so active lyrics sweep word-by-word just like Apple Music Sing.
 */
function buildWordSlices(text: string, lineStart: number, lineEnd: number): WordSlice[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const totalDur = Math.max(0.9, Math.min(8.5, lineEnd - lineStart));
  // Slight vocal lead-in & breathing tail inside the window
  const usable = totalDur * 0.88;
  const weights = words.map((w) => {
    const clean = w.replace(/[^a-zA-Z0-9]/g, '');
    return Math.max(2, clean.length + (/[,.!?]$/.test(w) ? 1.8 : 0));
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  let cursor = lineStart;
  return words.map((word, i) => {
    const dur = (weights[i] / sum) * usable;
    const slice = { word, start: cursor, end: cursor + dur };
    cursor += dur;
    return slice;
  });
}

const SingLyricLine = memo(function SingLyricLine({
  text,
  lineStart,
  lineEnd,
  currentTime,
  isCurrent,
  isPast,
  distance,
  unblurAll,
  onSelectLine,
  buttonRef,
}: {
  text: string;
  lineStart: number;
  lineEnd: number;
  currentTime: number;
  isCurrent: boolean;
  isPast: boolean;
  distance: number;
  unblurAll: boolean;
  onSelectLine: (time: number) => void;
  buttonRef: React.RefObject<HTMLButtonElement | null> | null;
}) {
  const slices = useMemo(
    () => (isCurrent ? buildWordSlices(text, lineStart, lineEnd) : []),
    [isCurrent, text, lineStart, lineEnd]
  );

  // Depth-of-field progressive blur matching Apple Music iOS lyrics
  const blurPx = unblurAll || isCurrent ? 0 : distance === 1 ? 0.75 : distance === 2 ? 1.8 : 3.0;
  const targetOpacity = unblurAll
    ? isCurrent
      ? 1
      : 0.65
    : isCurrent
      ? 1
      : distance === 1
        ? isPast
          ? 0.42
          : 0.52
        : distance === 2
          ? isPast
            ? 0.28
            : 0.34
          : 0.20;

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={() => onSelectLine(lineStart)}
      className="block w-full text-left font-display text-[26px] font-bold leading-[1.24] tracking-[-0.024em] origin-left transition-[opacity,filter,transform] duration-500 apple-spring hover:opacity-90"
      style={{
        opacity: targetOpacity,
        filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
        transform: isCurrent ? 'scale(1.015)' : 'scale(0.985)',
      }}
    >
      {isCurrent ? (
        <span className="inline-flex flex-wrap gap-x-[0.26em] gap-y-0.5">
          {slices.map((s, idx) => {
            const rawPct = ((currentTime - s.start) / Math.max(0.12, s.end - s.start)) * 100;
            const pct = Math.max(0, Math.min(100, rawPct));
            const isSung = pct > 8;
            const isActiveWord = pct > 0 && pct < 100;
            return (
              <span
                key={`${idx}-${s.word}`}
                className={`inline-block transition-transform duration-200 ${
                  isSung ? 'sing-word-glow' : ''
                }`}
                style={{
                  transform: isActiveWord ? 'translateY(-1.5px)' : 'translateY(0px)',
                  backgroundImage: `linear-gradient(90deg, rgba(255,255,255,1) 0%, rgba(255,255,255,1) ${Math.max(
                    0,
                    pct - 8
                  )}%, rgba(255,255,255,0.40) ${Math.min(100, pct + 10)}%, rgba(255,255,255,0.40) 100%)`,
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                {s.word}
              </span>
            );
          })}
        </span>
      ) : (
        <span className="text-white">{text}</span>
      )}
    </button>
  );
});

export function NowPlayingSheet({
  initialPanel = 'artwork',
  onNavigate,
  onAddToPlaylist,
  onOpenSettings,
}: NowPlayingSheetProps) {
  const {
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
    isTrackLiked,
    toggleLikeTrack,
    isTrackDownloaded,
    downloadProgress,
    downloadTrack,
    removeDownload,
    isPinned,
    togglePinTrack,
    autoMix,
    toggleAutoMix,
    autoPlay,
    toggleAutoPlay,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    jumpToQueueIndex,
    removeFromQueue,
    clearUpcomingQueue,
  } = usePlayer();
  const { currentTime, duration } = usePlayerTime();

  const [panel, setPanel] = useState<'artwork' | 'lyrics' | 'queue'>(initialPanel);
  const [draggingSeek, setDraggingSeek] = useState<number | null>(null);
  const [scrubFocused, setScrubFocused] = useState(false);
  const [volFocused, setVolFocused] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [airplayOpen, setAirplayOpen] = useState(false);

  // Lyrics scroll interaction state (auto-pause + unblur while user browses)
  const [userScrollingLyrics, setUserScrollingLyrics] = useState(false);
  const [hoveringLyrics, setHoveringLyrics] = useState(false);
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const userScrollTimerRef = useRef<number | null>(null);
  const programScrollRef = useRef(false);
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Swipe-down to dismiss sheet state
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragOffsetYRef = useRef(0);
  const [isSheetDragging, setIsSheetDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);

  const handleSelectLyricLine = useCallback(
    (time: number) => {
      setUserScrollingLyrics(false);
      seekTo(time);
    },
    [seekTo]
  );

  useEffect(() => {
    if (isNowPlayingOpen) {
      setPanel(initialPanel);
      setMoreMenuOpen(false);
      setAirplayOpen(false);
      setDragOffsetY(0);
      setIsSheetDragging(false);
      setUserScrollingLyrics(false);
    }
  }, [isNowPlayingOpen, initialPanel]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [moreMenuOpen]);

  useEffect(() => {
    return () => {
      if (userScrollTimerRef.current) window.clearTimeout(userScrollTimerRef.current);
    };
  }, []);

  const effectiveTime = draggingSeek !== null ? draggingSeek : currentTime;
  const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (effectiveTime / effectiveDuration) * 100) : 0;

  const activeLyricIndex = useMemo(() => {
    if (!lyrics?.synced || lyrics.lines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lyrics.lines.length; i++) {
      if (effectiveTime + 0.18 >= lyrics.lines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyrics, effectiveTime]);

  // Show pulsing 3-dot instrumental interlude on long intros or gaps > 5.5s
  const showIntroDots = useMemo(() => {
    if (!lyrics?.synced || lyrics.lines.length === 0) return false;
    return lyrics.lines[0].time > 3.5 && effectiveTime < lyrics.lines[0].time - 0.35;
  }, [lyrics, effectiveTime]);

  const scrollToActiveLyric = useCallback(() => {
    if (!activeLyricRef.current) return;
    programScrollRef.current = true;
    activeLyricRef.current.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
    window.setTimeout(() => {
      programScrollRef.current = false;
    }, 550);
  }, []);

  useEffect(() => {
    if (panel === 'lyrics' && !userScrollingLyrics && activeLyricRef.current) {
      scrollToActiveLyric();
    }
  }, [activeLyricIndex, panel, userScrollingLyrics, scrollToActiveLyric]);

  const handleLyricsUserScroll = () => {
    if (programScrollRef.current) return;
    setUserScrollingLyrics(true);
    if (userScrollTimerRef.current) window.clearTimeout(userScrollTimerRef.current);
    userScrollTimerRef.current = window.setTimeout(() => {
      setUserScrollingLyrics(false);
    }, 4000);
  };

  // Swipe-down gesture handlers on grabber / top region
  const handleDismissPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStartYRef.current = e.clientY;
    setIsSheetDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDismissPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = Math.max(0, e.clientY - dragStartYRef.current);
    dragOffsetYRef.current = dy;
    setDragOffsetY(dy);
  };

  const handleDismissPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    if (dragStartYRef.current === null) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const shouldClose = dragOffsetYRef.current > 95;
    dragStartYRef.current = null;
    dragOffsetYRef.current = 0;
    setIsSheetDragging(false);
    setDragOffsetY(0);
    if (shouldClose) {
      setIsNowPlayingOpen(false);
    }
  };

  if (!isNowPlayingOpen || !currentTrack) return null;

  const liked = isTrackLiked(currentTrack.id);
  const downloaded = isTrackDownloaded(currentTrack.id);
  const dlProgress = downloadProgress[currentTrack.id];
  const isDownloading = typeof dlProgress === 'number';
  const downloadable = canDownloadTrack(currentTrack);
  const pinned = isPinned('track', currentTrack.id);
  const artworkUrl = currentTrack.artworkLarge || currentTrack.artwork;
  const upcomingTracks = queue.slice(queueIndex + 1);
  const effectiveVolume = isMuted ? 0 : volume;

  const sourceHint =
    activeSource === 'offline'
      ? 'Offline'
      : activeSource === 'radio'
        ? 'Live Radio'
        : activeSource === 'direct-full'
          ? '320 kbps AAC'
          : activeSource === 'audius'
            ? 'Hi-Fi Direct'
            : activeSource === 'itunes-preview'
              ? '30s Preview'
              : null;

  const renderMoreMenu = (alignTop = false) => (
    <div
      className={`absolute right-0 z-50 w-52 rounded-2xl p-1.5 liquid-glass-sheet text-sm text-zinc-950 dark:text-white ${
        alignTop ? 'top-11' : 'bottom-12'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          setMoreMenuOpen(false);
          onAddToPlaylist(currentTrack);
        }}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
      >
        <ListPlus size={15} />
        <span>Add to Playlist</span>
      </button>
      <button
        type="button"
        onClick={() => {
          setMoreMenuOpen(false);
          togglePinTrack(currentTrack);
        }}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
      >
        {pinned ? <PinOff size={15} /> : <Pin size={15} />}
        <span>{pinned ? 'Unpin from Library' : 'Pin to Library'}</span>
      </button>
      {downloadable && (
        <button
          type="button"
          onClick={() => {
            setMoreMenuOpen(false);
            if (downloaded) {
              removeDownload(currentTrack.id);
            } else if (!isDownloading) {
              downloadTrack(currentTrack);
            }
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
        >
          {downloaded ? <Trash2 size={15} /> : <ArrowDownToLine size={15} />}
          <span>
            {downloaded
              ? 'Remove Download'
              : isDownloading
                ? `Downloading ${dlProgress}%`
                : 'Download Offline'}
          </span>
        </button>
      )}
      {currentTrack.albumId && (
        <button
          type="button"
          onClick={() => {
            setMoreMenuOpen(false);
            setIsNowPlayingOpen(false);
            onNavigate({ type: 'album', albumId: currentTrack.albumId! });
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
        >
          <Disc3 size={15} />
          <span>Go to Album</span>
        </button>
      )}
      {currentTrack.artistId && (
        <button
          type="button"
          onClick={() => {
            setMoreMenuOpen(false);
            setIsNowPlayingOpen(false);
            onNavigate({
              type: 'artist',
              artistId: currentTrack.artistId!,
              name: currentTrack.artist,
              artwork: currentTrack.artwork,
            });
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
        >
          <User size={15} />
          <span>Go to Artist</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          setMoreMenuOpen(false);
          onOpenSettings();
        }}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
      >
        <SlidersHorizontal size={15} />
        <span>Audio Settings</span>
      </button>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
      className={`absolute inset-0 z-30 flex flex-col overflow-hidden text-white select-none ${
        isSheetDragging ? '' : 'animate-sheet-up transition-transform duration-300 apple-spring'
      }`}
      style={{
        backgroundColor: palette.bottomTone,
        transform: dragOffsetY > 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
        borderRadius: dragOffsetY > 4 ? '40px' : undefined,
      }}
    >
      {/* Layer 1: Luminous Artwork-Sampled Living Canvas Base (zero muddy black scrim!) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none overflow-hidden transition-colors duration-700"
        style={{
          background:
            panel === 'artwork'
              ? `linear-gradient(180deg, ${palette.primary} 0%, ${palette.bottomTone} 54%, ${palette.bottomTone} 100%)`
              : `linear-gradient(160deg, ${palette.primary} 0%, ${palette.secondary} 48%, ${palette.bottomTone} 100%)`,
        }}
      >
        {/* Soft diffused full-bleed artwork echo that breathes organically beneath */}
        {artworkUrl && (
          <img
            key={`bg-${currentTrack.id}`}
            src={artworkUrl}
            alt=""
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover scale-125 animate-np-track ${
              panel === 'artwork'
                ? 'blur-[58px] saturate-[1.35] opacity-65'
                : 'blur-[72px] saturate-[1.65] opacity-75'
            }`}
          />
        )}
        <div
          className="absolute -bottom-24 -left-16 w-80 h-80 rounded-full blur-[90px] opacity-40 ambient-orb-a"
          style={{ backgroundColor: palette.bottomTone }}
        />
        <div
          className="absolute top-16 -right-16 w-72 h-72 rounded-full blur-[95px] opacity-30 ambient-orb-b"
          style={{ backgroundColor: panel === 'artwork' ? palette.bottomTone : palette.primary }}
        />
        {/* Clean, luminous bottom tint — matches Apple Music iOS 26/27 reference brightness */}
        <div
          className="absolute inset-0"
          style={{
            background:
              panel === 'artwork'
                ? `linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 48%, ${palette.bottomTone}99 74%, ${palette.bottomTone}d9 100%)`
                : 'linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.18) 50%, rgba(0,0,0,0.34) 100%)',
          }}
        />
      </div>

      {/* Layer 2: Seamless Full-Bleed Portrait Artwork Melting Directly Behind Title */}
      {panel === 'artwork' && (
        <div
          key={`hero-${currentTrack.id}`}
          aria-hidden="true"
          className="absolute top-0 inset-x-0 h-[74%] pointer-events-none overflow-hidden animate-np-track"
        >
          <div
            className={`w-full h-full np-artwork-melt transition-transform duration-700 apple-spring ${
              isPlaying ? 'scale-[1.015]' : 'scale-100'
            }`}
          >
            <ArtworkImage
              src={artworkUrl}
              alt={currentTrack.title}
              fallbackSeed={currentTrack.title}
              className="w-full h-full object-top"
              iconSize={76}
              eager
            />
          </div>

          {/* Single-pass Progressive Optical Blur Veil — melts image pixels at locked 60fps */}
          <div
            className="absolute inset-x-0 bottom-0 h-[44%] np-blur-band-soft"
            style={{
              backdropFilter: 'blur(26px) saturate(118%)',
              WebkitBackdropFilter: 'blur(26px) saturate(118%)',
            }}
          />
        </div>
      )}

      {/* Top Grabber Handle right beneath Dynamic Island (supports swipe-down to dismiss) */}
      <div
        onPointerDown={handleDismissPointerDown}
        onPointerMove={handleDismissPointerMove}
        onPointerUp={handleDismissPointerEnd}
        onPointerCancel={handleDismissPointerEnd}
        className="relative z-20 pt-[max(10px,env(safe-area-inset-top))] sm:pt-[46px] flex items-center justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing"
      >
        <button
          type="button"
          onClick={() => setIsNowPlayingOpen(false)}
          aria-label="Minimize Now Playing"
          className="py-2 px-12 group"
        >
          <span className="block w-9 h-[4px] rounded-full bg-white/40 group-hover:bg-white/75 transition-colors" />
        </button>
      </div>

      {/* =====================================================
          MODE A: FULL-BLEED REFERENCE ARTWORK PLAYER
          ===================================================== */}
      {panel === 'artwork' && (
        <div className="relative z-10 flex-1 flex flex-col justify-end px-7 pb-[max(26px,env(safe-area-inset-bottom))]">
          {/* Upper swipe-down region over portrait (swipe down or tap top grabber to minimize, just like iOS) */}
          <div
            onPointerDown={handleDismissPointerDown}
            onPointerMove={handleDismissPointerMove}
            onPointerUp={handleDismissPointerEnd}
            onPointerCancel={handleDismissPointerEnd}
            aria-label="Drag down to minimize"
            className="flex-1 w-full touch-none cursor-grab active:cursor-grabbing"
          />

          {/* Track Title + Artist + Star + More Dots */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="font-display text-[21px] font-bold tracking-[-0.022em] text-white truncate leading-tight">
                  {currentTrack.title}
                </h2>
                {currentTrack.explicit && (
                  <span
                    title="Explicit"
                    className="shrink-0 inline-flex items-center justify-center w-[15px] h-[15px] rounded-[3.5px] bg-white/24 text-[9.5px] font-bold leading-none text-white/90"
                  >
                    E
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (currentTrack.artistId) {
                    setIsNowPlayingOpen(false);
                    onNavigate({
                      type: 'artist',
                      artistId: currentTrack.artistId,
                      name: currentTrack.artist,
                      artwork: currentTrack.artwork,
                    });
                  }
                }}
                className="text-[18px] font-normal text-white/70 hover:text-white truncate block max-w-full text-left leading-tight mt-0.5 transition-colors"
              >
                {currentTrack.artist}
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0" ref={menuRef}>
              <button
                type="button"
                onClick={() => toggleLikeTrack(currentTrack)}
                aria-label={liked ? 'Remove from Favorites' : 'Favorite Song'}
                className="w-10 h-10 rounded-full flex items-center justify-center text-white/85 hover:text-white active:scale-90 transition-transform"
              >
                <Star
                  size={21}
                  strokeWidth={1.85}
                  className={liked ? 'fill-white text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.45)]' : ''}
                />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((o) => !o)}
                  aria-label="More options"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white/85 hover:text-white active:scale-90 transition-transform"
                >
                  <MoreHorizontal size={22} strokeWidth={2.2} />
                </button>
                {moreMenuOpen && renderMoreMenu(false)}
              </div>
            </div>
          </div>

          {/* Sleek Knobless Apple Music Scrubber */}
          <div className="mt-5">
            {currentTrack.isLive ? (
              <div className="flex items-center justify-between py-2 text-xs font-medium text-white/75">
                <span className="flex items-center gap-1.5 text-white">
                  <Radio size={14} className="text-[#FA2D48]" />
                  <span>Live Broadcast</span>
                </span>
                <span className="tabular-nums">{currentTrack.bitrate || 128} kbps</span>
              </div>
            ) : (
              <>
                <div className="relative flex items-center h-6">
                  <div
                    className={`w-full rounded-full bg-white/22 overflow-hidden transition-all duration-150 ${
                      scrubFocused || draggingSeek !== null ? 'h-[10px]' : 'h-[7px]'
                    }`}
                  >
                    <div
                      className="h-full bg-white/88 rounded-full transition-[width] duration-100"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    aria-label="Seek timeline"
                    min={0}
                    max={effectiveDuration || 100}
                    step={0.5}
                    value={effectiveTime}
                    onMouseEnter={() => setScrubFocused(true)}
                    onMouseLeave={() => setScrubFocused(false)}
                    onPointerDown={() => setScrubFocused(true)}
                    onPointerUp={() => setScrubFocused(false)}
                    onTouchStart={() => setScrubFocused(true)}
                    onChange={(e) => setDraggingSeek(Number(e.target.value))}
                    onMouseUp={(e) => {
                      const v = Number((e.target as HTMLInputElement).value);
                      setDraggingSeek(null);
                      setScrubFocused(false);
                      seekTo(v);
                    }}
                    onTouchEnd={(e) => {
                      const v = Number((e.target as HTMLInputElement).value);
                      setDraggingSeek(null);
                      setScrubFocused(false);
                      seekTo(v);
                    }}
                    className="apple-scrub absolute inset-0 w-full h-full"
                  />
                </div>
                <div className="flex items-center justify-between text-[11.5px] font-medium text-white/55 tabular-nums mt-0.5">
                  <span>{formatTime(effectiveTime)}</span>
                  {sourceHint && (
                    <span className="inline-flex items-center gap-1 text-white/60 text-[10.5px] font-semibold">
                      <AudioLines size={11} strokeWidth={2.2} />
                      <span>{sourceHint}</span>
                    </span>
                  )}
                  <span>−{formatTime(Math.max(0, effectiveDuration - effectiveTime))}</span>
                </div>
              </>
            )}
            {playbackNotice && (
              <p className="text-[11px] text-center text-white/70 mt-1">{playbackNotice}</p>
            )}
          </div>

          {/* Pure Solid White Floating Transport Controls */}
          <div className="mt-7 mb-8 flex items-center justify-around px-2">
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous Track"
              className="w-14 h-14 rounded-full flex items-center justify-center text-white/95 hover:text-white active:scale-85 active:bg-white/15 transition-all apple-spring"
            >
              <AppleRewindIcon />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-16 h-16 rounded-full flex items-center justify-center text-white active:scale-85 active:bg-white/15 transition-all apple-spring"
            >
              {isBuffering ? (
                <Loader2 size={32} className="animate-spin text-white" />
              ) : isPlaying ? (
                <ApplePauseIcon />
              ) : (
                <ApplePlayIcon />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next Track"
              className="w-14 h-14 rounded-full flex items-center justify-center text-white/95 hover:text-white active:scale-85 active:bg-white/15 transition-all apple-spring"
            >
              <AppleFastForwardIcon />
            </button>
          </div>

          {/* Exact Apple Music Knobless Volume Bar */}
          <div className="flex items-center gap-3.5 px-0.5">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className={`text-white/55 hover:text-white transition-all shrink-0 ${
                volFocused ? 'scale-95 text-white/80' : ''
              }`}
            >
              <AppleSpeakerLow />
            </button>
            <div className="relative flex-1 flex items-center h-6">
              <div
                className={`w-full rounded-full bg-white/22 overflow-hidden transition-all duration-150 ${
                  volFocused ? 'h-[10px]' : 'h-[7px]'
                }`}
              >
                <div
                  className="h-full bg-white/88 rounded-full"
                  style={{ width: `${effectiveVolume * 100}%` }}
                />
              </div>
              <input
                type="range"
                aria-label="Volume"
                min={0}
                max={1}
                step={0.02}
                value={effectiveVolume}
                onMouseEnter={() => setVolFocused(true)}
                onMouseLeave={() => setVolFocused(false)}
                onPointerDown={() => setVolFocused(true)}
                onPointerUp={() => setVolFocused(false)}
                onTouchStart={() => setVolFocused(true)}
                onTouchEnd={() => setVolFocused(false)}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="apple-scrub absolute inset-0 w-full h-full"
              />
            </div>
            <button
              type="button"
              onClick={() => setVolume(1)}
              aria-label="Maximum volume"
              className={`text-white/55 hover:text-white transition-all shrink-0 ${
                volFocused ? 'scale-110 text-white/85' : ''
              }`}
            >
              <AppleSpeakerHigh />
            </button>
          </div>

          {/* Exact 3-Icon Bottom Action Row: Lyrics · AirPlay · Queue */}
          <div className="mt-7 flex items-center justify-around px-4">
            <button
              type="button"
              onClick={() => setPanel('lyrics')}
              aria-label="Show Lyrics"
              className="w-11 h-11 rounded-full flex items-center justify-center text-white/65 hover:text-white active:scale-90 transition-all"
            >
              <AppleLyricsIcon />
            </button>

            <button
              type="button"
              onClick={() => setAirplayOpen((o) => !o)}
              aria-label="AirPlay and Audio Output"
              aria-expanded={airplayOpen}
              className={`w-11 h-11 rounded-full flex items-center justify-center active:scale-90 transition-all ${
                airplayOpen
                  ? 'bg-white/92 text-zinc-950 shadow-md'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <AppleAirPlayIcon />
            </button>

            <button
              type="button"
              onClick={() => setPanel('queue')}
              aria-label="Show Up Next Queue"
              className="w-11 h-11 rounded-full flex items-center justify-center text-white/65 hover:text-white active:scale-90 transition-all"
            >
              <AppleQueueIcon repeat={repeat} shuffle={shuffle} autoPlay={autoPlay} />
            </button>
          </div>
        </div>
      )}

      {/* =====================================================
          MODE B & C: APPLE MUSIC SING LYRICS / PLAYING NEXT
          ===================================================== */}
      {panel !== 'artwork' && (
        <div className="relative z-10 flex-1 min-h-0 flex flex-col px-6 pb-6 pt-1">
          {/* Floating Top Track Strip (NO harsh border-b — authentic Apple Music) */}
          <div className="flex items-center gap-3 pb-3 shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setPanel('artwork')}
              className="flex items-center gap-3 min-w-0 flex-1 text-left active:scale-[0.98] transition-transform"
            >
              <ArtworkImage
                src={currentTrack.artwork}
                alt={currentTrack.title}
                className="w-[46px] h-[46px] rounded-[11px] shrink-0 shadow-lg shadow-black/30 ring-1 ring-white/10"
                eager
              />
              <div className="min-w-0">
                <p className="text-[15.5px] font-bold tracking-[-0.015em] text-white truncate leading-tight">
                  {currentTrack.title}
                </p>
                <p className="text-[13.5px] text-white/65 truncate leading-tight mt-0.5">
                  {currentTrack.artist}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => toggleLikeTrack(currentTrack)}
                aria-label={liked ? 'Remove from Favorites' : 'Favorite'}
                className="w-9 h-9 rounded-full flex items-center justify-center text-white/85 hover:text-white active:scale-90 transition-transform"
              >
                <Star size={19} strokeWidth={1.85} className={liked ? 'fill-white text-white' : ''} />
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((o) => !o)}
                  aria-label="More options"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white/85 hover:text-white active:scale-90 transition-transform"
                >
                  <MoreHorizontal size={20} strokeWidth={2.2} />
                </button>
                {moreMenuOpen && renderMoreMenu(true)}
              </div>
            </div>
          </div>

          {/* Apple Music Sing Time-Synced Lyrics Stream */}
          {panel === 'lyrics' && (
            <div className="relative flex-1 min-h-0">
              <div
                ref={lyricsScrollRef}
                onScroll={handleLyricsUserScroll}
                onMouseEnter={() => setHoveringLyrics(true)}
                onMouseLeave={() => setHoveringLyrics(false)}
                className="h-full overflow-y-auto no-scrollbar lyrics-scroll-mask py-4"
              >
                {lyricsLoading ? (
                  <div className="h-full flex flex-col items-center justify-center gap-3 text-white/65">
                    <Loader2 size={24} className="animate-spin" />
                    <p className="text-sm font-medium">Loading time-synced lyrics...</p>
                  </div>
                ) : lyrics?.synced && lyrics.lines.length > 0 ? (
                  <div className="space-y-6 py-24">
                    {showIntroDots && <InstrumentalDots />}

                    {lyrics.lines.map((line, i) => {
                      const nextLine = lyrics.lines[i + 1];
                      const gapAfter = nextLine ? nextLine.time - line.time : 0;
                      const lineEnd = nextLine
                        ? Math.min(nextLine.time - 0.15, line.time + 8.5)
                        : line.time + 5.0;
                      const isCurrent = i === activeLyricIndex;
                      const isPast = activeLyricIndex > -1 && i < activeLyricIndex;
                      const distance =
                        activeLyricIndex === -1 ? Math.min(3, i + 1) : Math.abs(i - activeLyricIndex);
                      const showInterludeAfter =
                        isCurrent && gapAfter > 5.8 && effectiveTime > line.time + 4.2;

                      return (
                        <div key={`${line.time}-${i}`} className="space-y-5">
                          <SingLyricLine
                            text={line.text}
                            lineStart={line.time}
                            lineEnd={lineEnd}
                            currentTime={isCurrent ? effectiveTime : 0}
                            isCurrent={isCurrent}
                            isPast={isPast}
                            distance={distance}
                            unblurAll={userScrollingLyrics || hoveringLyrics}
                            onSelectLine={handleSelectLyricLine}
                            buttonRef={isCurrent ? activeLyricRef : null}
                          />
                          {showInterludeAfter && <InstrumentalDots />}
                        </div>
                      );
                    })}
                  </div>
                ) : lyrics?.found && lyrics.plainText ? (
                  <div className="py-12 space-y-4">
                    <p className="whitespace-pre-line font-display text-[22px] font-bold leading-snug tracking-[-0.02em] text-white/90">
                      {lyrics.plainText}
                    </p>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center gap-2 px-4">
                    <p className="text-base font-bold text-white/85">
                      {lyrics?.instrumental ? 'Instrumental Track' : 'Lyrics Unavailable'}
                    </p>
                    <p className="text-xs text-white/55 max-w-[240px]">
                      {currentTrack.isLive
                        ? 'Live radio broadcasts do not display static lyrics.'
                        : 'Time-synced lyrics are not available for this recording yet.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Floating Glass "Jump to Current" Pill when user scrolls away */}
              {userScrollingLyrics && lyrics?.synced && activeLyricIndex >= 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setUserScrollingLyrics(false);
                    scrollToActiveLyric();
                  }}
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full liquid-glass-dark-control text-xs font-semibold text-white flex items-center gap-1 shadow-lg active:scale-95 transition-transform"
                >
                  <ChevronDown size={14} />
                  <span>Jump to Current</span>
                </button>
              )}
            </div>
          )}

          {/* Playing Next Queue */}
          {panel === 'queue' && (
            <div className="flex-1 min-h-0 flex flex-col pt-2">
              <div className="flex items-center justify-between mb-3 shrink-0">
                <div>
                  <h3 className="text-[16px] font-bold tracking-[-0.015em] text-white">Playing Next</h3>
                  <p className="text-xs text-white/55 tabular-nums">
                    {upcomingTracks.length} {upcomingTracks.length === 1 ? 'song' : 'songs'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleAutoPlay}
                    aria-label={autoPlay ? 'Disable AutoPlay' : 'Enable AutoPlay'}
                    aria-pressed={autoPlay}
                    title={
                      autoPlay
                        ? 'AutoPlay On — endless similar tracks'
                        : 'AutoPlay Off'
                    }
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      autoPlay ? 'bg-white text-zinc-950' : 'bg-white/14 text-white/85'
                    }`}
                  >
                    <InfinityIcon size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={toggleAutoMix}
                    aria-label={autoMix ? 'Disable AutoMix' : 'Enable AutoMix'}
                    aria-pressed={autoMix}
                    title={autoMix ? 'AutoMix On' : 'AutoMix Off'}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      autoMix ? 'bg-white text-zinc-950' : 'bg-white/14 text-white/85'
                    }`}
                  >
                    <AudioWaveform size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    aria-label="Toggle Shuffle"
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      shuffle ? 'bg-white text-zinc-950' : 'bg-white/14 text-white/85'
                    }`}
                  >
                    <Shuffle size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={cycleRepeat}
                    aria-label={`Repeat: ${repeat}`}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      repeat !== 'off' ? 'bg-white text-zinc-950' : 'bg-white/14 text-white/85'
                    }`}
                  >
                    {repeat === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
                  </button>
                  {upcomingTracks.length > 0 && (
                    <button
                      type="button"
                      onClick={clearUpcomingQueue}
                      className="px-3 h-9 rounded-full text-xs font-semibold bg-white/14 text-white/85 hover:bg-white/22"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar lyrics-scroll-mask space-y-0.5 py-2">
                {upcomingTracks.length === 0 ? (
                  <p className="py-14 text-center text-xs text-white/55">
                    No upcoming tracks in queue.
                  </p>
                ) : (
                  upcomingTracks.map((t, offset) => {
                    const realIdx = queueIndex + 1 + offset;
                    return (
                      <div
                        key={`${t.id}-${realIdx}`}
                        className="flex items-center gap-3 p-2 rounded-2xl hover:bg-white/10 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => jumpToQueueIndex(realIdx)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <ArtworkImage
                            src={t.artwork}
                            alt={t.title}
                            className="w-11 h-11 rounded-[10px] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[14.5px] font-semibold text-white truncate">{t.title}</p>
                            <p className="text-[12.5px] text-white/60 truncate">{t.artist}</p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromQueue(realIdx)}
                          aria-label={`Remove ${t.title}`}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-white/45 hover:text-white"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Floating Bottom Controls for Lyrics & Queue Views (no harsh border-t) */}
          <div className="pt-2 shrink-0 space-y-3">
            {!currentTrack.isLive && (
              <div>
                <div className="relative flex items-center h-4">
                  <div className="w-full h-[5px] rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full bg-white/85 rounded-full transition-[width] duration-100"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    aria-label="Seek timeline"
                    min={0}
                    max={effectiveDuration || 100}
                    step={0.5}
                    value={effectiveTime}
                    onChange={(e) => setDraggingSeek(Number(e.target.value))}
                    onMouseUp={(e) => {
                      const v = Number((e.target as HTMLInputElement).value);
                      setDraggingSeek(null);
                      seekTo(v);
                    }}
                    onTouchEnd={(e) => {
                      const v = Number((e.target as HTMLInputElement).value);
                      setDraggingSeek(null);
                      seekTo(v);
                    }}
                    className="apple-scrub absolute inset-0 w-full h-full"
                  />
                </div>
                <div className="flex items-center justify-between text-[10.5px] font-medium text-white/50 tabular-nums mt-0.5">
                  <span>{formatTime(effectiveTime)}</span>
                  <span>−{formatTime(Math.max(0, effectiveDuration - effectiveTime))}</span>
                </div>
              </div>
            )}

            {/* Compact Transport Row */}
            <div className="flex items-center justify-center gap-10">
              <button
                type="button"
                onClick={prevTrack}
                aria-label="Previous Track"
                className="w-11 h-11 rounded-full flex items-center justify-center text-white/95 hover:text-white active:scale-90 transition-transform"
              >
                <AppleRewindIcon size="sm" />
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-12 h-12 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform"
              >
                {isBuffering ? (
                  <Loader2 size={26} className="animate-spin text-white" />
                ) : isPlaying ? (
                  <ApplePauseIcon size={28} />
                ) : (
                  <ApplePlayIcon size={28} />
                )}
              </button>
              <button
                type="button"
                onClick={nextTrack}
                aria-label="Next Track"
                className="w-11 h-11 rounded-full flex items-center justify-center text-white/95 hover:text-white active:scale-90 transition-transform"
              >
                <AppleFastForwardIcon size="sm" />
              </button>
            </div>

            {/* Bottom 3-Icon Switcher */}
            <div className="flex items-center justify-around px-4">
              <button
                type="button"
                onClick={() => setPanel(panel === 'lyrics' ? 'artwork' : 'lyrics')}
                aria-label="Toggle Lyrics"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  panel === 'lyrics'
                    ? 'bg-white/92 text-zinc-950 shadow-md'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <AppleLyricsIcon filled={panel === 'lyrics'} />
              </button>

              <button
                type="button"
                onClick={() => setAirplayOpen((o) => !o)}
                aria-label="AirPlay and Audio Output"
                aria-expanded={airplayOpen}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  airplayOpen
                    ? 'bg-white/92 text-zinc-950 shadow-md'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <AppleAirPlayIcon />
              </button>

              <button
                type="button"
                onClick={() => setPanel(panel === 'queue' ? 'artwork' : 'queue')}
                aria-label="Toggle Queue"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  panel === 'queue'
                    ? 'bg-white/92 text-zinc-950 shadow-md'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <AppleQueueIcon repeat={repeat} shuffle={shuffle} autoPlay={autoPlay} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Apple Music iOS AirPlay & Audio Output Popover */}
      {airplayOpen && (
        <div
          className="absolute inset-0 z-40 flex items-end justify-center bg-black/35 backdrop-blur-[2px] p-4 pb-[max(24px,env(safe-area-inset-bottom))]"
          onClick={() => setAirplayOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Audio Output"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[28px] p-4 liquid-glass-sheet text-zinc-950 dark:text-white shadow-2xl space-y-3 animate-sheet-up"
          >
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <ArtworkImage
                  src={currentTrack.artwork}
                  alt={currentTrack.title}
                  className="w-10 h-10 rounded-[10px] shrink-0 shadow-sm"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-bold truncate leading-tight">
                    {currentTrack.title}
                  </p>
                  <p className="text-[12px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {currentTrack.artist}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FA2D48] shrink-0">
                <AudioLines size={12} />
                <span>{sourceHint || 'Lossless'}</span>
              </span>
            </div>

            <div className="rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-[#FA2D48] text-white flex items-center justify-center">
                    <Smartphone size={15} />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold">This Device</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {isPlaying ? 'Playing through device speakers' : 'Ready to play'}
                    </p>
                  </div>
                </div>
                <Check size={16} strokeWidth={2.5} className="text-[#FA2D48]" />
              </div>

              <button
                type="button"
                onClick={toggleAutoMix}
                className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-black/5 dark:hover:bg-white/5 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-black/6 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 flex items-center justify-center">
                    <AudioWaveform size={15} />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold">AutoMix</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Seamless crossfade transitions
                    </p>
                  </div>
                </div>
                <span className={`text-xs font-semibold ${autoMix ? 'text-[#FA2D48]' : 'text-zinc-400'}`}>
                  {autoMix ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleAutoPlay}
                className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-black/5 dark:hover:bg-white/5 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-black/6 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 flex items-center justify-center">
                    <InfinityIcon size={15} />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold">Infinite AutoPlay</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Continue with similar songs
                    </p>
                  </div>
                </div>
                <span className={`text-xs font-semibold ${autoPlay ? 'text-[#FA2D48]' : 'text-zinc-400'}`}>
                  {autoPlay ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setAirplayOpen(false);
                onOpenSettings();
              }}
              className="w-full py-2.5 rounded-2xl bg-black/[0.06] dark:bg-white/[0.1] text-xs font-semibold text-zinc-900 dark:text-white flex items-center justify-center gap-1.5 hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
            >
              <SlidersHorizontal size={13} />
              <span>Audio & Equalizer Settings</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
