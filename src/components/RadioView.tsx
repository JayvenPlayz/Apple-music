import { useEffect, useState } from 'react';
import { Pause, Play, Radio as RadioIcon } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { fetchRadioStations } from '../lib/api';
import type { RadioStation } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

const RADIO_TAGS = [
  { id: '', label: 'Featured' },
  { id: 'pop', label: 'Pop' },
  { id: 'hiphop', label: 'Hip-Hop' },
  { id: 'electronic', label: 'Electronic' },
  { id: 'jazz', label: 'Jazz' },
  { id: 'lofi', label: 'Lo-Fi' },
  { id: 'chill', label: 'Chill' },
  { id: 'classical', label: 'Classical' },
];

export function RadioView() {
  const { currentTrack, isPlaying, playRadioStation, togglePlayPause } = usePlayer();
  const [selectedTag, setSelectedTag] = useState('');
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchRadioStations(selectedTag || undefined)
      .then((res) => {
        if (!cancelled) setStations(res.stations);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load live stations right now.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTag]);

  const handleStationClick = (station: RadioStation) => {
    if (currentTrack?.id === `radio-${station.id}`) {
      togglePlayPause();
    } else {
      playRadioStation(station);
    }
  };

  const featuredOne = stations[0];
  const featuredTwo = stations[1];

  return (
    <div className="space-y-8 pb-6">
      <div className="pt-1">
        <h1 className="text-[32px] font-extrabold tracking-tight text-zinc-950 dark:text-white">
          Radio
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          Live 24/7 global stations streaming straight to your player
        </p>
      </div>

      {/* Flagship Studio Live Cards */}
      <section
        aria-label="Featured Broadcasts"
        className="flex @2xl:grid @2xl:grid-cols-2 gap-3.5 overflow-x-auto no-scrollbar -mx-4 px-4 @2xl:mx-0 @2xl:px-0 snap-x snap-mandatory"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => featuredOne && handleStationClick(featuredOne)}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && featuredOne) {
              e.preventDefault();
              handleStationClick(featuredOne);
            }
          }}
          className="group relative w-[308px] @2xl:w-auto shrink-0 snap-start aspect-[16/10] rounded-[24px] overflow-hidden cursor-pointer shadow-lg shadow-black/20 dark:shadow-black/50 active:scale-[0.98] transition-transform"
        >
          <img
            src="/src/assets/images/radio_live_studio_1797607343229.jpg"
            alt="Sonora Live 1 Broadcast Studio"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15 p-5 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/90">
              <RadioIcon size={13} className="text-[#FA2D48]" />
              <span>Live Broadcast</span>
              {featuredOne?.bitrate ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{featuredOne.bitrate} kbps</span>
                </>
              ) : null}
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xl font-extrabold text-white tracking-tight truncate">
                  {featuredOne?.name || 'Sonora Hits 1'}
                </p>
                <p className="text-xs text-white/80 truncate mt-0.5">
                  {featuredOne?.subtitle || 'Non-stop global chart hits and live sets'}
                </p>
              </div>
              <span className="w-10 h-10 rounded-full liquid-glass-dark-control text-white flex items-center justify-center shrink-0">
                {featuredOne && currentTrack?.id === `radio-${featuredOne.id}` && isPlaying ? (
                  <Pause size={17} className="fill-white" />
                ) : (
                  <Play size={17} className="fill-white ml-0.5" />
                )}
              </span>
            </div>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => featuredTwo && handleStationClick(featuredTwo)}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && featuredTwo) {
              e.preventDefault();
              handleStationClick(featuredTwo);
            }
          }}
          className="group relative w-[308px] @2xl:w-auto shrink-0 snap-start aspect-[16/10] rounded-[24px] overflow-hidden cursor-pointer shadow-lg shadow-black/20 dark:shadow-black/50 active:scale-[0.98] transition-transform"
        >
          <img
            src="/src/assets/images/radio_chill_horizon_1797607346061.jpg"
            alt="Sonora Chill Horizon Radio"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15 p-5 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/90">
              <RadioIcon size={13} className="text-amber-300" />
              <span>Worldwide FM</span>
              {featuredTwo?.country ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{featuredTwo.country}</span>
                </>
              ) : null}
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xl font-extrabold text-white tracking-tight truncate">
                  {featuredTwo?.name || 'Sonora Chill'}
                </p>
                <p className="text-xs text-white/80 truncate mt-0.5">
                  {featuredTwo?.subtitle || 'Curated calm, ambient grooves, and evening vibes'}
                </p>
              </div>
              <span className="w-10 h-10 rounded-full liquid-glass-dark-control text-white flex items-center justify-center shrink-0">
                {featuredTwo && currentTrack?.id === `radio-${featuredTwo.id}` && isPlaying ? (
                  <Pause size={17} className="fill-white" />
                ) : (
                  <Play size={17} className="fill-white ml-0.5" />
                )}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Station Filter Bar */}
      <section aria-labelledby="radio-stations-heading" className="space-y-3.5">
        <div className="space-y-2.5">
          <h2
            id="radio-stations-heading"
            className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white"
          >
            Live Stations
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 py-0.5">
            {RADIO_TAGS.map((tag) => {
              const active = selectedTag === tag.id;
              return (
                <button
                  key={tag.id || 'all'}
                  type="button"
                  onClick={() => setSelectedTag(tag.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#FA2D48] text-white'
                      : 'bg-zinc-200/80 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400 py-6">{error}</p>
        )}

        {loading ? (
          <div className="space-y-2.5 animate-pulse">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-[72px] rounded-2xl bg-zinc-200 dark:bg-zinc-900" />
            ))}
          </div>
        ) : stations.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-8">
            No HTTPS stations found for this category right now. Try another genre above.
          </p>
        ) : (
          <div className="grid grid-cols-1 @2xl:grid-cols-2 @4xl:grid-cols-3 gap-2.5">
            {stations.map((station) => {
              const isCurrent = currentTrack?.id === `radio-${station.id}`;
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => handleStationClick(station)}
                  className={`group flex items-center gap-3 p-2.5 rounded-2xl text-left transition-all border ${
                    isCurrent
                      ? 'border-[#FA2D48]/40 bg-[#FA2D48]/10'
                      : 'border-black/5 dark:border-white/8 bg-white/75 dark:bg-zinc-900/65 active:scale-[0.98]'
                  }`}
                >
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 shadow-sm">
                    <ArtworkImage
                      src={station.artwork}
                      alt={station.name}
                      fallbackSeed={station.name}
                      className="w-full h-full"
                      iconSize={18}
                    />
                    <div
                      className={`absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity ${
                        isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {isCurrent && isPlaying ? (
                        <Pause size={16} className="text-white fill-white" />
                      ) : (
                        <Play size={16} className="text-white fill-white ml-0.5" />
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isCurrent ? 'text-[#FA2D48]' : 'text-zinc-950 dark:text-white'
                      }`}
                    >
                      {station.name}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {station.subtitle}
                    </p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5 tabular-nums">
                      {station.country} · {station.bitrate || 128} kbps
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
