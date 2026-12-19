export type AudioSourceKind =
  | 'direct-full'
  | 'youtube'
  | 'audius'
  | 'itunes-preview'
  | 'radio'
  | 'offline';

export type EnginePreference = 'auto' | 'direct-only' | 'preview-only';

export type RepeatMode = 'off' | 'all' | 'one';

export interface Track {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  album: string;
  albumId?: string;
  artwork: string;
  artworkLarge?: string;
  duration: number; // seconds, 0 for live radio
  explicit?: boolean;
  genre?: string;
  releaseYear?: string;
  trackNumber?: number;
  source: 'apple' | 'audius' | 'radio';
  previewUrl?: string;
  directStreamUrl?: string;
  audiusId?: string;
  youtubeVideoId?: string;
  isLive?: boolean;
  bitrate?: number;
  country?: string;
  qualityLabel?: string; // e.g., "Lossless", "Hi-Fi Direct", "Live Radio"
}

export interface AlbumSummary {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  artwork: string;
  releaseDate?: string;
  genre?: string;
  trackCount?: number;
  explicit?: boolean;
  editorialNote?: string;
  source: 'apple' | 'audius';
}

export interface AlbumDetail extends AlbumSummary {
  tracks: Track[];
  copyright?: string;
}

export interface ArtistSummary {
  id: string;
  name: string;
  genre?: string;
  artwork?: string;
}

export interface ArtistDetail {
  id: string;
  name: string;
  genre?: string;
  artwork: string;
  topTracks: Track[];
  albums: AlbumSummary[];
}

export interface GenreChartPayload {
  genreId: string;
  songs: Track[];
  albums: AlbumSummary[];
}

export interface RadioStation {
  id: string;
  name: string;
  subtitle: string;
  genre: string;
  streamUrl: string;
  artwork: string;
  country: string;
  bitrate: number;
  votes: number;
}

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface LyricsPayload {
  found: boolean;
  synced: boolean;
  lines: LyricLine[];
  plainText: string;
  instrumental?: boolean;
}

export interface UserPlaylist {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  tracks: Track[];
}

export interface DownloadedTrackMeta {
  track: Track;
  sizeBytes: number;
  downloadedAt: number;
  isFullTrack: boolean;
  hasLyrics: boolean;
}

export type PinnedItem =
  | { kind: 'track'; id: string; track: Track; pinnedAt: number }
  | { kind: 'album'; id: string; album: AlbumSummary; pinnedAt: number }
  | { kind: 'playlist'; id: string; playlistId: string; pinnedAt: number };

export interface HomeFeedData {
  topPicks: AlbumSummary[];
  topSongs: Track[];
  topAlbums: AlbumSummary[];
  audiusTrending: Track[];
  featuredMoods: {
    id: string;
    title: string;
    subtitle: string;
    query: string;
    genreId?: string;
    accent: string;
  }[];
}

export type AppTab = 'home' | 'new' | 'radio' | 'library' | 'search';

export interface TasteProfileSummary {
  topArtists: Array<{ name: string; score: number }>;
  topGenres: Array<{ name: string; score: number }>;
  skippedArtists: string[];
  totalSignals: number;
  hasProfile: boolean;
}

export interface RecommendationsPayload {
  madeForYou: Track[];
  becauseYouLike: {
    artist: string;
    tracks: Track[];
  } | null;
  recommendedAlbums: AlbumSummary[];
  seedLabel: string;
}

export type DetailView =
  | { type: 'album'; albumId: string; seed?: AlbumSummary }
  | { type: 'artist'; artistId: string; name: string; artwork?: string }
  | { type: 'genre'; name: string; query: string; genreId?: string }
  | { type: 'playlist'; playlistId: string }
  | { type: 'liked' }
  | { type: 'downloaded' }
  | null;
