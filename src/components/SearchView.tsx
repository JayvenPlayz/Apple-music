import { useEffect, useState } from 'react';
import { ChevronRight, Clock, Loader2, Play } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { searchCatalog } from '../lib/api';
import type { AlbumSummary, ArtistSummary, DetailView, Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';
import { TrackRow } from './TrackRow';

interface SearchViewProps {
  initialQuery?: string;
  onQueryChange?: (q: string) => void;
  onNavigate: (view: DetailView) => void;
  onAddToPlaylist: (track: Track) => void;
}

type SearchFilter = 'all' | 'songs' | 'albums' | 'artists';

const DISCOVER_CATEGORIES = [
  { name: 'Pop', genreId: '14', query: 'Pop Hits 2026', gradient: 'from-rose-600 to-red-900' },
  { name: 'Hip-Hop', genreId: '18', query: 'Kendrick Lamar Drake Future', gradient: 'from-amber-600 to-orange-900' },
  { name: 'R&B / Soul', genreId: '15', query: 'Frank Ocean SZA Daniel Caesar', gradient: 'from-indigo-600 to-slate-900' },
  { name: 'Electronic', genreId: '7', query: 'Fred again Kaytranada Daft Punk', gradient: 'from-cyan-600 to-blue-900' },
  { name: 'Alternative', genreId: '20', query: 'Tame Impala Arctic Monkeys Clairo', gradient: 'from-emerald-600 to-teal-900' },
  { name: 'Jazz', genreId: '11', query: 'Laufey Miles Davis Chet Baker', gradient: 'from-violet-600 to-indigo-950' },
  { name: 'K-Pop', genreId: '51', query: 'K-Pop Hits', gradient: 'from-fuchsia-600 to-purple-900' },
  { name: 'Classical', genreId: '5', query: 'Classical Piano Orchestra', gradient: 'from-zinc-600 to-zinc-900' },
];

export function SearchView({
  initialQuery = '',
  onQueryChange,
  onNavigate,
  onAddToPlaylist,
}: SearchViewProps) {
  const { playTrack, playQueryNow, recentSearches, addRecentSearch, clearRecentSearches } = usePlayer();
  const query = initialQuery;
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [loading, setLoading] = useState(false);
  const [playingArtistId, setPlayingArtistId] = useState<string | null>(null);
  const [results, setResults] = useState<{
    songs: Track[];
    albums: AlbumSummary[];
    artists: ArtistSummary[];
    audiusTracks: Track[];
  }>({ songs: [], albums: [], artists: [], audiusTracks: [] });

  const handlePlayArtistTop = async (e: React.MouseEvent, artist: ArtistSummary) => {
    e.stopPropagation();
    setPlayingArtistId(artist.id);
    try {
      await playQueryNow(artist.name);
    } finally {
      setPlayingArtistId((prev) => (prev === artist.id ? null : prev));
    }
  };

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ songs: [], albums: [], artists: [], audiusTracks: [] });
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    let recentTimer: number | null = null;

    const timer = window.setTimeout(() => {
      searchCatalog(trimmed, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setResults(res);
          const count =
            res.songs.length + res.albums.length + res.artists.length + res.audiusTracks.length;
          if (trimmed.length >= 2 && count > 0) {
            recentTimer = window.setTimeout(() => {
              if (!controller.signal.aborted) addRecentSearch(trimmed);
            }, 900);
          }
        })
        .catch((err) => {
          if (err?.name !== 'AbortError' && !controller.signal.aborted) {
            setResults({ songs: [], albums: [], artists: [], audiusTracks: [] });
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 240);

    return () => {
      window.clearTimeout(timer);
      if (recentTimer !== null) window.clearTimeout(recentTimer);
      controller.abort();
    };
  }, [query, addRecentSearch]);

  const handleInput = (val: string) => {
    onQueryChange?.(val);
  };

  const hasQuery = query.trim().length > 0;
  const totalCount =
    results.songs.length +
    results.albums.length +
    results.artists.length +
    results.audiusTracks.length;

  return (
    <div className="space-y-6 pb-6">
      <div className="pt-1 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-[32px] font-extrabold tracking-tight text-zinc-950 dark:text-white">
            Search
          </h1>
          {hasQuery && (
            <button
              type="button"
              onClick={() => handleInput('')}
              className="text-xs font-semibold text-[#FA2D48] hover:opacity-80"
            >
              Clear
            </button>
          )}
        </div>

        {/* Segmented Filter Control (bottom Liquid Glass pill acts as the iOS 26/27 search bar) */}
        {hasQuery && (
          <div className="flex items-center gap-1 p-1 rounded-full bg-zinc-200/75 dark:bg-zinc-900 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'Top Results' },
                { id: 'songs', label: 'Songs' },
                { id: 'albums', label: 'Albums' },
                { id: 'artists', label: 'Artists' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`flex-1 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  filter === tab.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Empty Search State */}
      {!hasQuery && (
        <div className="space-y-6">
          {recentSearches.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  Recent Searches
                </h2>
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="text-xs font-semibold text-[#FA2D48]"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleInput(term)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-200/75 dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    <Clock size={12} className="text-zinc-400" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white mb-3">
              Browse Categories
            </h2>
            <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-3">
              {DISCOVER_CATEGORIES.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() =>
                    onNavigate({
                      type: 'genre',
                      name: cat.name,
                      query: cat.query,
                      genreId: cat.genreId,
                    })
                  }
                  className={`relative h-[104px] rounded-2xl p-3.5 flex items-end text-left overflow-hidden bg-gradient-to-br ${cat.gradient} text-white shadow-md active:scale-[0.97] transition-transform apple-spring`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute -right-6 -top-6 w-20 h-20 rounded-full bg-white/15 blur-xl"
                  />
                  <span className="relative text-[15.5px] font-bold tracking-tight leading-tight">
                    {cat.name}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {hasQuery && loading && (
        <div className="space-y-2.5 animate-pulse">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-2xl bg-zinc-200 dark:bg-zinc-900" />
          ))}
        </div>
      )}

      {hasQuery && !loading && totalCount === 0 && (
        <div className="py-12 text-center space-y-1.5">
          <p className="text-base font-bold text-zinc-950 dark:text-white">No Results</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Try searching for another artist, song title, or album name.
          </p>
        </div>
      )}

      {hasQuery && !loading && totalCount > 0 && (
        <div className="space-y-7">
          {filter === 'all' && results.artists.length > 0 && (() => {
            const topArtist = results.artists[0];
            const otherArtists = results.artists.slice(1);
            return (
              <>
                <section>
                  <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white mb-2.5">
                    Top Result
                  </h2>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      onNavigate({
                        type: 'artist',
                        artistId: topArtist.id,
                        name: topArtist.name,
                        artwork: topArtist.artwork,
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onNavigate({
                          type: 'artist',
                          artistId: topArtist.id,
                          name: topArtist.name,
                          artwork: topArtist.artwork,
                        });
                      }
                    }}
                    className="flex items-center gap-3.5 p-3.5 rounded-[24px] border border-black/6 dark:border-white/8 bg-white/85 dark:bg-zinc-900/75 cursor-pointer active:scale-[0.98] transition-transform apple-spring"
                  >
                    <div className="w-16 h-16 rounded-full overflow-hidden shadow-md shrink-0">
                      <ArtworkImage
                        src={topArtist.artwork}
                        alt={topArtist.name}
                        fallbackSeed={topArtist.name}
                        className="w-full h-full"
                        iconSize={26}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[16px] font-bold text-zinc-950 dark:text-white truncate">
                        {topArtist.name}
                      </p>
                      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {topArtist.genre ? `Artist · ${topArtist.genre}` : 'Artist'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => void handlePlayArtistTop(e, topArtist)}
                      aria-label={`Play ${topArtist.name}`}
                      className="w-10 h-10 rounded-full bg-[#FA2D48] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#FA2D48]/25 hover:scale-105 active:scale-95 transition-transform"
                    >
                      {playingArtistId === topArtist.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Play size={16} className="fill-white ml-0.5" />
                      )}
                    </button>
                    <ChevronRight size={17} className="text-zinc-400 shrink-0" />
                  </div>
                </section>

                {otherArtists.length > 0 && (
                  <section>
                    <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white mb-3">
                      Related Artists
                    </h2>
                    <div className="flex gap-3.5 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
                      {otherArtists.map((artist) => (
                        <button
                          key={artist.id}
                          type="button"
                          onClick={() =>
                            onNavigate({
                              type: 'artist',
                              artistId: artist.id,
                              name: artist.name,
                              artwork: artist.artwork,
                            })
                          }
                          className="w-[92px] shrink-0 text-center group active:scale-95 transition-transform"
                        >
                          <div className="w-[92px] h-[92px] rounded-full overflow-hidden shadow-md shadow-black/15 dark:shadow-black/45 mb-2 mx-auto">
                            <ArtworkImage
                              src={artist.artwork}
                              alt={artist.name}
                              fallbackSeed={artist.name}
                              className="w-full h-full"
                              iconSize={28}
                            />
                          </div>
                          <p className="text-[12.5px] font-semibold text-zinc-950 dark:text-white truncate">
                            {artist.name}
                          </p>
                          {artist.genre && (
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                              {artist.genre}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            );
          })()}

          {filter === 'artists' && results.artists.length > 0 && (
            <section>
              <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white mb-3">
                Artists
              </h2>
              <div className="grid grid-cols-3 @xl:grid-cols-4 gap-4">
                {results.artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() =>
                      onNavigate({
                        type: 'artist',
                        artistId: artist.id,
                        name: artist.name,
                        artwork: artist.artwork,
                      })
                    }
                    className="text-center group active:scale-95 transition-transform"
                  >
                    <div className="aspect-square max-w-[104px] w-full rounded-full overflow-hidden shadow-md shadow-black/15 dark:shadow-black/45 mb-2 mx-auto">
                      <ArtworkImage
                        src={artist.artwork}
                        alt={artist.name}
                        fallbackSeed={artist.name}
                        className="w-full h-full"
                        iconSize={28}
                      />
                    </div>
                    <p className="text-[12.5px] font-semibold text-zinc-950 dark:text-white truncate">
                      {artist.name}
                    </p>
                    {artist.genre && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {artist.genre}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {(filter === 'all' || filter === 'songs') && results.songs.length > 0 && (
            <section>
              <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white mb-2.5">
                Songs
              </h2>
              <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-x-5 gap-y-0.5">
                {results.songs
                  .slice(0, filter === 'all' ? 12 : 20)
                  .map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      onPlay={() => playTrack(track, results.songs, idx)}
                      onAddToPlaylist={onAddToPlaylist}
                      onNavigate={onNavigate}
                    />
                  ))}
              </div>
            </section>
          )}

          {(filter === 'all' || filter === 'albums') && results.albums.length > 0 && (
            <section>
              <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white mb-3">
                Albums
              </h2>
              <div className="grid grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-5 gap-3.5">
                {results.albums.map((album) => (
                  <button
                    key={album.id}
                    type="button"
                    onClick={() => onNavigate({ type: 'album', albumId: album.id, seed: album })}
                    className="group text-left"
                  >
                    <div className="aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                      <ArtworkImage
                        src={album.artwork}
                        alt={album.title}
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
        </div>
      )}
    </div>
  );
}
