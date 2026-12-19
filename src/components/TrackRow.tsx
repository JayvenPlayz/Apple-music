import { memo, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Disc3,
  ListEnd,
  ListPlus,
  ListStart,
  MoreHorizontal,
  Pin,
  PinOff,
  Play,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../lib/api';
import { canDownloadTrack } from '../lib/downloads';
import type { DetailView, Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';
import { DownloadProgressRing } from './DownloadButton';

interface TrackRowProps {
  track: Track;
  index?: number;
  rank?: number;
  showArtwork?: boolean;
  onPlay: () => void;
  onAddToPlaylist: (track: Track) => void;
  onNavigate?: (view: DetailView) => void;
  onRemoveFromPlaylist?: () => void;
}

export const TrackRow = memo(function TrackRow({
  track,
  index,
  rank,
  showArtwork = true,
  onPlay,
  onAddToPlaylist,
  onNavigate,
  onRemoveFromPlaylist,
}: TrackRowProps) {
  const {
    currentTrack,
    isPlaying,
    isTrackLiked,
    toggleLikeTrack,
    isTrackDownloaded,
    downloadProgress,
    downloadTrack,
    removeDownload,
    isPinned,
    togglePinTrack,
    addToQueueNext,
    addToQueueLast,
  } = usePlayer();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isActive = currentTrack?.id === track.id;
  const liked = isTrackLiked(track.id);
  const downloaded = isTrackDownloaded(track.id);
  const dlProgress = downloadProgress[track.id];
  const isDownloading = typeof dlProgress === 'number';
  const downloadable = canDownloadTrack(track);
  const pinned = isPinned('track', track.id);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  return (
    <div
      onClick={onPlay}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlay();
        }
      }}
      className={`group relative flex items-center gap-3.5 px-3 py-2.5 rounded-2xl transition-colors duration-150 cursor-pointer select-none border-b border-black/[0.04] dark:border-white/[0.05] last:border-b-0 ${
        isActive
          ? 'bg-zinc-950/[0.06] dark:bg-white/[0.08]'
          : 'hover:bg-zinc-950/[0.04] dark:hover:bg-white/[0.05]'
      }`}
    >
      {/* Track number or Rank */}
      {(typeof rank === 'number' || typeof index === 'number') && (
        <div className="w-6 shrink-0 flex items-center justify-center text-sm font-medium tabular-nums text-zinc-400 dark:text-zinc-500">
          {isActive && isPlaying ? (
            <span className="flex items-end gap-[2px] h-3.5" aria-label="Playing">
              <span className="w-[2.5px] h-full rounded-full bg-[#FA2D48] eq-bar-1" />
              <span className="w-[2.5px] h-full rounded-full bg-[#FA2D48] eq-bar-2" />
              <span className="w-[2.5px] h-full rounded-full bg-[#FA2D48] eq-bar-3" />
            </span>
          ) : (
            <>
              <span className="group-hover:hidden">
                {typeof rank === 'number' ? rank : (index ?? 0) + 1}
              </span>
              <Play
                size={14}
                className="hidden group-hover:block text-[#FA2D48] fill-[#FA2D48]"
              />
            </>
          )}
        </div>
      )}

      {/* Square Apple Music artwork */}
      {showArtwork && (
        <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 shadow-sm">
          <ArtworkImage
            src={track.artwork}
            alt={`${track.title} artwork`}
            fallbackSeed={track.title + track.artist}
            className="w-full h-full"
            iconSize={18}
          />
          {isActive && (
            <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
              {isPlaying ? (
                <span className="flex items-end gap-[2.5px] h-4" aria-label="Playing">
                  <span className="w-[3px] h-full rounded-full bg-white eq-bar-1" />
                  <span className="w-[3px] h-full rounded-full bg-white eq-bar-2" />
                  <span className="w-[3px] h-full rounded-full bg-white eq-bar-3" />
                </span>
              ) : (
                <Play size={16} className="text-white fill-white ml-0.5" />
              )}
            </div>
          )}
        </div>
      )}

      {/* Title & Artist */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <p
            className={`text-[15px] font-medium truncate leading-snug ${
              isActive ? 'text-[#FA2D48]' : 'text-zinc-950 dark:text-white'
            }`}
          >
            {track.title}
          </p>
          {track.explicit && (
            <span
              title="Explicit"
              className="shrink-0 inline-flex items-center justify-center w-[15px] h-[15px] text-[9.5px] font-bold leading-none rounded-[3.5px] bg-zinc-200/90 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
            >
              E
            </span>
          )}
          {downloaded && !isDownloading && (
            <span title="Downloaded offline" className="shrink-0 text-zinc-400 dark:text-zinc-500">
              <Check size={12} strokeWidth={2.8} />
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[13px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
          {track.artistId && onNavigate ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate({
                  type: 'artist',
                  artistId: track.artistId!,
                  name: track.artist,
                  artwork: track.artwork,
                });
              }}
              className="truncate hover:text-[#FA2D48] hover:underline text-left transition-colors"
            >
              {track.artist}
            </button>
          ) : (
            <span className="truncate">{track.artist}</span>
          )}
          {track.source === 'audius' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 text-zinc-400 dark:text-zinc-500">Hi-Fi Direct</span>
            </>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
        {isDownloading && (
          <span className="w-7 h-7 flex items-center justify-center text-[#FA2D48]" aria-label={`Downloading ${dlProgress}%`}>
            <DownloadProgressRing progress={dlProgress} size={15} />
          </span>
        )}
        <button
          type="button"
          onClick={() => toggleLikeTrack(track)}
          aria-label={liked ? 'Remove from Favorites' : 'Add to Favorites'}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            liked
              ? 'text-[#FA2D48]'
              : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <Star size={15} className={liked ? 'fill-[#FA2D48]' : ''} />
        </button>

        {!track.isLive && (
          <span className="hidden @xl:inline-block w-11 text-right text-xs font-medium tabular-nums text-zinc-400 dark:text-zinc-500">
            {formatTime(track.duration)}
          </span>
        )}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="More track options"
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <MoreHorizontal size={18} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-10 z-50 w-52 rounded-2xl p-1.5 liquid-glass-sheet text-sm text-zinc-900 dark:text-white">
              <button
                type="button"
                onClick={() => {
                  addToQueueNext(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
              >
                <ListStart size={15} className="text-zinc-500 dark:text-zinc-400" />
                <span>Play Next</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  addToQueueLast(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
              >
                <ListEnd size={15} className="text-zinc-500 dark:text-zinc-400" />
                <span>Play Last</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddToPlaylist(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
              >
                <ListPlus size={15} className="text-zinc-500 dark:text-zinc-400" />
                <span>Add to Playlist</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  togglePinTrack(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
              >
                {pinned ? (
                  <PinOff size={15} className="text-zinc-500 dark:text-zinc-400" />
                ) : (
                  <Pin size={15} className="text-zinc-500 dark:text-zinc-400" />
                )}
                <span>{pinned ? 'Unpin from Library' : 'Pin to Library'}</span>
              </button>
              {downloadable && (
                <button
                  type="button"
                  onClick={() => {
                    if (downloaded) {
                      removeDownload(track.id);
                    } else if (!isDownloading) {
                      downloadTrack(track);
                    }
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
                >
                  {downloaded ? (
                    <Trash2 size={15} className="text-zinc-500 dark:text-zinc-400" />
                  ) : (
                    <ArrowDownToLine size={15} className="text-[#FA2D48]" />
                  )}
                  <span>
                    {downloaded
                      ? 'Remove Download'
                      : isDownloading
                        ? `Downloading ${dlProgress}%`
                        : 'Download Offline'}
                  </span>
                </button>
              )}
              {track.albumId && onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({ type: 'album', albumId: track.albumId! });
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
                >
                  <Disc3 size={15} className="text-zinc-500 dark:text-zinc-400" />
                  <span>Go to Album</span>
                </button>
              )}
              {track.artistId && onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({
                      type: 'artist',
                      artistId: track.artistId!,
                      name: track.artist,
                      artwork: track.artwork,
                    });
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
                >
                  <User size={15} className="text-zinc-500 dark:text-zinc-400" />
                  <span>Go to Artist</span>
                </button>
              )}
              {onRemoveFromPlaylist && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveFromPlaylist();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-red-500/10 text-[#FA2D48] text-left transition-colors"
                >
                  <Trash2 size={15} />
                  <span>Remove from Playlist</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
