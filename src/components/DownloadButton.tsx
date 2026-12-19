import { ArrowDownToLine, Check } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { canDownloadTrack } from '../lib/downloads';
import type { Track } from '../types/music';

interface DownloadRingProps {
  progress: number;
  size?: number;
}

export function DownloadProgressRing({ progress, size = 18 }: DownloadRingProps) {
  const stroke = 2.1;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const pct = Math.max(6, Math.min(100, progress));
  const offset = circumference - (pct / 100) * circumference;

  return (
    <span className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="opacity-25"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-150"
        />
      </svg>
      <span className="absolute w-[4px] h-[4px] rounded-[1px] bg-current" />
    </span>
  );
}

interface DownloadButtonProps {
  track?: Track;
  tracks?: Track[];
  variant?: 'icon' | 'pill';
  className?: string;
}

export function DownloadButton({
  track,
  tracks,
  variant = 'icon',
  className = '',
}: DownloadButtonProps) {
  const {
    isTrackDownloaded,
    downloadProgress,
    downloadTrack,
    downloadMany,
    removeDownload,
  } = usePlayer();

  // Single-track mode
  if (track) {
    if (!canDownloadTrack(track)) return null;
    const downloaded = isTrackDownloaded(track.id);
    const progress = downloadProgress[track.id];
    const downloading = typeof progress === 'number';

    const handleClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (downloading) return;
      if (downloaded) {
        removeDownload(track.id);
      } else {
        downloadTrack(track);
      }
    };

    if (variant === 'pill') {
      return (
        <button
          type="button"
          onClick={handleClick}
          aria-label={downloading ? `Downloading ${progress}%` : downloaded ? 'Downloaded offline' : 'Download track'}
          className={`h-8 px-3 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
            downloaded
              ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-950 dark:text-white'
              : 'bg-zinc-200/75 dark:bg-zinc-900 text-[#FA2D48]'
          } ${className}`}
        >
          {downloading ? (
            <>
              <DownloadProgressRing progress={progress} size={14} />
              <span className="tabular-nums">{progress}%</span>
            </>
          ) : downloaded ? (
            <>
              <Check size={14} className="text-[#FA2D48]" />
              <span>Downloaded</span>
            </>
          ) : (
            <>
              <ArrowDownToLine size={14} />
              <span>Download</span>
            </>
          )}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={downloading ? `Downloading ${progress}%` : downloaded ? 'Remove offline download' : 'Download for offline'}
        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
          downloading || downloaded
            ? 'text-[#FA2D48]'
            : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
        } ${className}`}
      >
        {downloading ? (
          <DownloadProgressRing progress={progress} size={16} />
        ) : downloaded ? (
          <Check size={14} strokeWidth={2.6} />
        ) : (
          <ArrowDownToLine size={15} />
        )}
      </button>
    );
  }

  // Multi-track mode (Album / Playlist Download All)
  const downloadable = (tracks || []).filter(canDownloadTrack);
  if (downloadable.length === 0) return null;

  const downloadedCount = downloadable.filter((t) => isTrackDownloaded(t.id)).length;
  const activeTracks = downloadable.filter((t) => typeof downloadProgress[t.id] === 'number');
  const isDownloadingAny = activeTracks.length > 0;
  const allDownloaded = downloadedCount === downloadable.length;

  const avgProgress = isDownloadingAny
    ? Math.round(
        activeTracks.reduce((sum, t) => sum + (downloadProgress[t.id] || 0), 0) / activeTracks.length
      )
    : 0;

  const handleBatchClick = () => {
    if (isDownloadingAny || allDownloaded) return;
    downloadMany(downloadable);
  };

  return (
    <button
      type="button"
      onClick={handleBatchClick}
      aria-label={
        isDownloadingAny
          ? `Downloading ${avgProgress}%`
          : allDownloaded
            ? 'All tracks downloaded'
            : 'Download all tracks offline'
      }
      className={`h-8 px-2.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
        allDownloaded
          ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-950 dark:text-white'
          : 'bg-zinc-200/75 dark:bg-zinc-900 text-[#FA2D48] hover:opacity-90'
      } ${className}`}
    >
      {isDownloadingAny ? (
        <>
          <DownloadProgressRing progress={avgProgress} size={14} />
          <span className="tabular-nums">{avgProgress}%</span>
        </>
      ) : allDownloaded ? (
        <>
          <Check size={13} strokeWidth={2.6} className="text-[#FA2D48]" />
          <span>Saved</span>
        </>
      ) : (
        <ArrowDownToLine size={14} />
      )}
    </button>
  );
}
