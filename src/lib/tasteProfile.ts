import type { AlbumSummary, TasteProfileSummary, Track } from '../types/music';

export interface AffinityEntry {
  label: string;
  score: number;
  updatedAt: number;
}

export interface TasteProfileState {
  artists: Record<string, AffinityEntry>;
  genres: Record<string, AffinityEntry>;
  heardTrackIds: string[];
  totalSignals: number;
}

export type TasteSignalKind =
  | 'play'
  | 'complete'
  | 'skip'
  | 'like'
  | 'unlike'
  | 'pin'
  | 'download'
  | 'save-album'
  | 'playlist-add'
  | 'search'
  | 'seed-genre';

const SIGNAL_WEIGHTS: Record<TasteSignalKind, { artist: number; genre: number }> = {
  play: { artist: 1.0, genre: 0.7 },
  complete: { artist: 3.0, genre: 2.0 },
  skip: { artist: -1.4, genre: -0.45 },
  like: { artist: 5.0, genre: 3.0 },
  unlike: { artist: -3.0, genre: -1.5 },
  pin: { artist: 6.0, genre: 3.5 },
  download: { artist: 4.0, genre: 2.5 },
  'save-album': { artist: 4.5, genre: 3.0 },
  'playlist-add': { artist: 3.5, genre: 2.0 },
  search: { artist: 1.2, genre: 0.8 },
  'seed-genre': { artist: 0, genre: 6.0 },
};

const DAY_MS = 1000 * 60 * 60 * 24;
const MAX_ENTRIES = 80;
const MAX_HEARD = 140;

