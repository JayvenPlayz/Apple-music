import { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import type { DetailView, HomeFeedData, Track } from '../types/music';
import { TrackRow } from './TrackRow';

interface NewViewProps {
  feed: HomeFeedData | null;
  loading: boolean;
  onNavigate: (view: DetailView) => void;
  onAddToPlaylist: (track: Track) => void;
}

const EDITORIAL_FEATURES = [
  {
    id: 'ed-spatial',
    kicker: 'Spatial Audio Spotlight',
    title: 'Pure Clarity & Depth',
    subtitle: 'Chart-topping Pop, R&B, and atmospheric studio masters.',
    image: '/src/assets/images/editorial_spatial_spotlight_1797607342680.jpg',
    query: 'The Weeknd Billie Eilish SZA',
  },
  {
    id: 'ed-midnight',
    kicker: 'Editorial Playlist',
    title: 'Midnight Electronic',
    subtitle: 'After-hours house, kinetic synthwave, and late-night club cuts.',
    image: '/src/assets/images/editorial_midnight_electronic_1797607344514.jpg',
    query: 'Fred again Disclosure Daft Punk',
  },
];

const GENRES = [
  { name: 'Pop', genreId: '14', query: 'Pop Hits 2026', gradient: 'from-rose-500 to-pink-700' },
  { name: 'Hip-Hop', genreId: '18', query: 'Hip Hop Rap Hits', gradient: 'from-amber-500 to-orange-700' },
  { name: 'R&B / Soul', genreId: '15', query: 'R&B Soul Frank Ocean SZA', gradient: 'from-fuchsia-600 to-purple-800' },
  { name: 'Electronic', genreId: '7', query: 'Electronic House Dance', gradient: 'from-indigo-500 to-blue-800' },
  { name: 'Alternative', genreId: '20', query: 'Indie Alternative Rock', gradient: 'from-emerald-500 to-teal-800' },
  { name: 'Jazz', genreId: '11', query: 'Contemporary Jazz Instrumental', gradient: 'from-sky-500 to-cyan-800' },
  { name: 'Classical', genreId: '5', query: 'Classical Piano Orchestra', gradient: 'from-stone-500 to-zinc-800' },
  { name: 'K-Pop', genreId: '51', query: 'K-Pop Top Hits', gradient: 'from-violet-500 to-slate-800' },
];

export function NewView({ feed, loading, onNavigate, onAddToPlaylist }: NewViewProps) {
  const { playTrack, playQueryNow } = usePlayer();
  const [loadingEditorialId, setLoadingEditorialId] = useState<string | null>(null);

  const handlePlayEditorial = async (e: React.MouseEvent, item: (typeof EDITORIAL_FEATURES)[number]) => {
    e.stopPropagation();
    setLoadingEditorialId(item.id);
    try {
      await playQueryNow(item.query);
    } finally {
      setLoadingEditorialId((prev) => (prev === item.id ? null : prev));
    }
  };

  return (
    <div className="space-y-8 pb-6">
      <div className="pt-1">
        <h1 className="text-[32px] font-extrabold tracking-tight text-zinc-950 dark:text-white">
          New
        </h1>
      </div>

      {/* Editorial Hero Showcase */}
      <section aria-label="Editorial Spotlights">
        <div className="flex @2xl:grid @2xl:grid-cols-2 gap-4 overflow-x-auto no-scrollbar -mx-4 px-4 @2xl:mx-0 @2xl:px-0 snap-x snap-mandatory">
          {EDITORIAL_FEATURES.map((item) => (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => onNavigate({ type: 'genre', name: item.title, query: item.query })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigate({ type: 'genre', name: item.title, query: item.query });
                }
              }}
              className="group w-[312px] @2xl:w-auto shrink-0 snap-start text-left cursor-pointer focus-visible:outline-none active:scale-[0.98] transition-transform"
            >
              <div className="mb-2">
                <p className="text-[11px] font-semibold text-[#FA2D48]">{item.kicker}</p>
                <p className="text-lg font-bold text-zinc-950 dark:text-white leading-snug">
                  {item.title}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{item.subtitle}</p>
              </div>
              <div className="relative aspect-[16/9] rounded-[24px] overflow-hidden shadow-lg shadow-black/15 dark:shadow-black/50">
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <button
                  type="button"
                  onClick={(e) => void handlePlayEditorial(e, item)}
                  aria-label={`Play ${item.title}`}
                  className="absolute right-3.5 bottom-3.5 w-10 h-10 rounded-full liquid-glass-dark-control text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
                >
                  {loadingEditorialId === item.id ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Play size={16} className="fill-white ml-0.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Top Charts: Top Songs */}
      <section aria-labelledby="new-top-songs">
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h2
              id="new-top-songs"
              className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white"
            >
              Top Songs
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Live Apple Music Chart
            </p>
          </div>
          {feed && feed.topSongs.length > 0 && (
            <button
              type="button"
              onClick={() => playTrack(feed.topSongs[0], feed.topSongs, 0)}
              className="px-3.5 py-2 rounded-full bg-[#FA2D48] text-white text-xs font-semibold hover:bg-[#E0203B] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play size={12} className="fill-white" />
              <span>Play All</span>
            </button>
          )}
        </div>

        {loading && !feed ? (
          <div className="space-y-2 animate-pulse">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-2xl bg-zinc-200 dark:bg-zinc-900" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-x-5 gap-y-0.5">
            {(feed?.topSongs || []).slice(0, 18).map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                rank={idx + 1}
                onPlay={() => playTrack(track, feed?.topSongs || [track], idx)}
                onAddToPlaylist={onAddToPlaylist}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
      </section>

      {/* Browse by Genre */}
      <section aria-labelledby="new-browse-genres">
        <h2
          id="new-browse-genres"
          className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5"
        >
          Browse by Genre
        </h2>
        <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-3">
          {GENRES.map((genre) => (
            <button
              key={genre.name}
              type="button"
              onClick={() =>
                onNavigate({
                  type: 'genre',
                  name: genre.name,
                  query: genre.query,
                  genreId: genre.genreId,
                })
              }
              className={`relative h-[104px] rounded-2xl p-3.5 flex items-end text-left overflow-hidden bg-gradient-to-br ${genre.gradient} text-white shadow-md active:scale-[0.97] transition-transform apple-spring`}
            >
              <div
                aria-hidden="true"
                className="absolute -right-6 -top-6 w-20 h-20 rounded-full bg-white/15 blur-xl"
              />
              <span className="relative text-[15.5px] font-bold tracking-tight leading-tight">
                {genre.name}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
