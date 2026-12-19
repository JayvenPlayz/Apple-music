import {
  ArrowDownToLine,
  AudioWaveform,
  ChevronRight,
  Infinity as InfinityIcon,
  Mic,
  Moon,
  Radio,
  RefreshCw,
  Sparkles,
  Sun,
  Trash2,
  Waves,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatBytes } from '../lib/downloads';
import type { EnginePreference } from '../types/music';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  onOpenSiri: () => void;
}

const ENGINE_OPTIONS: Array<{
  id: EnginePreference;
  title: string;
  description: string;
}> = [
  {
    id: 'auto',
    title: 'Full-Track 320 kbps (Recommended)',
    description:
      'Plays full-length songs via direct 320 kbps AAC streams and Audius Hi-Fi, with YouTube Music fallback.',
  },
  {
    id: 'direct-only',
    title: 'Direct Native Audio Only',
    description:
      'Plays full-length 320 kbps AAC streams, Audius Hi-Fi, and live radio purely through native HTML5 audio (no embedded players).',
  },
  {
    id: 'preview-only',
    title: 'Apple 30s Previews Only',
    description:
      'Streams only official 30-second Apple AAC previews for quick sampling.',
  },
];

export function SettingsSheet({ open, onClose, onOpenSiri }: SettingsSheetProps) {
  const {
    theme,
    toggleTheme,
    enginePreference,
    setEnginePreference,
    autoMix,
    toggleAutoMix,
    autoPlay,
    toggleAutoPlay,
    tasteSummary,
    recommendationsLoading,
    refreshRecommendations,
    resetTasteProfile,
    downloadedTracks,
    totalDownloadBytes,
    clearDownloads,
    likedTracks,
    playlists,
    savedAlbums,
  } = usePlayer();

  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-40 flex items-end justify-center bg-black/55 backdrop-blur-md p-3 pb-7"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[30px] p-5 liquid-glass-sheet text-zinc-950 dark:text-white max-h-[82%] overflow-y-auto no-scrollbar animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Audio & Appearance</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Personalize your Sonora Music playback engine and Liquid Glass look
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
          >
            <X size={17} />
          </button>
        </div>

        {/* Install on iPhone Home Screen / PWA Card (auto-hides once installed) */}
        <PWAInstallButton variant="card" />

        {/* Theme Switch */}
        <div className="mb-6">
          <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2.5">
            Appearance
          </p>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-black/5 dark:bg-white/[0.07]">
            <button
              type="button"
              onClick={() => theme === 'light' && toggleTheme()}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                theme === 'dark'
                  ? 'bg-zinc-900 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Moon size={15} />
              <span>Dark Glass</span>
            </button>
            <button
              type="button"
              onClick={() => theme === 'dark' && toggleTheme()}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                theme === 'light'
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Sun size={15} />
              <span>Light Glass</span>
            </button>
          </div>
        </div>

        {/* Audio Engine Selection */}
        <div className="mb-6">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2.5">
            <Waves size={14} className="text-[#FA2D48]" />
            <span>Music Streaming Engine</span>
          </div>
          <div className="space-y-2">
            {ENGINE_OPTIONS.map((opt) => {
              const selected = enginePreference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEnginePreference(opt.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                    selected
                      ? 'border-[#FA2D48] bg-[#FA2D48]/10'
                      : 'border-black/8 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{opt.title}</span>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        selected
                          ? 'border-[#FA2D48] bg-[#FA2D48]'
                          : 'border-zinc-400 dark:border-zinc-600'
                      }`}
                    >
                      {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* AutoMix & Infinite AutoPlay */}
        <div className="mb-6 space-y-2.5">
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-black/8 dark:border-white/10">
            <div className="flex items-start gap-2.5 min-w-0">
              <AudioWaveform size={16} className="text-[#FA2D48] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">AutoMix Transitions</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  Smoothly fades out the end of each song and glides into the next track to trim dead silence.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoMix}
              onClick={toggleAutoMix}
              className={`relative w-12 h-7 rounded-full shrink-0 transition-colors ${
                autoMix ? 'bg-[#FA2D48]' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                  autoMix ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-black/8 dark:border-white/10">
            <div className="flex items-start gap-2.5 min-w-0">
              <InfinityIcon size={16} className="text-[#FA2D48] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Infinite AutoPlay</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  Keep music playing with similar recommendations after your queue finishes.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoPlay}
              onClick={toggleAutoPlay}
              className={`relative w-12 h-7 rounded-full shrink-0 transition-colors ${
                autoPlay ? 'bg-[#FA2D48]' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                  autoPlay ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* For You Algorithm / Learned Taste Profile */}
        <div className="mb-5 p-3.5 rounded-2xl border border-black/8 dark:border-white/10 space-y-2.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <Sparkles size={16} className="text-[#FA2D48] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">For You Algorithm</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  {tasteSummary.hasProfile ? (
                    <>
                      {[
                        ...tasteSummary.topArtists.slice(0, 3).map((a) => a.name),
                        ...tasteSummary.topGenres.slice(0, 2).map((g) => g.name),
                      ].join(' · ')}
                    </>
                  ) : (
                    'Learns from your plays, completions, skips, favorites, pins, downloads, and searches.'
                  )}
                </p>
              </div>
            </div>
            {tasteSummary.hasProfile && (
              <button
                type="button"
                onClick={() => void refreshRecommendations(true)}
                disabled={recommendationsLoading}
                aria-label="Refresh recommendations"
                className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center shrink-0 hover:bg-black/10 dark:hover:bg-white/15 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  size={13}
                  className={recommendationsLoading ? 'animate-spin' : ''}
                />
              </button>
            )}
          </div>
          {tasteSummary.hasProfile && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {tasteSummary.totalSignals} signals stored locally
              </span>
              <button
                type="button"
                onClick={resetTasteProfile}
                className="px-3 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-[#FA2D48] hover:bg-red-500/20 flex items-center gap-1 transition-colors"
              >
                <Trash2 size={11} />
                <span>Reset Taste Data</span>
              </button>
            </div>
          )}
        </div>

        {/* Siri & Apple Shortcuts Compatibility */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenSiri();
          }}
          className="w-full mb-5 p-3.5 rounded-2xl border border-black/8 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#FA2D48] via-[#AF52DE] to-[#0A84FF] flex items-center justify-center text-white shrink-0">
              <Mic size={14} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Siri & Apple Shortcuts</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                Voice shortcuts, AirPods controls & JSON helper
              </p>
            </div>
          </div>
          <ChevronRight size={16} className="text-zinc-400 shrink-0" />
        </button>

        {/* Offline Downloads Storage */}
        <div className="mb-5 p-3.5 rounded-2xl border border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ArrowDownToLine size={16} className="text-[#FA2D48] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">Offline Downloads</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                {downloadedTracks.length} {downloadedTracks.length === 1 ? 'track' : 'tracks'} · {formatBytes(totalDownloadBytes)} on this device
              </p>
            </div>
          </div>
          {downloadedTracks.length > 0 && (
            <button
              type="button"
              onClick={() => clearDownloads()}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-red-500/10 text-[#FA2D48] hover:bg-red-500/20 flex items-center gap-1 shrink-0 transition-colors"
            >
              <Trash2 size={12} />
              <span>Remove</span>
            </button>
          )}
        </div>

        {/* Local Library Summary */}
        <div className="pt-4 border-t border-black/8 dark:border-white/10 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex items-center gap-1.5">
            <Radio size={14} className="text-[#FA2D48]" />
            <span>Stored locally on this device</span>
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            <span>{likedTracks.length} Favorites</span>
            <span aria-hidden="true">·</span>
            <span>{playlists.length} Playlists</span>
            <span aria-hidden="true">·</span>
            <span>{savedAlbums.length} Albums</span>
          </div>
        </div>
      </div>
    </div>
  );
}
