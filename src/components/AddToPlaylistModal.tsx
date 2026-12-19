import { useState } from 'react';
import { Check, ListMusic, Plus, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import type { Track } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface AddToPlaylistModalProps {
  track: Track | null;
  onClose: () => void;
}

export function AddToPlaylistModal({ track, onClose }: AddToPlaylistModalProps) {
  const { playlists, createPlaylist, addTrackToPlaylist } = usePlayer();
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  if (!track) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaylist(newName.trim(), '', track);
    setNewName('');
    setCreating(false);
    onClose();
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-end justify-center bg-black/55 backdrop-blur-md p-3 pb-7"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[30px] p-5 liquid-glass-sheet text-zinc-950 dark:text-white animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold tracking-tight">Add to Playlist</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center gap-3 pb-4 mb-4 border-b border-black/8 dark:border-white/10">
          <ArtworkImage
            src={track.artwork}
            alt={track.title}
            className="w-11 h-11 rounded-xl shrink-0"
            iconSize={16}
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{track.title}</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{track.artist}</p>
          </div>
        </div>

        {creating ? (
          <form onSubmit={handleCreate} className="space-y-3 mb-3">
            <input
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Playlist name"
              maxLength={60}
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 text-sm outline-none focus:ring-2 focus:ring-[#FA2D48]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="px-4 py-2 text-xs font-semibold rounded-full bg-black/5 dark:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-full bg-[#FA2D48] text-white hover:bg-[#E0203B]"
              >
                Create & Add
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="w-full flex items-center gap-3 px-3.5 py-3 mb-2 rounded-2xl bg-[#FA2D48]/10 text-[#FA2D48] hover:bg-[#FA2D48]/15 transition-colors font-semibold text-sm"
          >
            <Plus size={18} />
            <span>New Playlist</span>
          </button>
        )}

        <div className="max-h-60 overflow-y-auto space-y-1">
          {playlists.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center py-6">
              Create your first playlist above to start organizing tracks.
            </p>
          ) : (
            playlists.map((pl) => {
              const alreadyIn = pl.tracks.some((t) => t.id === track.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    addTrackToPlaylist(pl.id, track);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-zinc-200 dark:bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {pl.tracks[0]?.artwork ? (
                        <ArtworkImage
                          src={pl.tracks[0].artwork}
                          alt={pl.name}
                          className="w-full h-full"
                        />
                      ) : (
                        <ListMusic size={16} className="text-zinc-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{pl.name}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                      </p>
                    </div>
                  </div>
                  {alreadyIn && <Check size={16} className="text-[#FA2D48] shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
