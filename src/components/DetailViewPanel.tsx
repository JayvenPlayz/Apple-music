import { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  AudioLines,
  Check,
  ChevronLeft,
  ListMusic,
  Loader2,
  Pin,
  Play,
  Plus,
  Shuffle,
  Star,
  Trash2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { fetchAlbumDetail, fetchArtistDetail, fetchGenreChart, searchCatalog } from '../lib/api';
import { extractPaletteFromImage } from '../lib/colorExtractor';
import { formatBytes } from '../lib/downloads';
import type { AmbientPalette } from '../lib/colorExtractor';
import type { AlbumDetail, AlbumSummary, ArtistDetail, DetailView, Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';
import { DownloadButton } from './DownloadButton';
import { TrackRow } from './TrackRow';

interface DetailViewPanelProps {
  view: NonNullable<DetailView>;
  onBack: () => void;
  onNavigate: (view: DetailView) => void;
  onAddToPlaylist: (track: Track) => void;
}

export function DetailViewPanel({
  view,
  onBack,
  onNavigate,
  onAddToPlaylist,
}: DetailViewPanelProps) {
  const {
    playTrack,
    playAlbumNow,
    likedTracks,
    playlists,
    downloadedTracks,
    totalDownloadBytes,
    clearDownloads,
    isAlbumSaved,
    toggleSaveAlbum,
    isPinned,
    togglePinAlbum,
    togglePinPlaylist,
    removeTrackFromPlaylist,
  } = usePlayer();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [albumDetail, setAlbumDetail] = useState<AlbumDetail | null>(null);
  const [artistDetail, setArtistDetail] = useState<ArtistDetail | null>(null);
  const [genreTracks, setGenreTracks] = useState<Track[]>([]);
  const [genreAlbums, setGenreAlbums] = useState<AlbumSummary[]>([]);
  const [heroPalette, setHeroPalette] = useState<AmbientPalette | null>(null);
  const [showAllArtistTracks, setShowAllArtistTracks] = useState(false);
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

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setShowAllArtistTracks(false);

    if (view.type === 'album') {
      setLoading(true);
      setAlbumDetail(null);
      fetchAlbumDetail(view.albumId)
        .then((d) => {
          if (!cancelled) setAlbumDetail(d);
        })
        .catch(() => {
          if (!cancelled) setError('Could not load this album right now.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else if (view.type === 'artist') {
      setLoading(true);
      setArtistDetail(null);
      fetchArtistDetail(view.artistId)
        .then((d) => {
          if (!cancelled) setArtistDetail(d);
        })
        .catch(() => {
          if (!cancelled) setError('Could not load artist details.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else if (view.type === 'genre') {
      setLoading(true);
      setGenreTracks([]);
      setGenreAlbums([]);
      if (view.genreId) {
        fetchGenreChart(view.genreId)
          .then((res) => {
            if (!cancelled) {
              setGenreTracks(res.songs);
              setGenreAlbums(res.albums);
            }
          })
          .catch(() => {
            if (!cancelled) setError('Could not load Apple Music genre chart.');
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
      } else {
        searchCatalog(view.query)
          .then((res) => {
            if (!cancelled) {
              setGenreTracks(res.songs);
              setGenreAlbums(res.albums);
            }
          })
          .catch(() => {
            if (!cancelled) setError('Could not load mix tracks.');
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
      }
    } else {
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [view]);

  const playShuffled = (tracks: Track[]) => {
    if (tracks.length === 0) return;
    const shuffled = [...tracks].sort(() => Math.random() - 0.5);
    playTrack(shuffled[0], shuffled, 0);
  };

  // Resolve header metadata for each detail type
  let title = '';
  let subtitle = '';
  let metaLine = '';
  let artwork = '';
  let tracks: Track[] = [];
  let isSaved = false;

  if (view.type === 'album') {
    const src = albumDetail || view.seed;
    title = src?.title || 'Album';
    subtitle = src?.artist || '';
    const year = src?.releaseDate?.slice(0, 4);
    metaLine = [src?.genre, year, albumDetail ? `${albumDetail.tracks.length} songs` : '']
      .filter(Boolean)
      .join(' · ');
    artwork = src?.artwork || '';
    tracks = albumDetail?.tracks || [];
    isSaved = isAlbumSaved(view.albumId);
  } else if (view.type === 'artist') {
    title = artistDetail?.name || view.name;
    subtitle = artistDetail?.genre ? `Artist · ${artistDetail.genre}` : 'Artist';
    metaLine = artistDetail
      ? [
          `${artistDetail.topTracks.length} Songs`,
          artistDetail.albums.length > 0 ? `${artistDetail.albums.length} Releases` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : '';
    artwork = artistDetail?.artwork || view.artwork || '';
    tracks = artistDetail?.topTracks || [];
  } else if (view.type === 'genre') {
    title = view.name;
    subtitle = view.genreId ? 'Apple Music Chart' : 'Curated Collection';
    metaLine = genreTracks.length ? `${genreTracks.length} songs` : '';
    artwork = genreTracks[0]?.artwork || genreAlbums[0]?.artwork || '';
    tracks = genreTracks;
  } else if (view.type === 'liked') {
    title = 'Favorite Songs';
    subtitle = 'Your Library';
    metaLine = `${likedTracks.length} ${likedTracks.length === 1 ? 'song' : 'songs'}`;
    artwork = likedTracks[0]?.artwork || '';
    tracks = likedTracks;
  } else if (view.type === 'playlist') {
    const pl = playlists.find((p) => p.id === view.playlistId);
    title = pl?.name || 'Playlist';
    subtitle = pl?.description || 'Personal Playlist';
    metaLine = pl ? `${pl.tracks.length} ${pl.tracks.length === 1 ? 'song' : 'songs'}` : '';
    artwork = pl?.tracks[0]?.artwork || '';
    tracks = pl?.tracks || [];
  } else if (view.type === 'downloaded') {
    title = 'Downloaded';
    subtitle = 'Offline Library';
    metaLine = [
      `${downloadedTracks.length} ${downloadedTracks.length === 1 ? 'song' : 'songs'}`,
      downloadedTracks.length > 0 ? formatBytes(totalDownloadBytes) : '',
    ]
      .filter(Boolean)
      .join(' · ');
    artwork = downloadedTracks[0]?.track.artwork || '';
    tracks = downloadedTracks.map((d) => d.track);
  }

  useEffect(() => {
    let cancelled = false;
    if (!artwork) {
      setHeroPalette(null);
      return;
    }
    extractPaletteFromImage(artwork, title).then((pal) => {
      if (!cancelled) setHeroPalette(pal);
    });
    return () => {
      cancelled = true;
    };
  }, [artwork, title]);

  return (
    <div className="relative space-y-6 pb-8">
      {/* Subtle Apple Music Artwork-Tinted Top Ambient Wash */}
      {heroPalette && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -inset-x-4 h-[360px] opacity-35 dark:opacity-45 blur-3xl transition-colors duration-700"
          style={{
            background: `radial-gradient(ellipse 85% 75% at 50% 25%, ${heroPalette.primary} 0%, transparent 72%)`,
          }}
        />
      )}

      {/* Back navigation bar */}
      <div className="relative z-10 flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 px-3 py-1.5 -ml-2 rounded-full text-sm font-semibold text-[#FA2D48] hover:bg-[#FA2D48]/10 transition-colors"
        >
          <ChevronLeft size={19} />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-1.5">
          {view.type === 'album' && (albumDetail || view.seed) && (
            <>
              <button
                type="button"
                onClick={() => togglePinAlbum((albumDetail || view.seed)!)}
                aria-label={isPinned('album', view.albumId) ? 'Unpin album' : 'Pin album'}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  isPinned('album', view.albumId)
                    ? 'bg-[#FA2D48] text-white'
                    : 'bg-zinc-200/75 dark:bg-zinc-900 text-[#FA2D48]'
                }`}
              >
                <Pin size={13} className={isPinned('album', view.albumId) ? 'fill-white' : ''} />
              </button>
              <DownloadButton tracks={tracks} />
              <button
                type="button"
                onClick={() => toggleSaveAlbum((albumDetail || view.seed)!)}
                className={`h-8 px-3 rounded-full text-xs font-semibold transition-all flex items-center gap-1 ${
                  isSaved
                    ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-950 dark:text-white'
                    : 'bg-zinc-200/75 dark:bg-zinc-900 text-[#FA2D48]'
                }`}
              >
                {isSaved ? <Check size={14} className="text-[#FA2D48]" /> : <Plus size={14} />}
                <span>{isSaved ? 'Added' : 'Add'}</span>
              </button>
            </>
          )}
          {view.type === 'playlist' && (
            <>
              <button
                type="button"
                onClick={() => togglePinPlaylist(view.playlistId)}
                aria-label={isPinned('playlist', view.playlistId) ? 'Unpin playlist' : 'Pin playlist'}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  isPinned('playlist', view.playlistId)
                    ? 'bg-[#FA2D48] text-white'
                    : 'bg-zinc-200/75 dark:bg-zinc-900 text-[#FA2D48]'
                }`}
              >
                <Pin size={13} className={isPinned('playlist', view.playlistId) ? 'fill-white' : ''} />
              </button>
              <DownloadButton tracks={tracks} />
            </>
          )}
          {view.type === 'liked' && tracks.length > 0 && <DownloadButton tracks={tracks} />}
          {view.type === 'downloaded' && downloadedTracks.length > 0 && (
            <button
              type="button"
              onClick={() => clearDownloads()}
              className="h-8 px-3 rounded-full text-xs font-semibold bg-zinc-200/75 dark:bg-zinc-900 text-[#FA2D48] hover:opacity-90 flex items-center gap-1"
            >
              <Trash2 size={13} />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* Apple Music iPhone Centered Hero (circular portrait for Artist views) */}
      <div className="relative z-10 flex flex-col @2xl:flex-row items-center @2xl:items-end gap-5">
        <div
          className={`relative w-52 h-52 overflow-hidden shrink-0 shadow-2xl shadow-black/25 dark:shadow-black/65 ${
            view.type === 'artist' ? 'rounded-full' : 'rounded-[26px]'
          }`}
        >
          {view.type === 'liked' && !artwork ? (
            <div className="w-full h-full bg-gradient-to-br from-[#FA2D48] via-rose-600 to-zinc-900 flex items-center justify-center text-white">
              <Star size={56} className="fill-white" />
            </div>
          ) : view.type === 'downloaded' && !artwork ? (
            <div className="w-full h-full bg-gradient-to-br from-[#FA2D48] via-rose-600 to-zinc-950 flex items-center justify-center text-white">
              <ArrowDownToLine size={54} />
            </div>
          ) : view.type === 'playlist' && !artwork ? (
            <div className="w-full h-full bg-gradient-to-br from-zinc-700 to-zinc-950 flex items-center justify-center text-white/80">
              <ListMusic size={50} />
            </div>
          ) : (
            <ArtworkImage
              src={artwork}
              alt={title}
              fallbackSeed={title}
              className="w-full h-full"
              iconSize={44}
            />
          )}
        </div>

        <div className="w-full flex-1 min-w-0 text-center @2xl:text-left space-y-1.5">
          <h1 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-tight">
            {title}
          </h1>

          {view.type === 'album' && albumDetail?.artistId ? (
            <button
              type="button"
              onClick={() =>
                onNavigate({
                  type: 'artist',
                  artistId: albumDetail.artistId!,
                  name: albumDetail.artist,
                  artwork: albumDetail.artwork,
                })
              }
              className="text-base font-semibold text-[#FA2D48] hover:underline"
            >
              {subtitle}
            </button>
          ) : (
            <p className="text-base font-semibold text-[#FA2D48]">{subtitle}</p>
          )}

          {(metaLine || view.type === 'album') && (
            <p className="inline-flex items-center justify-center @2xl:justify-start gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
              {metaLine && <span>{metaLine}</span>}
              {view.type === 'album' && (
                <>
                  {metaLine && <span aria-hidden="true">·</span>}
                  <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300 font-semibold">
                    <AudioLines size={12} strokeWidth={2.2} />
                    <span>Lossless</span>
                  </span>
                </>
              )}
            </p>
          )}

          {/* Apple Music iOS 2-Button Play & Shuffle Row */}
          <div className="grid grid-cols-2 @2xl:flex items-center gap-2.5 pt-3">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => tracks.length > 0 && playTrack(tracks[0], tracks, 0)}
              className="h-11 px-5 rounded-2xl bg-[#FA2D48] text-white text-sm font-semibold hover:bg-[#E0203B] active:scale-[0.97] disabled:opacity-40 transition-all apple-spring flex items-center justify-center gap-2 shadow-md shadow-[#FA2D48]/25"
            >
              <Play size={15} className="fill-white" />
              <span>Play</span>
            </button>

            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => playShuffled(tracks)}
              className="h-11 px-5 rounded-2xl bg-zinc-200/90 dark:bg-zinc-900 text-[#FA2D48] text-sm font-semibold active:scale-[0.97] disabled:opacity-40 transition-all apple-spring flex items-center justify-center gap-2"
            >
              <Shuffle size={15} />
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </div>

      {/* Loading / Error / Tracklist */}
      {loading && (
        <div className="space-y-2 animate-pulse">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-2xl bg-zinc-200 dark:bg-zinc-900" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl p-5 bg-zinc-200/70 dark:bg-zinc-900 text-xs text-zinc-600 dark:text-zinc-400">
          {error}
        </div>
      )}

      {!loading && !error && tracks.length === 0 && (
        <div className="rounded-3xl p-8 bg-white/75 dark:bg-zinc-900/60 text-center space-y-1.5">
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">No tracks yet</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {view.type === 'liked'
              ? 'Tap the star on any song to build your Favorite Songs collection.'
              : view.type === 'downloaded'
                ? 'Open the menu on any song or album to save audio and synced lyrics for offline listening.'
                : 'Use the menu on any track to add songs to this playlist.'}
          </p>
        </div>
      )}

      {!loading && tracks.length > 0 && (() => {
        const visibleTracks =
          view.type === 'artist' && !showAllArtistTracks ? tracks.slice(0, 6) : tracks;
        return (
          <section className="relative z-10 space-y-1">
            {view.type === 'artist' && (
              <div className="flex items-center justify-between pb-1.5">
                <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
                  Top Songs
                </h2>
                {tracks.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllArtistTracks((v) => !v)}
                    className="text-xs font-semibold text-[#FA2D48] hover:opacity-80"
                  >
                    {showAllArtistTracks ? 'Show Less' : `See All (${tracks.length})`}
                  </button>
                )}
              </div>
            )}
            <div className="divide-y divide-black/5 dark:divide-white/6 border-t border-black/6 dark:border-white/8 pt-1">
              {visibleTracks.map((track, idx) => (
                <TrackRow
                  key={`${track.id}-${idx}`}
                  track={track}
                  index={view.type === 'album' ? (track.trackNumber ? track.trackNumber - 1 : idx) : idx}
                  showArtwork={view.type !== 'album'}
                  onPlay={() => playTrack(track, tracks, idx)}
                  onAddToPlaylist={onAddToPlaylist}
                  onNavigate={onNavigate}
                  onRemoveFromPlaylist={
                    view.type === 'playlist'
                      ? () => removeTrackFromPlaylist(view.playlistId, track.id)
                      : undefined
                  }
                />
              ))}
            </div>
          </section>
        );
      })()}

      {/* Artist Discography: Full Albums & Singles/EPs */}
      {view.type === 'artist' && artistDetail && artistDetail.albums.length > 0 && (() => {
        const fullAlbums = artistDetail.albums.filter(
          (a) => !a.trackCount || a.trackCount > 6
        );
        const singles = artistDetail.albums.filter(
          (a) => a.trackCount && a.trackCount <= 6
        );
        const renderAlbumShelf = (heading: string, list: AlbumSummary[]) => (
          <section className="relative z-10 pt-2">
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5">
              {heading}
            </h2>
            <div className="grid grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-5 gap-3.5">
              {list.map((album) => (
                <div
                  key={album.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onNavigate({ type: 'album', albumId: album.id, seed: album })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onNavigate({ type: 'album', albumId: album.id, seed: album });
                    }
                  }}
                  className="group text-left cursor-pointer"
                >
                  <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/15 dark:shadow-black/45 mb-2">
                    <ArtworkImage
                      src={album.artwork}
                      alt={album.title}
                      className="w-full h-full"
                    />
                    <button
                      type="button"
                      onClick={(e) => void handleInstantPlayAlbum(e, album)}
                      aria-label={`Play ${album.title}`}
                      className="absolute right-2 bottom-2 w-8 h-8 rounded-full liquid-glass-dark-control text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
                    >
                      {loadingAlbumId === album.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Play size={13} className="fill-white ml-0.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-[13.5px] font-semibold text-zinc-950 dark:text-white truncate">
                    {album.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                    {[
                      album.releaseDate?.slice(0, 4),
                      album.trackCount ? `${album.trackCount} songs` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Album'}
                  </p>
                </div>
              ))}
            </div>
          </section>
        );
        return (
          <>
            {fullAlbums.length > 0 && renderAlbumShelf('Albums', fullAlbums)}
            {singles.length > 0 && renderAlbumShelf('Singles & EPs', singles)}
          </>
        );
      })()}

      {/* Genre Top Albums Shelf */}
      {view.type === 'genre' && genreAlbums.length > 0 && (
        <section className="relative z-10 pt-2">
          <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5">
            Top Albums
          </h2>
          <div className="grid grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-5 gap-3.5">
            {genreAlbums.map((album) => (
              <div
                key={album.id}
                role="button"
                tabIndex={0}
                onClick={() => onNavigate({ type: 'album', albumId: album.id, seed: album })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onNavigate({ type: 'album', albumId: album.id, seed: album });
                  }
                }}
                className="group text-left cursor-pointer"
              >
                <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/15 dark:shadow-black/45 mb-2">
                  <ArtworkImage
                    src={album.artwork}
                    alt={album.title}
                    className="w-full h-full"
                  />
                  <button
                    type="button"
                    onClick={(e) => void handleInstantPlayAlbum(e, album)}
                    aria-label={`Play ${album.title}`}
                    className="absolute right-2 bottom-2 w-8 h-8 rounded-full liquid-glass-dark-control text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
                  >
                    {loadingAlbumId === album.id ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Play size={13} className="fill-white ml-0.5" />
                    )}
                  </button>
                </div>
                <p className="text-[13.5px] font-semibold text-zinc-950 dark:text-white truncate">
                  {album.title}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
                  {album.artist}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {view.type === 'album' && albumDetail && (
        <footer className="relative z-10 pt-3 border-t border-black/6 dark:border-white/8 space-y-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
          {albumDetail.releaseDate && (
            <p className="font-medium">
              {(() => {
                const d = new Date(albumDetail.releaseDate);
                return Number.isNaN(d.getTime())
                  ? albumDetail.releaseDate
                  : d.toLocaleDateString('en-US', {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    });
              })()}
            </p>
          )}
          {albumDetail.tracks.length > 0 && (
            <p className="tabular-nums">
              {(() => {
                const totalSec = albumDetail.tracks.reduce(
                  (sum, t) => sum + (Number.isFinite(t.duration) ? t.duration : 0),
                  0
                );
                const mins = Math.max(1, Math.round(totalSec / 60));
                const hrs = Math.floor(mins / 60);
                const remMins = mins % 60;
                const runtime =
                  hrs > 0
                    ? `${hrs} ${hrs === 1 ? 'hour' : 'hours'}, ${remMins} ${remMins === 1 ? 'minute' : 'minutes'}`
                    : `${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
                return `${albumDetail.tracks.length} ${albumDetail.tracks.length === 1 ? 'song' : 'songs'}, ${runtime}`;
              })()}
            </p>
          )}
          {albumDetail.copyright && (
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 pt-0.5">
              {albumDetail.copyright}
            </p>
          )}
        </footer>
      )}
    </div>
  );
}
