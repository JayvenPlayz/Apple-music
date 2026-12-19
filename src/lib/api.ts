import type {
  AlbumDetail,
  AlbumSummary,
  ArtistDetail,
  ArtistSummary,
  GenreChartPayload,
  HomeFeedData,
  LyricsPayload,
  RadioStation,
  RecommendationsPayload,
  Track,
} from '../types/music';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (!API_BASE_URL) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

async function apiFetch<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(apiUrl(path), { signal });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export function fetchHomeFeed(): Promise<HomeFeedData> {
  return apiFetch<HomeFeedData>('/api/home');
}

export function searchCatalog(
  query: string,
  signal?: AbortSignal
): Promise<{
  songs: Track[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  audiusTracks: Track[];
}> {
  return apiFetch(`/api/search?q=${encodeURIComponent(query)}`, signal);
}

export function fetchGenreChart(genreId: string): Promise<GenreChartPayload> {
  return apiFetch<GenreChartPayload>(`/api/genre/${encodeURIComponent(genreId)}`);
}

export function fetchAlbumDetail(albumId: string): Promise<AlbumDetail> {
  return apiFetch<AlbumDetail>(`/api/album/${encodeURIComponent(albumId)}`);
}

export function fetchArtistDetail(artistId: string): Promise<ArtistDetail> {
  return apiFetch<ArtistDetail>(`/api/artist/${encodeURIComponent(artistId)}`);
}

export function fetchRadioStations(tag?: string): Promise<{ stations: RadioStation[] }> {
  const query = tag ? `?tag=${encodeURIComponent(tag)}` : '';
  return apiFetch<{ stations: RadioStation[] }>(`/api/radio${query}`);
}

export interface ResolvedTrackStream {
  directAudioUrl: string | null;
  directDuration: number | null;
  directBitrate: number | null;
  directProvider: 'direct-aac' | null;
  videoIds: string[];
}

export function resolveFullTrackIds(
  title: string,
  artist: string,
  duration?: number
): Promise<ResolvedTrackStream> {
  const params = new URLSearchParams({ title, artist });
  if (duration && Number.isFinite(duration) && duration > 30) {
    params.set('duration', String(Math.round(duration)));
  }
  return apiFetch<ResolvedTrackStream>(`/api/resolve-stream?${params.toString()}`);
}

export function fetchTrackLyrics(track: Track): Promise<LyricsPayload> {
  const params = new URLSearchParams({
    title: track.title,
    artist: track.artist,
  });
  if (track.album) params.set('album', track.album);
  if (track.duration) params.set('duration', String(Math.round(track.duration)));
  return apiFetch<LyricsPayload>(`/api/lyrics?${params.toString()}`);
}

export async function fetchRecommendations(params: {
  topArtists: string[];
  topGenres: string[];
  excludeIds: string[];
  excludeArtists: string[];
  force?: boolean;
}): Promise<RecommendationsPayload> {
  const res = await fetch(apiUrl('/api/recommendations'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`Recommendations failed (${res.status})`);
  }
  return (await res.json()) as RecommendationsPayload;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