export function emptyTasteProfile(): TasteProfileState {
  return {
    artists: {},
    genres: {},
    heardTrackIds: [],
    totalSignals: 0,
  };
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function cleanGenreLabel(genre?: string): string {
  if (!genre) return '';
  const cleaned = genre.split('·')[0].trim();
  if (!cleaned || cleaned.toLowerCase() === 'music' || cleaned.toLowerCase() === 'live radio') {
    return '';
  }
  return cleaned;
}

function splitPrimaryArtist(artist?: string): string {
  if (!artist) return '';
  const cleaned = artist
    .split(/\s+(?:feat\.|ft\.|featuring|with|&|,|x)\s+/i)[0]
    .trim();
  return cleaned.length > 0 && cleaned.length <= 80 ? cleaned : artist.trim().slice(0, 80);
}

function applyDecayedScore(
  map: Record<string, AffinityEntry>,
  rawLabel: string,
  delta: number,
  now: number
): Record<string, AffinityEntry> {
  const label = rawLabel.trim();
  if (!label || delta === 0) return map;
  const key = normalizeKey(label);
  const existing = map[key];
  let decayed = 0;
  if (existing) {
    const days = Math.max(0, (now - existing.updatedAt) / DAY_MS);
    decayed = existing.score * Math.pow(0.94, days);
  }
  const nextScore = Math.max(-12, Math.min(80, decayed + delta));
  const next: Record<string, AffinityEntry> = {
    ...map,
    [key]: {
      label: existing?.label || label,
      score: Number(nextScore.toFixed(2)),
      updatedAt: now,
    },
  };

  // Prune weakest/oldest entries when exceeding cap
  const keys = Object.keys(next);
  if (keys.length > MAX_ENTRIES) {
    keys.sort((a, b) => Math.abs(next[b].score) - Math.abs(next[a].score));
    const trimmed: Record<string, AffinityEntry> = {};
    for (const k of keys.slice(0, MAX_ENTRIES)) {
      trimmed[k] = next[k];
    }
    return trimmed;
  }
  return next;
}

export function recordTrackSignal(
  profile: TasteProfileState,
  track: Track,
  signal: Exclude<TasteSignalKind, 'save-album' | 'search' | 'seed-genre'>,
  now = Date.now()
): TasteProfileState {
  if (track.isLive || track.source === 'radio') return profile;
  const weight = SIGNAL_WEIGHTS[signal];
  const primaryArtist = splitPrimaryArtist(track.artist);
  const genre = cleanGenreLabel(track.genre);

  const artists = primaryArtist
    ? applyDecayedScore(profile.artists, primaryArtist, weight.artist, now)
    : profile.artists;
  const genres = genre
    ? applyDecayedScore(profile.genres, genre, weight.genre, now)
    : profile.genres;

  const heardTrackIds =
    signal === 'play' || signal === 'complete' || signal === 'skip' || signal === 'like' || signal === 'download'
      ? [track.id, ...profile.heardTrackIds.filter((id) => id !== track.id)].slice(0, MAX_HEARD)
      : profile.heardTrackIds;

  return {
    artists,
    genres,
    heardTrackIds,
    totalSignals: profile.totalSignals + 1,
  };
}

export function recordAlbumSignal(
  profile: TasteProfileState,
  album: AlbumSummary,
  now = Date.now()
): TasteProfileState {
  const weight = SIGNAL_WEIGHTS['save-album'];
  const primaryArtist = splitPrimaryArtist(album.artist);
  const genre = cleanGenreLabel(album.genre);
  return {
    ...profile,
    artists: primaryArtist
      ? applyDecayedScore(profile.artists, primaryArtist, weight.artist, now)
      : profile.artists,
    genres: genre
      ? applyDecayedScore(profile.genres, genre, weight.genre, now)
      : profile.genres,
    totalSignals: profile.totalSignals + 1,
  };
}

export function recordSearchSignal(
  profile: TasteProfileState,
  term: string,
  now = Date.now()
): TasteProfileState {
  const clean = term.trim().slice(0, 60);
  if (clean.length < 2) return profile;
  return {
    ...profile,
    artists: applyDecayedScore(profile.artists, clean, SIGNAL_WEIGHTS.search.artist, now),
    totalSignals: profile.totalSignals + 1,
  };
}

export function seedGenresInProfile(
  profile: TasteProfileState,
  genres: string[],
  now = Date.now()
): TasteProfileState {
  let nextGenres = { ...profile.genres };
  let added = 0;
  for (const g of genres.slice(0, 6)) {
    const clean = cleanGenreLabel(g);
    if (!clean) continue;
    nextGenres = applyDecayedScore(nextGenres, clean, SIGNAL_WEIGHTS['seed-genre'].genre, now);
    added += 1;
  }
  return {
    ...profile,
    genres: nextGenres,
    totalSignals: profile.totalSignals + added,
  };
}

export function summarizeTasteProfile(
  profile: TasteProfileState,
  likedTracks: Track[] = [],
  now = Date.now()
): TasteProfileSummary {
  // Decay scores on read so inactive tastes fade gracefully
  const decayedArtists = Object.values(profile.artists).map((entry) => {
    const days = Math.max(0, (now - entry.updatedAt) / DAY_MS);
    return {
      name: entry.label,
      score: Number((entry.score * Math.pow(0.94, days)).toFixed(2)),
    };
  });

  const decayedGenres = Object.values(profile.genres).map((entry) => {
    const days = Math.max(0, (now - entry.updatedAt) / DAY_MS);
    return {
      name: entry.label,
      score: Number((entry.score * Math.pow(0.94, days)).toFixed(2)),
    };
  });

  // Also ensure existing favorites contribute if profile was created before tracking began
  if (decayedArtists.length === 0 && likedTracks.length > 0) {
    const artistMap = new Map<string, number>();
    const genreMap = new Map<string, number>();
    for (const t of likedTracks) {
      const a = splitPrimaryArtist(t.artist);
      const g = cleanGenreLabel(t.genre);
      if (a) artistMap.set(a, (artistMap.get(a) || 0) + 5);
      if (g) genreMap.set(g, (genreMap.get(g) || 0) + 3);
    }
    const topArtists = [...artistMap.entries()]
      .map(([name, score]) => ({ name, score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
    const topGenres = [...genreMap.entries()]
      .map(([name, score]) => ({ name, score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
    return {
      topArtists,
      topGenres,
      skippedArtists: [],
      totalSignals: likedTracks.length,
      hasProfile: topArtists.length > 0 || topGenres.length > 0,
    };
  }

  const topArtists = decayedArtists
    .filter((a) => a.score > 0.4)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const topGenres = decayedGenres
    .filter((g) => g.score > 0.4)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  const skippedArtists = decayedArtists
    .filter((a) => a.score <= -1.2)
    .sort((a, b) => a.score - b.score)
    .slice(0, 12)
    .map((a) => a.name);

  return {
    topArtists,
    topGenres,
    skippedArtists,
    totalSignals: profile.totalSignals,
    hasProfile: topArtists.length > 0 || topGenres.length > 0,
  };
}
