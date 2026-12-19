import { useState } from 'react';
import {
  ArrowDownToLine,
  ChevronRight,
  Disc3,
  ListMusic,
  Pin,
  Play,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatBytes } from '../lib/downloads';
import type { DetailView } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface LibraryViewProps {
  onNavigate: (view: DetailView) => void;
}

export function LibraryView({ onNavigate }: LibraryViewProps) {
  const {
    likedTracks,
    savedAlbums,
    playlists,
    recentlyPlayed,
    downloadedTracks,
    totalDownloadBytes,
    pinnedItems,
    togglePinTrack,
    togglePinAlbum,
    togglePinPlaylist,
    createPlaylist,
    deletePlaylist,
    playTrack,
  } = usePlayer();

  const [creating, setCreating] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [playlistDesc, setPlaylistDesc] = useState('');

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playlistName.trim()) return;
    const created = createPlaylist(playlistName, playlistDesc);
    setPlaylistName('');
    setPlaylistDesc('');
    setCreating(false);
    onNavigate({ type: 'playlist', playlistId: created.id });
  };

  return (
    <div className="space-y-8 pb-6">
      <div className="flex items-center justify-between pt-1">
        <h1 className="text-[32px] font-extrabold tracking-tight text-zinc-950 dark:text-white">
          Library
        </h1>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="px-3.5 py-2 rounded-full bg-[#FA2D48] text-white text-xs font-semibold hover:bg-[#E0203B] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <Plus size={14} />
          <span>New Playlist</span>
        </button>
      </div>

      {/* Inline New Playlist Form */}
      {creating && (
        <form
          onSubmit={handleCreatePlaylist}
          className="rounded-3xl p-4 liquid-glass-sheet space-y-3"
        >
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Create Playlist</h2>
          <input
            type="text"
            autoFocus
            value={playlistName}
            onChange={(e) => setPlaylistName(e.target.value)}
            placeholder="Playlist name (e.g. Late Night Drives)"
            maxLength={60}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 text-sm text-zinc-950 dark:text-white outline-none focus:ring-2 focus:ring-[#FA2D48]"
          />
          <input
            type="text"
            value={playlistDesc}
            onChange={(e) => setPlaylistDesc(e.target.value)}
            placeholder="Optional description"
            maxLength={140}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 text-sm text-zinc-950 dark:text-white outline-none focus:ring-2 focus:ring-[#FA2D48]"
          />
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-black/5 dark:bg-white/10 text-zinc-700 dark:text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full text-xs font-semibold bg-[#FA2D48] text-white hover:bg-[#E0203B]"
            >
              Create
            </button>
          </div>
        </form>
      )}

      {/* Apple Music iOS 26 Pins Grid */}
      {pinnedItems.length > 0 && (
        <section>
          <div className="flex items-center gap-1.5 mb-3">
            <Pin size={14} className="text-[#FA2D48] fill-[#FA2D48]" />
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
              Pins
            </h2>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {pinnedItems.map((item) => {
              if (item.kind === 'track') {
                return (
                  <div key={`pin-track-${item.id}`} className="group relative">
                    <button
                      type="button"
                      onClick={() => playTrack(item.track, [item.track], 0)}
                      className="w-full text-left"
                    >
                      <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/15 dark:shadow-black/45 mb-1.5">
                        <ArtworkImage
                          src={item.track.artwork}
                          alt={item.track.title}
                          className="w-full h-full"
                        />
                        <span className="absolute left-1.5 bottom-1.5 w-5 h-5 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center">
                          <Pin size={10} className="fill-white" />
                        </span>
                      </div>
                      <p className="text-[12.5px] font-semibold text-zinc-950 dark:text-white truncate">
                        {item.track.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {item.track.artist}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePinTrack(item.track)}
                      aria-label={`Unpin ${item.track.title}`}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 hover:bg-[#FA2D48] transition-all flex items-center justify-center"
                    >
                      <X size={11} />
                    </button>
                  </div>
                );
              }
              if (item.kind === 'album') {
                return (
                  <div key={`pin-album-${item.id}`} className="group relative">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ type: 'album', albumId: item.album.id, seed: item.album })
                      }
                      className="w-full text-left"
                    >
                      <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/15 dark:shadow-black/45 mb-1.5">
                        <ArtworkImage
                          src={item.album.artwork}
                          alt={item.album.title}
                          className="w-full h-full"
                        />
                        <span className="absolute left-1.5 bottom-1.5 w-5 h-5 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center">
                          <Pin size={10} className="fill-white" />
                        </span>
                      </div>
                      <p className="text-[12.5px] font-semibold text-zinc-950 dark:text-white truncate">
                        {item.album.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        Album
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePinAlbum(item.album)}
                      aria-label={`Unpin ${item.album.title}`}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 hover:bg-[#FA2D48] transition-all flex items-center justify-center"
                    >
                      <X size={11} />
                    </button>
                  </div>
                );
              }
              const pl = playlists.find((p) => p.id === item.playlistId);
              if (!pl) return null;
              return (
                <div key={`pin-pl-${item.id}`} className="group relative">
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'playlist', playlistId: pl.id })}
                    className="w-full text-left"
                  >
                    <div className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-900 shadow-md shadow-black/15 dark:shadow-black/45 mb-1.5">
                      {pl.tracks[0]?.artwork ? (
                        <ArtworkImage
                          src={pl.tracks[0].artwork}
                          alt={pl.name}
                          className="w-full h-full"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FA2D48]/30 via-zinc-800 to-zinc-950 text-white/75">
                          <ListMusic size={24} />
                        </div>
                      )}
                      <span className="absolute left-1.5 bottom-1.5 w-5 h-5 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center">
                        <Pin size={10} className="fill-white" />
                      </span>
                    </div>
                    <p className="text-[12.5px] font-semibold text-zinc-950 dark:text-white truncate">
                      {pl.name}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      Playlist
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePinPlaylist(pl.id)}
                    aria-label={`Unpin ${pl.name}`}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 hover:bg-[#FA2D48] transition-all flex items-center justify-center"
                  >
                    <X size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Apple Music Library Quick Rows */}
      <section className="divide-y divide-black/6 dark:divide-white/8 border-y border-black/6 dark:border-white/8">
        <button
          type="button"
          onClick={() => onNavigate({ type: 'liked' })}
          className="w-full flex items-center justify-between py-3 px-1 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#FA2D48]/12 text-[#FA2D48] flex items-center justify-center">
              <Star size={17} className="fill-[#FA2D48]" />
            </span>
            <div className="text-left">
              <p className="text-[15px] font-semibold text-zinc-950 dark:text-white">
                Favorite Songs
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {likedTracks.length} {likedTracks.length === 1 ? 'song' : 'songs'}
              </p>
            </div>
          </div>
          <ChevronRight size={17} className="text-zinc-400" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ type: 'downloaded' })}
          className="w-full flex items-center justify-between py-3 px-1 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#FA2D48]/12 text-[#FA2D48] flex items-center justify-center">
              <ArrowDownToLine size={17} />
            </span>
            <div className="text-left">
              <p className="text-[15px] font-semibold text-zinc-950 dark:text-white">
                Downloaded
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {downloadedTracks.length} {downloadedTracks.length === 1 ? 'song' : 'songs'}
                {downloadedTracks.length > 0 ? ` · ${formatBytes(totalDownloadBytes)}` : ''}
              </p>
            </div>
          </div>
          <ChevronRight size={17} className="text-zinc-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (playlists.length === 0) {
              setCreating(true);
            } else {
              document.getElementById('library-playlists')?.scrollIntoView({ behavior: 'smooth' });
            }
          }}
          className="w-full flex items-center justify-between py-3 px-1 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-[#FA2D48] flex items-center justify-center">
              <ListMusic size={17} />
            </span>
            <div className="text-left">
              <p className="text-[15px] font-semibold text-zinc-950 dark:text-white">Playlists</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}
              </p>
            </div>
          </div>
          <ChevronRight size={17} className="text-zinc-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            document.getElementById('library-albums')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="w-full flex items-center justify-between py-3 px-1 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-[#FA2D48] flex items-center justify-center">
              <Disc3 size={17} />
            </span>
            <div className="text-left">
              <p className="text-[15px] font-semibold text-zinc-950 dark:text-white">Albums</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {savedAlbums.length} {savedAlbums.length === 1 ? 'album' : 'albums'}
              </p>
            </div>
          </div>
          <ChevronRight size={17} className="text-zinc-400" />
        </button>
      </section>

      {/* Playlists Grid */}
      {playlists.length > 0 && (
        <section id="library-playlists">
          <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5">
            Playlists
          </h2>
          <div className="grid grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-5 gap-3.5">
            {playlists.map((pl) => (
              <div key={pl.id} className="group relative">
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'playlist', playlistId: pl.id })}
                  className="w-full text-left"
                >
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-900 shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                    {pl.tracks[0]?.artwork ? (
                      <ArtworkImage
                        src={pl.tracks[0].artwork}
                        alt={pl.name}
                        className="w-full h-full"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FA2D48]/30 via-zinc-800 to-zinc-950 text-white/75">
                        <ListMusic size={30} />
                      </div>
                    )}
                  </div>
                  <p className="text-[13.5px] font-semibold text-zinc-950 dark:text-white truncate">
                    {pl.name}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                    {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => deletePlaylist(pl.id)}
                  aria-label={`Delete playlist ${pl.name}`}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 hover:bg-[#FA2D48] transition-all flex items-center justify-center"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Saved Albums Grid */}
      {savedAlbums.length > 0 && (
        <section id="library-albums">
          <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5">
            Albums
          </h2>
          <div className="grid grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-5 gap-3.5">
            {savedAlbums.map((album) => (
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

      {/* Recently Played */}
      <section>
        <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3.5">
          Recently Played
        </h2>

        {recentlyPlayed.length === 0 ? (
          <div className="rounded-3xl p-6 bg-white/75 dark:bg-zinc-900/60 text-center">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Songs you play will appear here automatically. Star tracks or save albums to build your library.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-5 gap-3.5">
            {recentlyPlayed.slice(0, 12).map((track, idx) => (
              <button
                key={track.id}
                type="button"
                onClick={() => playTrack(track, recentlyPlayed, idx)}
                className="group text-left"
              >
                <div className="relative aspect-square rounded-2xl overflow-hidden shadow-md shadow-black/10 dark:shadow-black/40 mb-2">
                  <ArtworkImage
                    src={track.artwork}
                    alt={track.title}
                    className="w-full h-full"
                  />
                  <span className="absolute right-2 bottom-2 w-8 h-8 rounded-full liquid-glass-dark-control text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play size={13} className="fill-white ml-0.5" />
                  </span>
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
        )}
      </section>
    </div>
  );
}
