import { useState } from 'react';
import {
  ChevronRight,
  Loader2,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import type { AlbumSummary, DetailView, HomeFeedData, Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';
import { PWAInstallButton } from './PWAInstallButton';

const SEED_GENRES = [
  'Pop',
  'Hip-Hop/Rap',
  'R&B/Soul',
  'Alternative',
  'Electronic',
  'Rock',
  'Jazz',
  'Latin',
] as const;

interface HomeViewProps {
  feed: HomeFeedData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (view: DetailView) => void;
  onOpenSettings: () => void;
}

export function HomeView({
  feed,
  loading,
  error,
  onRetry,
  onNavigate,
  onOpenSettings,
}: HomeViewProps) {
  const {
    playTrack,
    playAlbumNow,
    recentlyPlayed,
    currentTrack,
    isPlaying,
    tasteSummary,
    recommendations,
    recommendationsLoading,
    refreshRecommendations,
    seedTasteGenres,
    startDiscoveryStation,
  } = usePlayer();
  const [selectedSeedGenres, setSelectedSeedGenres] = useState<string[]>([]);
  const [loadingAlbumId, setLoadingAlbumId] = useState<string | null>(null);

  const handleInstantPlayAlbum = async (e: React.MouseEvent, album: AlbumSummary) => {
    e.stopPropagation();
    setLoadingAlbumId(album.id);
    try {
      await playAlbumNow(album);
    } finally {
      setLoadingAlbumId((prev) => (prev === album.id ? null : prev));
    }
  };

  const handlePlayAlbum = (album: AlbumSummary) => {
    onNavigate({ type: 'album', albumId: album.id, seed: album });
  };

  const handlePlayTrackFromList = (track: Track, list: Track[]) => {
    playTrack(track, list);
  };

  const toggleSeedGenre = (genre: string) => {
    setSelectedSeedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleSeedSubmit = () => {
    if (selectedSeedGenres.length < 2) return;
    seedTasteGenres(selectedSeedGenres);
    setSelectedSeedGenres([]);
  };

  const maxArtistScore = Math.max(
    1,
    ...(tasteSummary.topArtists.map((a) => a.score) || [1])
  );
  const maxGenreScore = Math.max(
    1,
    ...(tasteSummary.topGenres.map((g) => g.score) || [1])
  );

  return (
    <div className="space-y-8 pb-6">
      {/* Apple Music iOS 27 Large Header */}
      <div className="flex items-center justify-between pt-1">
        <h1 className="text-[32px] font-extrabold tracking-tight text-zinc-950 dark:text-white">
          Home
        </h1>
        <div className="flex items-center gap-2">
          <PWAInstallButton variant="orb" />
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Audio and appearance settings"
            className="w-9 h-9 rounded-full liquid-glass-orb flex items-center justify-center text-[#FA2D48] hover:scale-105 active:scale-95 transition-transform apple-spring"
          >
            <SlidersHorizontal size={16} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {error && !feed && (
        <div className="rounded-3xl p-7 bg-zinc-200/70 dark:bg-zinc-900/70 text-center space-y-3">
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-5 py-2.5 rounded-full bg-[#FA2D48] text-white text-xs font-semibold hover:bg-[#E0203B] transition-colors"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Skeleton loader */}
      {loading && !feed && (
        <div className="space-y-7 animate-pulse">
          <div className="flex gap-3.5 overflow-hidden">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-[230px] aspect-[4/5] rounded-3xl bg-zinc-200 dark:bg-zinc-900 shrink-0"
              />
            ))}
          </div>
          <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-3.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className="aspect-square rounded-2xl bg-zinc-200 dark:bg-zinc-900" />
                <div className="h-3.5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-900" />
                <div className="h-3 w-1/2 rounded bg-zinc-200 dark:bg-zinc-900" />
              </div>
            ))}
          </div>
        </div>
      )}

      {feed && (
        <>
          {/* First-time Taste Onboarding */}
          {!tasteSummary.hasProfile && (
            <section
              aria-labelledby="home-tune-feed"
              className="relative overflow-hidden rounded-[26px] p-4 border border-black/6 dark:border-white/10 bg-white/85 dark:bg-zinc-900/75"
            >
              <div
                aria-hidden="true"
                className="absolute -right-12 -top-12 w-36 h-36 rounded-full blur-3xl opacity-25 bg-[#FA2D48]"
              />
              <div className="relative space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2
                      id="home-tune-feed"
                      className="text-[17px] font-bold tracking-tight text-zinc-950 dark:text-white flex items-center gap-1.5"
                    >
                      <Sparkles size={15} className="text-[#FA2D48]" />
                      <span>Tune Your Feed</span>
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Pick 2 or more genres so Sonora learns what you love.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SEED_GENRES.map((genre) => {
                    const active = selectedSeedGenres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSeedGenre(genre)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 ${
                          active
                            ? 'bg-[#FA2D48] text-white shadow-sm'
                            : 'bg-black/5 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-black/10 dark:hover:bg-white/15'
                        }`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleSeedSubmit}
                  disabled={selectedSeedGenres.length < 2}
                  className="w-full py-2.5 rounded-full text-xs font-semibold bg-[#FA2D48] text-white transition-all active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none hover:bg-[#E0203B]"
                >
                  {selectedSeedGenres.length < 2
                    ? `Select ${2 - selectedSeedGenres.length} more ${
                        2 - selectedSeedGenres.length === 1 ? 'genre' : 'genres'
                      }`
                    : 'Personalize Feed'}
                </button>
              </div>
            </section>
          )}

          {/* Section 1: Iconic Apple Music "Top Picks for You" Tall Cards */}
          <section aria-labelledby="home-top-picks">
            <div className="flex items-center justify-between mb-3.5">
              <h2
                id="home-top-picks"
                className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white"
              >
                Top Picks for You
              </h2>
            </div>

            <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 snap-x snap-mandatory">
              {feed.topPicks.map((album, idx) => (
                <div
                  key={album.id}
                  onClick={() => handlePlayAlbum(album)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handlePlayAlbum(album);
                    }
                  }}
                  className="group relative w-[236px] aspect-[4/5] rounded-[26px] overflow-hidden shrink-0 snap-start cursor-pointer shadow-lg shadow-black/15 dark:shadow-black/50 transition-transform duration-200 active:scale-[0.97] apple-spring"
                >
                  <ArtworkImage
                    src={album.artwork}
                    alt={`${album.title} by ${album.artist}`}
                    fallbackSeed={album.title}
                    className="w-full h-full"
                    iconSize={36}
                  />
                  <div className="absolute inset-x-0 top-0 p-3.5 bg-gradient-to-b from-black/55 via-black/20 to-transparent">
                    <p className="text-[11px] font-semibold tracking-wide text-white/85">
                      {idx === 0
                        ? 'Featured Album'
                        : idx === 1
                          ? 'New Release'
                          : album.genre || 'Essential Album'}
                    </p>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-3.5 pt-12 bg-gradient-to-t from-black/85 via-black/55 to-transparent flex items-end justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold text-white leading-snug line-clamp-2">
                        {album.title}
                      </p>
                      <p className="text-xs font-medium text-white/75 truncate mt-0.5">
                        {album.artist}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => void handleInstantPlayAlbum(e, album)}
                      aria-label={`Play ${album.title}`}
                      className="w-9 h-9 rounded-full liquid-glass-dark-control flex items-center justify-center shrink-0 text-white hover:scale-105 active:scale-95 transition-transform"
                    >
                      {loadingAlbumId === album.id ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Play size={15} className="fill-white ml-0.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Personalized Recommendation Engine Sections */}
          {tasteSummary.hasProfile && (
            <>
              {/* Made for You + Discovery Station */}
              <section aria-labelledby="home-made-for-you">
                <div className="flex items-start justify-between gap-3 mb-3.5">
                  <div className="min-w-0">
                    <h2
                      id="home-made-for-you"
                      className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white"
                    >
                      Made for You
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {recommendations?.seedLabel
                        ? `Tuned to ${recommendations.seedLabel}`
                        : 'Tailoring tracks to your taste...'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void refreshRecommendations(true)}
                      disabled={recommendationsLoading}
                      aria-label="Refresh recommendations"
                      title="Refresh recommendations"
                      className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/15 active:scale-95 transition-all disabled:opacity-50"
                    >
                      <RefreshCw
                        size={14}
                        className={recommendationsLoading ? 'animate-spin' : ''}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => void startDiscoveryStation()}
                      className="h-8 px-3 rounded-full bg-[#FA2D48] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#E0203B] active:scale-95 transition-all shadow-sm"
                    >
                      <Play size={11} className="fill-white" />
                      <span>Discovery</span>
                    </button>
                  </div>
                </div>

                {recommendations?.madeForYou?.length ? (
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                    {recommendations.madeForYou.map((track) => {
                      const isCurrent = currentTrack?.id === track.id;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() =>
                            handlePlayTrackFromList(track, recommendations.madeForYou)
                          }
                          className="group w-[142px] shrink-0 text-left focus-visible:outline-none active:scale-[0.97] transition-transform"
                        >
                          <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                            <ArtworkImage
                              src={track.artwork}
                              alt={track.title}
                              fallbackSeed={track.title}
                              className="w-full h-full"
                            />
                            {isCurrent && (
                              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                {isPlaying ? (
                                  <span className="flex items-end gap-[2.5px] h-4" aria-label="Playing">
                                    <span className="w-[3px] h-full rounded-full bg-white eq-bar-1" />
                                    <span className="w-[3px] h-full rounded-full bg-white eq-bar-2" />
                                    <span className="w-[3px] h-full rounded-full bg-white eq-bar-3" />
                                  </span>
                                ) : (
                                  <Play size={18} className="text-white fill-white ml-0.5" />
                                )}
                              </div>
                            )}
                          </div>
                          <p
                            className={`text-[13.5px] font-semibold truncate ${
                              isCurrent
                                ? 'text-[#FA2D48]'
                                : 'text-zinc-950 dark:text-white'
                            }`}
                          >
                            {track.title}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {track.artist}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : recommendationsLoading ? (
                  <div className="flex gap-3.5 overflow-hidden -mx-4 px-4 animate-pulse">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="w-[142px] shrink-0 space-y-2">
                        <div className="aspect-square rounded-2xl bg-zinc-200 dark:bg-zinc-900" />
                        <div className="h-3.5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-900" />
                        <div className="h-3 w-1/2 rounded bg-zinc-200 dark:bg-zinc-900" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Keep listening, liking, or searching to sharpen your picks.
                  </p>
                )}
              </section>

              {/* Because You Like [Artist] */}
              {recommendations?.becauseYouLike &&
                recommendations.becauseYouLike.tracks.length > 0 && (
                  <section aria-labelledby="home-because-you-like">
                    <div className="mb-3.5">
                      <p className="text-[11px] font-semibold tracking-wide text-[#FA2D48]">
                        Because You Like
                      </p>
                      <h2
                        id="home-because-you-like"
                        className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white truncate"
                      >
                        {recommendations.becauseYouLike.artist}
                      </h2>
                    </div>
                    <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                      {recommendations.becauseYouLike.tracks.map((track) => {
                        const isCurrent = currentTrack?.id === track.id;
                        return (
                          <button
                            key={track.id}
                            type="button"
                            onClick={() =>
                              handlePlayTrackFromList(
                                track,
                                recommendations.becauseYouLike!.tracks
                              )
                            }
                            className="group w-[142px] shrink-0 text-left focus-visible:outline-none active:scale-[0.97] transition-transform"
                          >
                            <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                              <ArtworkImage
                                src={track.artwork}
                                alt={track.title}
                                fallbackSeed={track.title}
                                className="w-full h-full"
                              />
                            </div>
                            <p
                              className={`text-[13.5px] font-semibold truncate ${
                                isCurrent
                                  ? 'text-[#FA2D48]'
                                  : 'text-zinc-950 dark:text-white'
                              }`}
                            >
                              {track.title}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                              {track.artist}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

              {/* Recommended Albums */}
              {recommendations?.recommendedAlbums &&
                recommendations.recommendedAlbums.length > 0 && (
                  <section aria-labelledby="home-recommended-albums">
                    <h2
                      id="home-recommended-albums"
                      className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5"
                    >
                      Recommended Albums
                    </h2>
                    <div className="grid grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-4 gap-3.5">
                      {recommendations.recommendedAlbums.slice(0, 6).map((album) => (
                        <button
                          key={album.id}
                          type="button"
                          onClick={() => handlePlayAlbum(album)}
                          className="group text-left focus-visible:outline-none active:scale-[0.97] transition-transform"
                        >
                          <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                            <ArtworkImage
                              src={album.artwork}
                              alt={album.title}
                              fallbackSeed={album.title}
                              className="w-full h-full"
                            />
                          </div>
                          <p className="text-[13.5px] font-semibold text-zinc-950 dark:text-white truncate">
                            {album.title}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {album.artist}
                          </p>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

              {/* Learned Taste Profile Summary */}
              {(tasteSummary.topArtists.length > 0 || tasteSummary.topGenres.length > 0) && (
                <section
                  aria-labelledby="home-taste-profile"
                  className="rounded-[24px] p-4 border border-black/6 dark:border-white/8 bg-white/80 dark:bg-zinc-900/75 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      id="home-taste-profile"
                      className="text-[16px] font-bold tracking-tight text-zinc-950 dark:text-white flex items-center gap-1.5"
                    >
                      <Sparkles size={14} className="text-[#FA2D48]" />
                      <span>Your Taste Profile</span>
                    </h2>
                  </div>

                  {tasteSummary.topArtists.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        Top Artists
                      </p>
                      <div className="space-y-2.5">
                        {tasteSummary.topArtists.slice(0, 4).map((artist) => {
                          const pct = Math.max(
                            16,
                            Math.round((artist.score / maxArtistScore) * 100)
                          );
                          return (
                            <button
                              key={artist.name}
                              type="button"
                              onClick={() =>
                                onNavigate({
                                  type: 'genre',
                                  name: artist.name,
                                  query: artist.name,
                                })
                              }
                              className="w-full text-left group"
                            >
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="font-semibold text-zinc-900 dark:text-white group-hover:text-[#FA2D48] transition-colors truncate">
                                  {artist.name}
                                </span>
                                <ChevronRight size={13} className="text-zinc-400 shrink-0" />
                              </div>
                              <div className="h-1.5 rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#FA2D48] transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {tasteSummary.topGenres.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        Top Genres
                      </p>
                      <div className="space-y-2.5">
                        {tasteSummary.topGenres.slice(0, 3).map((genre) => {
                          const pct = Math.max(
                            18,
                            Math.round((genre.score / maxGenreScore) * 100)
                          );
                          return (
                            <button
                              key={genre.name}
                              type="button"
                              onClick={() =>
                                onNavigate({
                                  type: 'genre',
                                  name: genre.name,
                                  query: genre.name,
                                })
                              }
                              className="w-full text-left group"
                            >
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-[#FA2D48] transition-colors truncate">
                                  {genre.name}
                                </span>
                                <ChevronRight size={13} className="text-zinc-400 shrink-0" />
                              </div>
                              <div className="h-1.5 rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-zinc-900/75 dark:bg-white/75 transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {/* Section 2: Recently Played */}
          {recentlyPlayed.length > 0 && (
            <section aria-labelledby="home-recently-played">
              <div className="flex items-center justify-between mb-3.5">
                <h2
                  id="home-recently-played"
                  className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white"
                >
                  Recently Played
                </h2>
              </div>
              <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                {recentlyPlayed.slice(0, 12).map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => handlePlayTrackFromList(track, recentlyPlayed)}
                    className="group w-[142px] shrink-0 text-left focus-visible:outline-none active:scale-[0.97] transition-transform"
                  >
                    <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                      <ArtworkImage
                        src={track.artwork}
                        alt={track.title}
                        fallbackSeed={track.title}
                        className="w-full h-full"
                      />
                    </div>
                    <p className="text-[13.5px] font-semibold text-zinc-950 dark:text-white truncate">
                      {track.title}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {track.artist}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Section 3: Full-Length Direct Hi-Fi Streams */}
          {feed.audiusTrending.length > 0 && (
            <section aria-labelledby="home-hifi-direct">
              <div className="mb-3.5">
                <h2
                  id="home-hifi-direct"
                  className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white"
                >
                  Hi-Fi Direct Spotlight
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Full-length direct streams from independent artists
                </p>
              </div>
              <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                {feed.audiusTrending.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => handlePlayTrackFromList(track, feed.audiusTrending)}
                    className="group w-[142px] shrink-0 text-left focus-visible:outline-none active:scale-[0.97] transition-transform"
                  >
                    <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                      <ArtworkImage
                        src={track.artwork}
                        alt={track.title}
                        fallbackSeed={track.title}
                        className="w-full h-full"
                      />
                    </div>
                    <p className="text-[13.5px] font-semibold text-zinc-950 dark:text-white truncate">
                      {track.title}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {track.artist}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Section 4: Top Albums */}
          <section aria-labelledby="home-top-albums">
            <h2
              id="home-top-albums"
              className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5"
            >
              Top Albums
            </h2>

            <div className="grid grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-5 gap-3.5">
              {feed.topAlbums.slice(0, 10).map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => handlePlayAlbum(album)}
                  className="group text-left focus-visible:outline-none active:scale-[0.97] transition-transform"
                >
                  <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                    <ArtworkImage
                      src={album.artwork}
                      alt={album.title}
                      fallbackSeed={album.title}
                      className="w-full h-full"
                    />
                  </div>
                  <p className="text-[13.5px] font-semibold text-zinc-950 dark:text-white truncate">
                    {album.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {album.artist}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* Section 5: Curated Stations & Moods */}
          <section aria-labelledby="home-moods">
            <h2
              id="home-moods"
              className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5"
            >
              Curated Mixes
            </h2>
            <div className="grid grid-cols-1 @xl:grid-cols-2 @3xl:grid-cols-3 gap-3">
              {feed.featuredMoods.map((mood) => (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() =>
                    onNavigate({
                      type: 'genre',
                      name: mood.title,
                      query: mood.query,
                      genreId: mood.genreId,
                    })
                  }
                  className="group relative overflow-hidden rounded-2xl p-4 text-left transition-transform duration-200 active:scale-[0.98] apple-spring border border-black/6 dark:border-white/8 bg-white/80 dark:bg-zinc-900/75"
                >
                  <div
                    aria-hidden="true"
                    className="absolute -right-8 -top-8 w-28 h-28 rounded-full blur-3xl opacity-35"
                    style={{ backgroundColor: mood.accent }}
                  />
                  <div className="relative flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-bold text-zinc-950 dark:text-white">
                        {mood.title}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {mood.subtitle}
                      </p>
                    </div>
                    <ChevronRight size={17} className="text-zinc-400" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
