import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AlbumDetail,
  AlbumSummary,
  ArtistDetail,
  ArtistSummary,
  GenreChartPayload,
  HomeFeedData,
  LyricLine,
  LyricsPayload,
  RadioStation,
  RecommendationsPayload,
  Track,
} from './src/types/music.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple bounded in-memory TTL cache to keep music browsing instantaneous
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}
const cache = new Map<string, CacheEntry<unknown>>();
const MAX_CACHE_ENTRIES = 250;

function cacheGet<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 8000): Promise<T> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    throw new Error(`Upstream HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

function upscaleAppleArtwork(url?: string, size = 600): string {
  if (!url) return '';
  return url
    .replace(/\/[0-9]+x[0-9]+bb\.[a-z]+$/i, `/${size}x${size}bb.jpg`)
    .replace(/100x100bb/g, `${size}x${size}bb`)
    .replace(/100x100/g, `${size}x${size}`);
}

function isSafeExternalAudioUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function mapItunesSong(item: Record<string, unknown>): Track {
  const artSmall = String(item.artworkUrl100 || item.artworkUrl60 || '');
  const releaseDate = String(item.releaseDate || '');
  return {
    id: `apple-${String(item.trackId)}`,
    title: String(item.trackName || 'Untitled'),
    artist: String(item.artistName || 'Unknown Artist'),
    artistId: item.artistId ? String(item.artistId) : undefined,
    album: String(item.collectionName || 'Single'),
    albumId: item.collectionId ? String(item.collectionId) : undefined,
    artwork: upscaleAppleArtwork(artSmall, 600),
    artworkLarge: upscaleAppleArtwork(artSmall, 1000),
    duration: item.trackTimeMillis ? Math.round(Number(item.trackTimeMillis) / 1000) : 180,
    explicit: item.trackExplicitness === 'explicit',
    genre: item.primaryGenreName ? String(item.primaryGenreName) : undefined,
    releaseYear: releaseDate ? releaseDate.slice(0, 4) : undefined,
    trackNumber: item.trackNumber ? Number(item.trackNumber) : undefined,
    source: 'apple',
    previewUrl: isSafeExternalAudioUrl(String(item.previewUrl || ''))
      ? String(item.previewUrl)
      : undefined,
    qualityLabel: 'Lossless',
  };
}

function mapItunesAlbum(item: Record<string, unknown>): AlbumSummary {
  const artSmall = String(item.artworkUrl100 || item.artworkUrl60 || '');
  return {
    id: String(item.collectionId || item.id),
    title: String(item.collectionName || item.name || 'Untitled Album'),
    artist: String(item.artistName || 'Unknown Artist'),
    artistId: item.artistId ? String(item.artistId) : undefined,
    artwork: upscaleAppleArtwork(artSmall, 600),
    releaseDate: item.releaseDate ? String(item.releaseDate).slice(0, 10) : undefined,
    genre: item.primaryGenreName
      ? String(item.primaryGenreName)
      : Array.isArray(item.genres) && item.genres[0]?.name
        ? String((item.genres[0] as { name?: string }).name)
        : undefined,
    trackCount: item.trackCount ? Number(item.trackCount) : undefined,
    explicit:
      item.collectionExplicitness === 'explicit' || item.contentAdvisoryRating === 'Explict',
    source: 'apple',
  };
}

function mapAudiusTrack(item: Record<string, unknown>): Track {
  const artworkObj = (item.artwork || {}) as Record<string, string>;
  const userObj = (item.user || {}) as Record<string, unknown>;
  const id = String(item.id || '');
  const art = artworkObj['480x480'] || artworkObj['1000x1000'] || artworkObj['150x150'] || '';
  const artLarge = artworkObj['1000x1000'] || artworkObj['480x480'] || art;
  return {
    id: `audius-${id}`,
    audiusId: id,
    title: String(item.title || 'Untitled Track'),
    artist: String(userObj.name || userObj.handle || 'Independent Artist'),
    album: item.genre ? `${String(item.genre)} · Audius` : 'Audius Direct',
    artwork: art,
    artworkLarge: artLarge,
    duration: Number(item.duration) || 180,
    genre: item.genre ? String(item.genre) : 'Electronic',
    releaseYear: item.release_date ? String(item.release_date).slice(0, 4) : '2026',
    source: 'audius',
    directStreamUrl: `/api/audius/stream/${encodeURIComponent(id)}`,
    qualityLabel: 'Hi-Fi Direct',
  };
}

function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
  for (const rawLine of lrc.split('\n')) {
    const match = rawLine.match(regex);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const fracStr = match[3] || '0';
    const frac = Number(fracStr) / Math.pow(10, fracStr.length);
    const text = match[4].trim();
    if (text.length > 0) {
      lines.push({ time: mins * 60 + secs + frac, text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

async function fetchAppleTopSongs(limit = 25): Promise<Track[]> {
  const cacheKey = `apple-top-songs-${limit}`;
  const cached = cacheGet<Track[]>(cacheKey);
  if (cached) return cached;

  const rss = await fetchJson<{
    feed?: { results?: Array<Record<string, unknown>> };
  }>(`https://rss.marketingtools.apple.com/api/v2/us/music/most-played/${limit}/songs.json`);

  const rssItems = rss.feed?.results || [];
  const ids = rssItems
    .map((r) => String(r.id || ''))
    .filter((id) => /^\d+$/.test(id))
    .slice(0, 25);

  let enrichedMap = new Map<string, Track>();
  if (ids.length > 0) {
    try {
      const lookup = await fetchJson<{ results?: Array<Record<string, unknown>> }>(
        `https://itunes.apple.com/lookup?id=${ids.join(',')}&entity=song`
      );
      for (const item of lookup.results || []) {
        if (item.wrapperType === 'track' && item.trackId) {
          enrichedMap.set(String(item.trackId), mapItunesSong(item));
        }
      }
    } catch {
      // Fall back to RSS metadata below
    }
  }

  const tracks: Track[] = rssItems.map((r) => {
    const id = String(r.id || '');
    const enriched = enrichedMap.get(id);
    if (enriched) return enriched;
    return {
      id: `apple-${id}`,
      title: String(r.name || 'Untitled'),
      artist: String(r.artistName || 'Unknown Artist'),
      artistId: r.artistId ? String(r.artistId) : undefined,
      album: String(r.name || 'Single'),
      artwork: upscaleAppleArtwork(String(r.artworkUrl100 || ''), 600),
      artworkLarge: upscaleAppleArtwork(String(r.artworkUrl100 || ''), 1000),
      duration: 200,
      explicit: r.contentAdvisoryRating === 'Explict',
      genre:
        Array.isArray(r.genres) && r.genres[0]?.name
          ? String((r.genres[0] as { name?: string }).name)
          : undefined,
      releaseYear: r.releaseDate ? String(r.releaseDate).slice(0, 4) : undefined,
      source: 'apple',
      qualityLabel: 'Lossless',
    };
  });

  cacheSet(cacheKey, tracks, 1000 * 60 * 10);
  return tracks;
}

async function fetchAppleTopAlbums(limit = 20): Promise<AlbumSummary[]> {
  const cacheKey = `apple-top-albums-${limit}`;
  const cached = cacheGet<AlbumSummary[]>(cacheKey);
  if (cached) return cached;

  const rss = await fetchJson<{
    feed?: { results?: Array<Record<string, unknown>> };
  }>(`https://rss.marketingtools.apple.com/api/v2/us/music/most-played/${limit}/albums.json`);

  const albums = (rss.feed?.results || []).map((item) => mapItunesAlbum(item));
  cacheSet(cacheKey, albums, 1000 * 60 * 10);
  return albums;
}

async function fetchAppleGenreChart(genreId: string): Promise<GenreChartPayload> {
  const cacheKey = `apple-genre-${genreId}`;
  const cached = cacheGet<GenreChartPayload>(cacheKey);
  if (cached) return cached;

  const [songsRssRes, albumsRssRes] = await Promise.allSettled([
    fetchJson<{ feed?: { entry?: Array<Record<string, unknown>> | Record<string, unknown> } }>(
      `https://itunes.apple.com/us/rss/topsongs/limit=25/genre=${encodeURIComponent(genreId)}/json`
    ),
    fetchJson<{ feed?: { entry?: Array<Record<string, unknown>> | Record<string, unknown> } }>(
      `https://itunes.apple.com/us/rss/topalbums/limit=12/genre=${encodeURIComponent(genreId)}/json`
    ),
  ]);

  const rawSongEntries =
    songsRssRes.status === 'fulfilled' && songsRssRes.value.feed?.entry
      ? Array.isArray(songsRssRes.value.feed.entry)
        ? songsRssRes.value.feed.entry
        : [songsRssRes.value.feed.entry]
      : [];

  const songIds = rawSongEntries
    .map((e) => {
      const idObj = e.id as { attributes?: { 'im:id'?: string } } | undefined;
      return String(idObj?.attributes?.['im:id'] || '');
    })
    .filter((id) => /^\d+$/.test(id))
    .slice(0, 25);

  const enrichedMap = new Map<string, Track>();
  if (songIds.length > 0) {
    try {
      const lookup = await fetchJson<{ results?: Array<Record<string, unknown>> }>(
        `https://itunes.apple.com/lookup?id=${songIds.join(',')}&entity=song&country=US`
      );
      for (const item of lookup.results || []) {
        if (item.wrapperType === 'track' && item.trackId) {
          enrichedMap.set(String(item.trackId), mapItunesSong(item));
        }
      }
    } catch {
      // Fallback below
    }
  }

  const songs: Track[] = [];
  for (const e of rawSongEntries) {
    const idObj = e.id as { attributes?: { 'im:id'?: string } } | undefined;
    const id = String(idObj?.attributes?.['im:id'] || '');
    if (enrichedMap.has(id)) {
      songs.push(enrichedMap.get(id)!);
      continue;
    }
    const nameObj = e['im:name'] as { label?: string } | undefined;
    const artistObj = e['im:artist'] as { label?: string } | undefined;
    const images = Array.isArray(e['im:image'])
      ? (e['im:image'] as Array<{ label?: string }>)
      : [];
    const lastImg = images[images.length - 1]?.label || '';
    if (id && nameObj?.label) {
      songs.push({
        id: `apple-${id}`,
        title: String(nameObj.label),
        artist: String(artistObj?.label || 'Unknown Artist'),
        album: String(nameObj.label),
        artwork: upscaleAppleArtwork(lastImg, 600),
        artworkLarge: upscaleAppleArtwork(lastImg, 1000),
        duration: 200,
        source: 'apple',
        qualityLabel: 'Lossless',
      });
    }
  }

  const rawAlbumEntries =
    albumsRssRes.status === 'fulfilled' && albumsRssRes.value.feed?.entry
      ? Array.isArray(albumsRssRes.value.feed.entry)
        ? albumsRssRes.value.feed.entry
        : [albumsRssRes.value.feed.entry]
      : [];

  const albums: AlbumSummary[] = [];
  for (const e of rawAlbumEntries) {
    const idObj = e.id as { attributes?: { 'im:id'?: string } } | undefined;
    const nameObj = e['im:name'] as { label?: string } | undefined;
    const artistObj = e['im:artist'] as { label?: string } | undefined;
    const catObj = e.category as { attributes?: { label?: string } } | undefined;
    const relObj = e['im:releaseDate'] as { label?: string } | undefined;
    const images = Array.isArray(e['im:image'])
      ? (e['im:image'] as Array<{ label?: string }>)
      : [];
    const lastImg = images[images.length - 1]?.label || '';
    const id = String(idObj?.attributes?.['im:id'] || '');
    if (id && nameObj?.label) {
      albums.push({
        id,
        title: String(nameObj.label),
        artist: String(artistObj?.label || 'Unknown Artist'),
        artwork: upscaleAppleArtwork(lastImg, 600),
        releaseDate: relObj?.label ? String(relObj.label).slice(0, 10) : undefined,
        genre: catObj?.attributes?.label ? String(catObj.attributes.label) : undefined,
        source: 'apple',
      });
    }
  }

  const payload: GenreChartPayload = { genreId, songs, albums };
  cacheSet(cacheKey, payload, 1000 * 60 * 10);
  return payload;
}

async function fetchAudiusTrending(limit = 16): Promise<Track[]> {
  const cacheKey = `audius-trending-${limit}`;
  const cached = cacheGet<Track[]>(cacheKey);
  if (cached) return cached;

  try {
    const data = await fetchJson<{ data?: Array<Record<string, unknown>> }>(
      `https://discoveryprovider.audius.co/v1/tracks/trending?limit=${limit}&app_name=SonoraMusic`
    );
    const tracks = (data.data || [])
      .filter((t) => t.id && Number(t.duration) > 30 && Number(t.duration) < 900)
      .map(mapAudiusTrack);
    cacheSet(cacheKey, tracks, 1000 * 60 * 8);
    return tracks;
  } catch {
    return [];
  }
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Allow packaged Capacitor iOS/Android WebView origins to reach /api routes
  const NATIVE_APP_ORIGINS = new Set([
    'capacitor://localhost',
    'ionic://localhost',
    'http://localhost',
    'https://localhost',
  ]);
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && NATIVE_APP_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
    }
    next();
  });

  // 1. Home & Charts Feed
  app.get('/api/home', async (_req, res) => {
    try {
      const [topSongs, topAlbums, audiusTrending] = await Promise.all([
        fetchAppleTopSongs(24),
        fetchAppleTopAlbums(18),
        fetchAudiusTrending(14),
      ]);

      const payload: HomeFeedData = {
        topPicks: topAlbums.slice(0, 6),
        topSongs,
        topAlbums: topAlbums.slice(0, 14),
        audiusTrending,
        featuredMoods: [
          {
            id: 'mood-pop',
            title: 'Pop Hits',
            subtitle: 'Apple Music Pop Chart',
            query: 'Pop Hits 2026',
            genreId: '14',
            accent: '#FA2D48',
          },
          {
            id: 'mood-midnight',
            title: 'Electronic',
            subtitle: 'Live Dance & House Chart',
            query: 'Fred again Four Tet Bonobo',
            genreId: '7',
            accent: '#5E5CE6',
          },
          {
            id: 'mood-indie',
            title: 'Alternative',
            subtitle: 'Modern Indie Essentials',
            query: 'Tame Impala Clairo Dominic Fike',
            genreId: '20',
            accent: '#FF9F0A',
          },
          {
            id: 'mood-hiphop',
            title: 'Rap Life',
            subtitle: 'Hip-Hop/Rap Chart',
            query: 'Kendrick Lamar Tyler The Creator',
            genreId: '18',
            accent: '#30D158',
          },
          {
            id: 'mood-jazz',
            title: 'Jazz',
            subtitle: 'Warm Acoustic Sessions',
            query: 'Miles Davis Robert Glasper Laufey',
            genreId: '11',
            accent: '#BF5AF2',
          },
          {
            id: 'mood-rnb',
            title: 'R&B / Soul',
            subtitle: 'Smooth Voices & Grooves',
            query: 'SZA Frank Ocean Daniel Caesar',
            genreId: '15',
            accent: '#64D2FF',
          },
        ],
      };

      res.setHeader('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
      res.json(payload);
    } catch (err) {
      console.error('Home feed error:', err);
      res.status(502).json({ error: 'Unable to load music catalog right now.' });
    }
  });

  // 2. Unified Search (Official Apple Music Catalog: Songs, Albums, Artists + Audius Fallback)
  app.get('/api/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQ || rawQ.length > 120) {
      return res.json({ songs: [], albums: [], artists: [], audiusTracks: [] });
    }

    const cacheKey = `search-v3-${rawQ.toLowerCase()}`;
    const cached = cacheGet<{
      songs: Track[];
      albums: AlbumSummary[];
      artists: ArtistSummary[];
      audiusTracks: Track[];
    }>(cacheKey);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=240');
      return res.json(cached);
    }

    try {
      const encoded = encodeURIComponent(rawQ);
      const [songsRes, albumsRes, artistsRes, audiusRes] = await Promise.allSettled([
        fetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://itunes.apple.com/search?term=${encoded}&entity=song&limit=20&country=US`
        ),
        fetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://itunes.apple.com/search?term=${encoded}&entity=album&limit=12&country=US`
        ),
        fetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://itunes.apple.com/search?term=${encoded}&entity=musicArtist&limit=15&country=US`
        ),
        fetchJson<{ data?: Array<Record<string, unknown>> }>(
          `https://discoveryprovider.audius.co/v1/tracks/search?query=${encoded}&limit=10&app_name=SonoraMusic`
        ),
      ]);

      const songs =
        songsRes.status === 'fulfilled'
          ? (songsRes.value.results || [])
              .filter((r) => r.trackId && r.trackName)
              .map(mapItunesSong)
          : [];

      const albums =
        albumsRes.status === 'fulfilled'
          ? (albumsRes.value.results || [])
              .filter((r) => r.collectionId && r.collectionName)
              .map(mapItunesAlbum)
          : [];

      const qNorm = rawQ.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
      const rawArtists =
        artistsRes.status === 'fulfilled'
          ? (artistsRes.value.results || []).filter((r) => r.artistId && r.artistName)
          : [];

      // Count how strongly each artist appears in actual song & album results
      const mappedArtists: Array<ArtistSummary & { score: number; norm: string }> = rawArtists.map((r) => {
        const id = String(r.artistId);
        const name = String(r.artistName).trim();
        const norm = name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
        const exactMatch = norm === qNorm ? 100 : 0;
        const startsWithMatch = !exactMatch && norm.startsWith(qNorm) ? 35 : 0;
        const songHits = songs.filter(
          (s) => s.artistId === id || s.artist.toLowerCase() === name.toLowerCase()
        ).length;
        const albumHits = albums.filter(
          (a) => a.artistId === id || a.artist.toLowerCase() === name.toLowerCase()
        ).length;
        const artFromSong = songs.find(
          (s) => s.artistId === id || s.artist.toLowerCase() === name.toLowerCase()
        )?.artwork;
        const artFromAlbum = albums.find(
          (a) => a.artistId === id || a.artist.toLowerCase() === name.toLowerCase()
        )?.artwork;
        const artwork = artFromSong || artFromAlbum || undefined;
        // Favor concise canonical names over long ensemble / collaboration aliases
        const derivativePenalty = /\b(and his|and her|orchestra|all stars|all-stars|sextet|quartet|quintet|jazz four|hot four|hot five|hot seven|dixieland|big band|ensemble|trio)\b/i.test(
          name
        ) || /[&,]/.test(name)
          ? 28
          : 0;
        const score =
          exactMatch +
          startsWithMatch +
          songHits * 10 +
          albumHits * 12 +
          (artwork ? 15 : 0) -
          derivativePenalty -
          Math.min(18, Math.max(0, name.length - qNorm.length) * 0.4);
        return {
          id,
          name,
          genre: r.primaryGenreName ? String(r.primaryGenreName) : undefined,
          artwork,
          score,
          norm,
        };
      });

      // Sort strongest canonical artists first
      mappedArtists.sort((a, b) => b.score - a.score);

      // Deduplicate exact names and collapse ensemble/band variants into their canonical artist
      const kept: ArtistSummary[] = [];
      const keptNorms: string[] = [];
      const hasExactMatch = mappedArtists.some((a) => a.norm === qNorm);
      for (const candidate of mappedArtists) {
        if (!candidate.norm) continue;
        if (keptNorms.includes(candidate.norm)) continue;

        const candCore = candidate.norm.replace(/^the\s+/, '');
        const isVariantOfExisting = keptNorms.some((existing) => {
          const exCore = existing.replace(/^the\s+/, '');
          if (exCore.length < 4) return false;
          if (candCore === exCore) return true;
          if (
            candCore.startsWith(`${exCore} `) ||
            candCore.startsWith(`${exCore} and `) ||
            candCore.startsWith(`${exCore} with `) ||
            candCore.startsWith(`${exCore} feat `)
          ) {
            return true;
          }
          // Collapse derivative orchestra/band credits containing a full multi-word artist name
          if (
            exCore.includes(' ') &&
            candCore.includes(exCore) &&
            /\b(orchestra|band|ensemble|all stars|trio|quartet|quintet|sextet|singers|chorus|friends)\b/.test(candCore)
          ) {
            return true;
          }
          return false;
        });
        if (isVariantOfExisting) continue;

        // When an exact canonical artist matches, skip noisy unrelated artists with no artwork/songs
        if (hasExactMatch && kept.length >= 1 && candidate.norm !== qNorm && !candidate.artwork && candidate.score < 20) {
          continue;
        }

        keptNorms.push(candidate.norm);
        kept.push({
          id: candidate.id,
          name: candidate.name,
          genre: candidate.genre,
          artwork: candidate.artwork,
        });
        if (kept.length >= 6) break;
      }

      // Backfill real artwork for up to 3 top artists missing song/album artwork in the search results
      const missingArt = kept.filter((a) => !a.artwork).slice(0, 3);
      if (missingArt.length > 0) {
        const lookups = await Promise.allSettled(
          missingArt.map((a) =>
            fetchJson<{ results?: Array<Record<string, unknown>> }>(
              `https://itunes.apple.com/lookup?id=${encodeURIComponent(a.id)}&entity=album&limit=1&country=US`,
              undefined,
              2500
            )
          )
        );
        lookups.forEach((resItem, idx) => {
          if (resItem.status !== 'fulfilled') return;
          const col = (resItem.value.results || []).find((r) => r.wrapperType === 'collection' && r.artworkUrl100);
          if (col?.artworkUrl100) {
            missingArt[idx].artwork = upscaleAppleArtwork(String(col.artworkUrl100), 600);
          }
        });
      }

      const artists = kept;

      const audiusTracks =
        audiusRes.status === 'fulfilled'
          ? (audiusRes.value.data || [])
              .filter((t) => t.id && Number(t.duration) > 20)
              .map(mapAudiusTrack)
          : [];

      const payload = { songs, albums, artists, audiusTracks };
      cacheSet(cacheKey, payload, 1000 * 60 * 5);
      res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=240');
      res.json(payload);
    } catch (err) {
      console.error('Search error:', err);
      res.status(502).json({ error: 'Search temporarily unavailable.' });
    }
  });

  // 2b. Live Official Apple Music Genre Charts
  app.get('/api/genre/:genreId', async (req, res) => {
    const genreId = req.params.genreId;
    if (!/^\d{1,4}$/.test(genreId)) {
      return res.status(400).json({ error: 'Invalid genre identifier.' });
    }
    try {
      const data = await fetchAppleGenreChart(genreId);
      res.setHeader('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
      res.json(data);
    } catch (err) {
      console.error('Genre chart error:', err);
      res.status(502).json({ error: 'Unable to load Apple Music genre chart.' });
    }
  });

  // 2c. Personalized Recommendations Engine (Apple Music catalog + diversity scoring)
  app.post('/api/recommendations', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    const sanitizeList = (raw: unknown, maxLen: number, maxItemLen: number): string[] => {
      if (!Array.isArray(raw)) return [];
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of raw) {
        if (typeof item !== 'string') continue;
        const clean = item.trim().slice(0, maxItemLen);
        const key = clean.toLowerCase();
        if (!clean || seen.has(key)) continue;
        seen.add(key);
        out.push(clean);
        if (out.length >= maxLen) break;
      }
      return out;
    };

    const topArtists = sanitizeList(body.topArtists, 5, 80);
    const topGenres = sanitizeList(body.topGenres, 4, 40);
    const excludeIds = new Set(sanitizeList(body.excludeIds, 180, 80));
    const excludeArtists = new Set(
      sanitizeList(body.excludeArtists, 20, 80).map((a) => a.toLowerCase())
    );

    if (topArtists.length === 0 && topGenres.length === 0) {
      return res.json({
        madeForYou: [],
        becauseYouLike: null,
        recommendedAlbums: [],
        seedLabel: '',
      } satisfies RecommendationsPayload);
    }

    const fingerprint = `rec-v1:${topArtists.join('|').toLowerCase()}::${topGenres
      .join('|')
      .toLowerCase()}::${excludeArtists.size}::${Math.floor(excludeIds.size / 4)}`;
    const cached = cacheGet<RecommendationsPayload>(fingerprint);
    if (cached && body.force !== true) {
      return res.json(cached);
    }

    try {
      const queries: Array<{ kind: 'artist' | 'genre' | 'blend'; seed: string; weight: number }> = [];

      topArtists.slice(0, 3).forEach((artist, idx) => {
        queries.push({ kind: 'artist', seed: artist, weight: idx === 0 ? 1.35 : 1.05 });
      });

      if (topArtists[0] && topGenres[0]) {
        queries.push({
          kind: 'blend',
          seed: `${topArtists[0]} ${topGenres[0]}`,
          weight: 1.2,
        });
      }

      topGenres.slice(0, 2).forEach((genre, idx) => {
        queries.push({
          kind: 'genre',
          seed: `${genre} hits`,
          weight: idx === 0 ? 1.0 : 0.85,
        });
      });

      // Fetch real Apple Music songs & albums concurrently
      const songRequests = queries.map((q) =>
        fetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://itunes.apple.com/search?term=${encodeURIComponent(q.seed)}&entity=song&limit=18&country=US`
        ).then((data) => ({
          ...q,
          tracks: (data.results || [])
            .filter((r) => r.trackId && r.trackName)
            .map(mapItunesSong),
        }))
      );

      const albumSeedQueries = [
        ...topArtists.slice(0, 2),
        ...topGenres.slice(0, 1).map((g) => `${g} album`),
      ].slice(0, 3);

      const albumRequests = albumSeedQueries.map((seed) =>
        fetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://itunes.apple.com/search?term=${encodeURIComponent(seed)}&entity=album&limit=8&country=US`
        ).then((data) =>
          (data.results || [])
            .filter((r) => r.collectionId && r.collectionName)
            .map(mapItunesAlbum)
        )
      );

      const [songSettled, albumSettled] = await Promise.all([
        Promise.allSettled(songRequests),
        Promise.allSettled(albumRequests),
      ]);

      const lowerTopArtists = topArtists.map((a) => a.toLowerCase());
      const lowerTopGenres = topGenres.map((g) => g.toLowerCase());

      // Score every candidate track for taste fit, freshness, and recency
      const candidateMap = new Map<string, { track: Track; score: number }>();
      const primaryArtistRaw = topArtists[0] || '';
      const primaryArtistLower = primaryArtistRaw.toLowerCase();
      const becauseTracks: Track[] = [];
      const seenBecause = new Set<string>();

      for (const result of songSettled) {
        if (result.status !== 'fulfilled') continue;
        const { kind, seed, weight, tracks } = result.value;

        for (const t of tracks) {
          const artistLower = t.artist.toLowerCase();
          if (excludeArtists.has(artistLower)) continue;
          const isExcluded = excludeIds.has(t.id);

          // Collect dedicated "Because You Like [Top Artist]" shelf (prioritizing fresh tracks)
          if (
            primaryArtistLower &&
            (kind === 'artist' && seed.toLowerCase() === primaryArtistLower || kind === 'blend') &&
            !isExcluded &&
            !seenBecause.has(t.id)
          ) {
            seenBecause.add(t.id);
            becauseTracks.push(t);
          }

          if (isExcluded) continue;

          let score = weight * 10;
          if (lowerTopArtists.some((a) => artistLower.includes(a))) {
            score += kind === 'artist' ? 5.5 : 4.0;
          }
          if (t.genre && lowerTopGenres.some((g) => t.genre!.toLowerCase().includes(g))) {
            score += 4.2;
          }
          const year = Number(t.releaseYear || 0);
          if (year >= 2024) score += 2.2;
          else if (year >= 2020) score += 1.2;
          // Small deterministic jitter based on track ID so refresh feels alive
          score += ((t.title.length * 7 + t.artist.length * 3) % 10) * 0.15;

          const existing = candidateMap.get(t.id);
          if (!existing || score > existing.score) {
            candidateMap.set(t.id, { track: t, score });
          }
        }
      }

      // Enforce diversity: max 2 songs per artist in Made for You mix
      const sortedCandidates = [...candidateMap.values()].sort((a, b) => b.score - a.score);
      const madeForYou: Track[] = [];
      const seenTitleArtist = new Set<string>();
      const artistCounts = new Map<string, number>();

      for (const entry of sortedCandidates) {
        const t = entry.track;
        const dupKey = `${t.title.toLowerCase()}::${t.artist.toLowerCase()}`;
        if (seenTitleArtist.has(dupKey)) continue;
        const aKey = t.artist.toLowerCase();
        const count = artistCounts.get(aKey) || 0;
        if (count >= 2) continue;
        seenTitleArtist.add(dupKey);
        artistCounts.set(aKey, count + 1);
        madeForYou.push(t);
        if (madeForYou.length >= 16) break;
      }

      // Deduplicate recommended albums & skip disliked artists
      const albumSeen = new Set<string>();
      const recommendedAlbums: AlbumSummary[] = [];
      for (const resAlbum of albumSettled) {
        if (resAlbum.status !== 'fulfilled') continue;
        for (const a of resAlbum.value) {
          const aLower = a.artist.toLowerCase();
          if (excludeArtists.has(aLower)) continue;
          if (albumSeen.has(a.id)) continue;
          albumSeen.add(a.id);
          recommendedAlbums.push(a);
          if (recommendedAlbums.length >= 10) break;
        }
        if (recommendedAlbums.length >= 10) break;
      }

      // Build human-readable seed explanation
      const labelParts = [...topArtists.slice(0, 2), ...topGenres.slice(0, 2)];
      const seedLabel = labelParts.slice(0, 3).join(', ');

      const payload: RecommendationsPayload = {
        madeForYou,
        becauseYouLike:
          primaryArtistRaw && becauseTracks.length >= 3
            ? { artist: primaryArtistRaw, tracks: becauseTracks.slice(0, 10) }
            : null,
        recommendedAlbums,
        seedLabel,
      };

      cacheSet(fingerprint, payload, 1000 * 60 * 4);
      res.json(payload);
    } catch (err) {
      console.error('Recommendations error:', err);
      res.status(502).json({ error: 'Unable to compute recommendations right now.' });
    }
  });

  // 3. Album Detail Lookup
  app.get('/api/album/:id', async (req, res) => {
    const id = req.params.id;
    if (!/^\d{1,15}$/.test(id)) {
      return res.status(400).json({ error: 'Invalid album identifier.' });
    }

    const cacheKey = `album-${id}`;
    const cached = cacheGet<AlbumDetail>(cacheKey);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      return res.json(cached);
    }

    try {
      const data = await fetchJson<{ results?: Array<Record<string, unknown>> }>(
        `https://itunes.apple.com/lookup?id=${id}&entity=song&country=US`
      );
      const results = data.results || [];
      const albumItem = results.find((r) => r.wrapperType === 'collection');
      if (!albumItem) {
        return res.status(404).json({ error: 'Album not found.' });
      }
      const tracks = results
        .filter((r) => r.wrapperType === 'track' && r.kind === 'song')
        .map(mapItunesSong);

      const detail: AlbumDetail = {
        ...mapItunesAlbum(albumItem),
        tracks,
        copyright: albumItem.copyright ? String(albumItem.copyright) : undefined,
      };
      cacheSet(cacheKey, detail, 1000 * 60 * 15);
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      res.json(detail);
    } catch (err) {
      console.error('Album lookup error:', err);
      res.status(502).json({ error: 'Unable to load album details.' });
    }
  });

  // 4. Artist Detail Lookup
  app.get('/api/artist/:id', async (req, res) => {
    const id = req.params.id;
    if (!/^\d{1,15}$/.test(id)) {
      return res.status(400).json({ error: 'Invalid artist identifier.' });
    }

    const cacheKey = `artist-v2-${id}`;
    const cached = cacheGet<ArtistDetail>(cacheKey);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      return res.json(cached);
    }

    try {
      const [songsRes, albumsRes] = await Promise.allSettled([
        fetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://itunes.apple.com/lookup?id=${id}&entity=song&limit=25&country=US`
        ),
        fetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://itunes.apple.com/lookup?id=${id}&entity=album&limit=30&country=US`
        ),
      ]);

      const songResults = songsRes.status === 'fulfilled' ? songsRes.value.results || [] : [];
      const albumResults = albumsRes.status === 'fulfilled' ? albumsRes.value.results || [] : [];

      if (songResults.length === 0 && albumResults.length === 0) {
        return res.status(502).json({ error: 'Unable to load artist.' });
      }

      const artistObj =
        songResults.find((r) => r.wrapperType === 'artist') ||
        albumResults.find((r) => r.wrapperType === 'artist');
      const seenTrackKeys = new Set<string>();
      const topTracks: Track[] = [];
      for (const r of songResults) {
        if (r.wrapperType !== 'track' || r.kind !== 'song') continue;
        const mapped = mapItunesSong(r);
        const key = mapped.title
          .toLowerCase()
          .replace(/\s*\((remaster|mono|stereo|live|single|radio edit).*?\)/gi, '')
          .trim();
        if (seenTrackKeys.has(key)) continue;
        seenTrackKeys.add(key);
        topTracks.push(mapped);
        if (topTracks.length >= 20) break;
      }

      const seenAlbumKeys = new Set<string>();
      const albums: AlbumSummary[] = [];
      for (const r of albumResults) {
        if (r.wrapperType !== 'collection') continue;
        const mapped = mapItunesAlbum(r);
        const key = mapped.title
          .toLowerCase()
          .replace(/\s*\((deluxe|expanded|remaster|bonus|collector|anniversary|edition).*?\)/gi, '')
          .replace(/\s*-\s*(single|ep)$/i, '')
          .trim();
        if (seenAlbumKeys.has(key)) continue;
        seenAlbumKeys.add(key);
        albums.push(mapped);
      }

      // Sort albums newest-first for a classic Apple Music discography feel
      albums.sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || ''));

      const detail: ArtistDetail = {
        id,
        name: String(artistObj?.artistName || topTracks[0]?.artist || albums[0]?.artist || 'Artist'),
        genre:
          artistObj?.primaryGenreName
            ? String(artistObj.primaryGenreName)
            : topTracks[0]?.genre || albums[0]?.genre,
        artwork: topTracks[0]?.artworkLarge || topTracks[0]?.artwork || albums[0]?.artwork || '',
        topTracks,
        albums: albums.slice(0, 24),
      };

      cacheSet(cacheKey, detail, 1000 * 60 * 15);
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      res.json(detail);
    } catch (err) {
      console.error('Artist lookup error:', err);
      res.status(502).json({ error: 'Unable to load artist.' });
    }
  });

  // 5. Multi-Tier Full-Track Stream Resolver
  //    Tier 1: Verified 320kbps / 160kbps direct full-length AAC/MP4 stream (native HTML5 audio)
  //    Tier 2: Official YouTube Music videoIds fallback
  interface ResolvedStreamPayload {
    directAudioUrl: string | null;
    directDuration: number | null;
    directBitrate: number | null;
    directProvider: 'direct-aac' | null;
    videoIds: string[];
  }

  function decodeHtmlEntities(str: string): string {
    return str
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&#039;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }

  function normalizeMatchText(str: string): string {
    return decodeHtmlEntities(str)
      .toLowerCase()
      .replace(/\s*[\(\[](feat\.?|ft\.?|with|remaster(?:ed)?|deluxe|explicit|clean|radio edit|album version|single version|bonus track|mono|stereo|from\s+["']?[^)\]]+)[^)\]]*[\)\]]/gi, '')
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const NOISE_VARIANT_REGEX =
    /\b(karaoke|nightcore|slowed|reverb|sped up|speed up|8d audio|lofi|lo fi|piano cover|acoustic cover|guitar cover|cover version|originally performed|tribute|ringtone|techno remix|ambient version|melody karaoke|instrumental version)\b/i;

  async function resolveDirectFullTrack(
    rawTitle: string,
    rawArtist: string,
    expectedDuration?: number
  ): Promise<{ url: string; duration: number; bitrate: number } | null> {
    const cleanTitle = normalizeMatchText(rawTitle);
    const primaryArtist = normalizeMatchText(rawArtist.split(/[,&]|feat\.?|ft\.?/i)[0] || rawArtist);
    const rawTitleLower = rawTitle.toLowerCase();
    if (!cleanTitle) return null;

    const saavnHeaders = {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
      'X-Forwarded-For': '49.36.128.1',
    };

    const queries = [
      `${cleanTitle} ${primaryArtist}`.trim(),
      cleanTitle,
    ].filter((q, idx, arr) => q.length > 0 && arr.indexOf(q) === idx);

    interface SaavnCandidate {
      encUrl: string;
      duration: number;
      has320: boolean;
      score: number;
    }

    const searchResponses = await Promise.allSettled(
      queries.map((q) =>
        fetchJson<{ results?: Array<Record<string, unknown>> }>(
          `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&ctx=web6dot0&n=8&q=${encodeURIComponent(q)}`,
          { headers: saavnHeaders },
          4500
        )
      )
    );

    const seenEnc = new Set<string>();
    const candidates: SaavnCandidate[] = [];

    for (const resItem of searchResponses) {
      if (resItem.status !== 'fulfilled') continue;
      for (const item of resItem.value.results || []) {
        const more = (item.more_info || {}) as Record<string, unknown>;
        const encUrl = String(more.encrypted_media_url || item.encrypted_media_url || '').trim();
        if (!encUrl || seenEnc.has(encUrl)) continue;
        seenEnc.add(encUrl);

        const songNameRaw = decodeHtmlEntities(String(item.song || item.title || ''));
        const songNorm = normalizeMatchText(songNameRaw);
        const artistRaw = decodeHtmlEntities(
          String(
            item.primary_artists ||
              item.singers ||
              (Array.isArray((more.artistMap as Record<string, unknown> | undefined)?.primary_artists)
                ? ((more.artistMap as { primary_artists: Array<{ name?: string }> }).primary_artists)
                    .map((a) => a.name || '')
                    .join(', ')
                : '')
          )
        );
        const artistNorm = normalizeMatchText(artistRaw);
        const duration = Number(item.duration || more.duration || 0);
        if (!songNorm || duration < 45) continue;

        let score = 0;

        // Title similarity
        if (songNorm === cleanTitle) {
          score += 85;
        } else if (songNorm.startsWith(cleanTitle) || cleanTitle.startsWith(songNorm)) {
          score += 55;
        } else {
          const titleWords = cleanTitle.split(' ').filter((w) => w.length > 1);
          const overlap = titleWords.filter((w) => songNorm.includes(w)).length;
          if (titleWords.length > 0 && overlap / titleWords.length >= 0.75) {
            score += 40;
          } else {
            score -= 60;
          }
        }

        // Artist similarity
        if (primaryArtist) {
          const artistWords = primaryArtist.split(' ').filter((w) => w.length > 1);
          if (artistNorm === primaryArtist || artistNorm.includes(primaryArtist)) {
            score += 75;
          } else if (
            artistWords.length > 0 &&
            artistWords.every((w) => artistNorm.includes(w))
          ) {
            score += 60;
          } else if (
            artistWords.length > 0 &&
            artistWords.some((w) => w.length >= 4 && artistNorm.includes(w))
          ) {
            score += 22;
          } else {
            score -= 45;
          }
        }

        // Penalize covers, karaoke, nightcore, slowed, instrumental unless requested
        const combinedMeta = `${songNameRaw} ${artistRaw} ${String(item.album || '')}`;
        if (NOISE_VARIANT_REGEX.test(combinedMeta) && !NOISE_VARIANT_REGEX.test(rawTitleLower)) {
          score -= 110;
        }
        if (/\bremix\b/i.test(songNameRaw) && !/\bremix\b/i.test(rawTitleLower)) {
          score -= 35;
        }
        if (/\blive\b/i.test(songNameRaw) && !/\blive\b/i.test(rawTitleLower)) {
          score -= 20;
        }

        // Duration proximity bonus
        if (expectedDuration && expectedDuration > 45) {
          const diff = Math.abs(duration - expectedDuration);
          if (diff <= 6) score += 25;
          else if (diff <= 15) score += 14;
          else if (diff > 60) score -= 25;
        }

        const has320 = String(item['320kbps'] || more['320kbps'] || '') === 'true';
        if (has320) score += 8;

        if (score >= 90) {
          candidates.push({ encUrl, duration, has320, score });
        }
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const topCandidates = candidates.slice(0, 3);
    if (topCandidates.length === 0) return null;

    const verifyCandidate = async (
      cand: SaavnCandidate
    ): Promise<{ url: string; duration: number; bitrate: number }> => {
      const authRes = await fetchJson<{ auth_url?: string }>(
        `https://www.jiosaavn.com/api.php?__call=song.generateAuthToken&url=${encodeURIComponent(
          cand.encUrl
        )}&bitrate=${cand.has320 ? '320' : '160'}&api_version=4&_format=json&ctx=web6dot0&_marker=0`,
        { headers: saavnHeaders },
        3200
      );
      if (!authRes.auth_url) throw new Error('missing auth_url');
      const parsed = new URL(authRes.auth_url);
      const safePath = parsed.pathname;
      if (!/^\/[a-zA-Z0-9/_-]+\.mp4$/.test(safePath) || safePath.includes('..')) {
        throw new Error('invalid media path');
      }

      const path320 = safePath.replace(/_\d+\.mp4$/, '_320.mp4');
      const path160 = safePath.replace(/_\d+\.mp4$/, '_160.mp4');
      const variants = cand.has320
        ? [
            { url: `https://aac.saavncdn.com${path320}`, bitrate: 320 },
            { url: `https://aac.saavncdn.com${path160}`, bitrate: 160 },
          ]
        : [{ url: `https://aac.saavncdn.com${path160}`, bitrate: 160 }];

      for (const v of variants) {
        const headRes = await fetch(v.url, {
          method: 'HEAD',
          signal: AbortSignal.timeout(2200),
        });
        if (headRes.ok) {
          return {
            url: v.url,
            duration: cand.duration,
            bitrate: v.bitrate,
          };
        }
      }
      throw new Error('no reachable bitrate');
    };

    // Race the top 2 studio-matched candidates and return the FIRST verified HTTP 200 winner immediately
    try {
      return await Promise.any(topCandidates.slice(0, 2).map((cand) => verifyCandidate(cand)));
    } catch {
      if (topCandidates[2]) {
        try {
          return await verifyCandidate(topCandidates[2]);
        } catch {
          return null;
        }
      }
      return null;
    }
  }

  async function resolveYouTubeIds(query: string): Promise<string[]> {
    try {
      const ytRes = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
        method: 'POST',
        signal: AbortSignal.timeout(5500),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': USER_AGENT,
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB_REMIX',
              clientVersion: '1.20240724.01.00',
              hl: 'en',
              gl: 'US',
            },
          },
          query,
          params: 'EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D',
        }),
      });
      const bodyText = await ytRes.text();
      const rawIds = [...bodyText.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1]);
      return [...new Set(rawIds)].slice(0, 6);
    } catch {
      return [];
    }
  }

  const inflightStreamResolves = new Map<string, Promise<ResolvedStreamPayload>>();

  app.get('/api/resolve-stream', async (req, res) => {
    const title = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 120) : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 120) : '';
    const durationParam = Number(req.query.duration);
    const expectedDuration =
      Number.isFinite(durationParam) && durationParam > 30 && durationParam < 3600
        ? Math.round(durationParam)
        : undefined;

    if (!title) {
      return res.status(400).json({ error: 'Track title is required.' });
    }

    const query = `${title} ${artist}`.trim();
    const cacheKey = `stream-v2-${query.toLowerCase()}`;
    const cached = cacheGet<ResolvedStreamPayload>(cacheKey);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.json(cached);
    }

    try {
      let pending = inflightStreamResolves.get(cacheKey);
      if (!pending) {
        pending = (async (): Promise<ResolvedStreamPayload> => {
          const directPromise = resolveDirectFullTrack(title, artist, expectedDuration).catch(
            () => null
          );
          const ytPromise = resolveYouTubeIds(query).catch(() => [] as string[]);

          const direct = await directPromise;
          if (direct) {
            // Return verified 320/160kbps stream immediately; give YT at most 120ms to join, else enrich cache in background
            const quickYt = await Promise.race<string[] | null>([
              ytPromise,
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 120)),
            ]);

            const payload: ResolvedStreamPayload = {
              directAudioUrl: direct.url,
              directDuration: direct.duration,
              directBitrate: direct.bitrate,
              directProvider: 'direct-aac',
              videoIds: quickYt || [],
            };
            cacheSet(cacheKey, payload, 1000 * 60 * 45);

            if (quickYt === null) {
              void ytPromise.then((ids) => {
                if (ids.length > 0) {
                  cacheSet(cacheKey, { ...payload, videoIds: ids }, 1000 * 60 * 45);
                }
              });
            }
            return payload;
          }

          // Tier 2 fallback: wait for YouTube Music IDs if no direct stream was matched
          const videoIds = await ytPromise;
          const payload: ResolvedStreamPayload = {
            directAudioUrl: null,
            directDuration: null,
            directBitrate: null,
            directProvider: null,
            videoIds,
          };
          if (videoIds.length > 0) {
            cacheSet(cacheKey, payload, 1000 * 60 * 45);
          }
          return payload;
        })();

        inflightStreamResolves.set(cacheKey, pending);
        pending.finally(() => {
          inflightStreamResolves.delete(cacheKey);
        });
      }

      const payload = await pending;
      if (payload.directAudioUrl || payload.videoIds.length > 0) {
        res.setHeader('Cache-Control', 'public, max-age=300');
      }
      res.json(payload);
    } catch (err) {
      console.error('Stream resolve error:', err);
      res.json({
        directAudioUrl: null,
        directDuration: null,
        directBitrate: null,
        directProvider: null,
        videoIds: [],
      } satisfies ResolvedStreamPayload);
    }
  });

  // 6. Audius Direct Full-Length Audio Stream Redirect (strictly allowlisted ID & host)
  app.get('/api/audius/stream/:id', (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9]{2,24}$/.test(id)) {
      return res.status(400).json({ error: 'Invalid Audius track ID.' });
    }
    const target = `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=SonoraMusic`;
    res.redirect(302, target);
  });

  // 6b. Safe Offline Audio Download Proxy (strict HTTPS host allowlist, Content-Type & 25 MB cap)
  const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;
  const ALLOWED_DOWNLOAD_HOSTS = [
    'audio-ssl.itunes.apple.com',
    'aac.saavncdn.com',
    'discoveryprovider.audius.co',
    'audius.co',
    'audius.org',
  ];
  const ALLOWED_DOWNLOAD_SUFFIXES = [
    '.mzstatic.com',
    '.apple.com',
    '.audius.co',
    '.audius.org',
    '.audius.community',
    '.monophonic.digital',
    '.audius-content.com',
  ];

  function isPrivateOrInvalidHost(host: string): boolean {
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('[') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return true;
    }
    return false;
  }

  function validateDownloadUrl(raw: string, allowAudiusNodeRedirect = false): URL | null {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:') return null;
      if (parsed.username || parsed.password) return null;
      if (parsed.port && parsed.port !== '443') return null;
      const host = parsed.hostname.toLowerCase();
      if (isPrivateOrInvalidHost(host)) return null;

      const exactAllowed = ALLOWED_DOWNLOAD_HOSTS.includes(host);
      const suffixAllowed = ALLOWED_DOWNLOAD_SUFFIXES.some((s) => host.endsWith(s));
      if (exactAllowed || suffixAllowed) {
        return parsed;
      }
      // Audius content nodes redirect via presigned Cloudflare R2 URLs
      if (allowAudiusNodeRedirect && host.endsWith('.r2.cloudflarestorage.com')) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  app.get('/api/download-audio', async (req, res) => {
    const audiusId = typeof req.query.audiusId === 'string' ? req.query.audiusId.trim() : '';
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';

    let initialUrl: URL | null = null;
    let isAudiusFlow = false;

    if (audiusId) {
      if (!/^[a-zA-Z0-9]{2,24}$/.test(audiusId)) {
        return res.status(400).json({ error: 'Invalid Audius track ID.' });
      }
      isAudiusFlow = true;
      initialUrl = validateDownloadUrl(
        `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(audiusId)}/stream?app_name=SonoraMusic`
      );
    } else if (rawUrl) {
      initialUrl = validateDownloadUrl(rawUrl);
    } else {
      return res.status(400).json({ error: 'Missing audiusId or url parameter.' });
    }

    if (!initialUrl) {
      return res.status(403).json({ error: 'Download source host is not permitted.' });
    }

    const abortController = new AbortController();
    const timeout = setTimeout(() => abortController.abort(), 30000);
    req.on('close', () => abortController.abort());

    try {
      let currentUrl = initialUrl;
      let upstream: Response | null = null;

      for (let hop = 0; hop < 4; hop++) {
        const response = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: abortController.signal,
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'audio/*,*/*;q=0.5',
          },
        });

        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location');
          if (!location) {
            return res.status(502).json({ error: 'Invalid upstream redirect.' });
          }
          const resolvedNext = new URL(location, currentUrl).toString();
          const validatedNext = validateDownloadUrl(resolvedNext, isAudiusFlow);
          if (!validatedNext) {
            return res.status(403).json({ error: 'Redirect target is not permitted.' });
          }
          currentUrl = validatedNext;
          continue;
        }

        upstream = response;
        break;
      }

      if (!upstream || !upstream.ok || !upstream.body) {
        return res.status(502).json({ error: 'Could not retrieve audio file.' });
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const validType =
        contentType.startsWith('audio/') ||
        contentType === 'application/octet-stream' ||
        contentType === 'video/mp4';
      if (!validType) {
        return res.status(502).json({ error: 'Upstream did not return an audio stream.' });
      }

      const contentLengthHeader = Number(upstream.headers.get('content-length') || 0);
      if (contentLengthHeader > MAX_DOWNLOAD_BYTES) {
        return res.status(413).json({ error: 'Audio file exceeds the 25 MB offline limit.' });
      }

      const normalizedType = contentType.includes('m4p') || contentType.includes('m4a') || contentType === 'video/mp4'
        ? 'audio/mp4'
        : contentType.startsWith('audio/')
          ? contentType
          : 'audio/mpeg';
      res.setHeader('Content-Type', normalizedType);
      if (contentLengthHeader > 0) {
        res.setHeader('Content-Length', String(contentLengthHeader));
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      const reader = upstream.body.getReader();
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        received += value.byteLength;
        if (received > MAX_DOWNLOAD_BYTES) {
          await reader.cancel();
          if (!res.headersSent) {
            return res.status(413).json({ error: 'Audio file exceeds offline limit.' });
          }
          res.destroy();
          return;
        }
        res.write(Buffer.from(value));
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        res.status(502).json({
          error: err instanceof Error && err.name === 'AbortError'
            ? 'Download timed out.'
            : 'Audio download failed.',
        });
      } else {
        res.destroy();
      }
    } finally {
      clearTimeout(timeout);
    }
  });

  // 7. Live Global Radio Stations (Radio Browser API)
  app.get('/api/radio', async (req, res) => {
    const rawTag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';
    const tag = /^[a-z0-9 -]{1,32}$/.test(rawTag) ? rawTag : '';
    const cacheKey = `radio-${tag || 'featured'}`;
    const cached = cacheGet<RadioStation[]>(cacheKey);
    if (cached) return res.json({ stations: cached });

    try {
      const endpoint = tag
        ? `https://de1.api.radio-browser.info/json/stations/bytag/${encodeURIComponent(tag)}?limit=24&order=clickcount&reverse=true&hidebroken=true`
        : 'https://de1.api.radio-browser.info/json/stations/topclick/30?hidebroken=true';

      const raw = await fetchJson<Array<Record<string, unknown>>>(endpoint, undefined, 7000);
      const seenNames = new Set<string>();
      const stations: RadioStation[] = [];

      for (const s of raw) {
        const streamUrl = String(s.url_resolved || s.url || '');
        const name = String(s.name || '').trim();
        if (!name || !streamUrl.startsWith('https://') || !isSafeExternalAudioUrl(streamUrl)) {
          continue;
        }
        const key = name.toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);

        const tags = String(s.tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 2)
          .join(' · ');

        stations.push({
          id: String(s.stationuuid || `radio-${stations.length}`),
          name,
          subtitle: tags || String(s.country || 'Live Worldwide Broadcast'),
          genre: tags.split(' · ')[0] || 'Live Radio',
          streamUrl,
          artwork: isSafeExternalAudioUrl(String(s.favicon || '')) ? String(s.favicon) : '',
          country: String(s.country || 'Global'),
          bitrate: Number(s.bitrate) || 128,
          votes: Number(s.votes) || 0,
        });
        if (stations.length >= 16) break;
      }

      cacheSet(cacheKey, stations, 1000 * 60 * 10);
      res.json({ stations });
    } catch (err) {
      console.error('Radio API error:', err);
      res.json({ stations: [] });
    }
  });

  // 8. Time-Synced Lyrics API (LRCLIB)
  app.get('/api/lyrics', async (req, res) => {
    const title = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 140) : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 140) : '';
    const album = typeof req.query.album === 'string' ? req.query.album.trim().slice(0, 140) : '';
    const duration = Number(req.query.duration) || 0;

    if (!title || !artist) {
      return res.json({ found: false, synced: false, lines: [], plainText: '' } satisfies LyricsPayload);
    }

    const cleanTitle = title.replace(/\s*\(feat\..*?\)/gi, '').replace(/\s*\[.*?\]/g, '').trim();
    const cacheKey = `lyrics-${artist.toLowerCase()}-${cleanTitle.toLowerCase()}`;
    const cached = cacheGet<LyricsPayload>(cacheKey);
    if (cached) return res.json(cached);

    try {
      const params = new URLSearchParams({
        artist_name: artist,
        track_name: cleanTitle,
      });
      if (album && album !== 'Single') params.set('album_name', album);
      if (duration > 0) params.set('duration', String(Math.round(duration)));

      let match: Record<string, unknown> | null = null;

      try {
        match = await fetchJson<Record<string, unknown>>(
          `https://lrclib.net/api/get?${params.toString()}`,
          undefined,
          5000
        );
      } catch {
        const list = await fetchJson<Array<Record<string, unknown>>>(
          `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${artist}`)}`,
          undefined,
          5000
        );
        match =
          list.find((item) => typeof item.syncedLyrics === 'string' && item.syncedLyrics.length > 0) ||
          list[0] ||
          null;
      }

      if (!match) {
        const empty: LyricsPayload = { found: false, synced: false, lines: [], plainText: '' };
        cacheSet(cacheKey, empty, 1000 * 60 * 30);
        return res.json(empty);
      }

      const syncedRaw = typeof match.syncedLyrics === 'string' ? match.syncedLyrics : '';
      const plainRaw = typeof match.plainLyrics === 'string' ? match.plainLyrics : '';
      const parsedLines = syncedRaw ? parseLrc(syncedRaw) : [];

      const payload: LyricsPayload = {
        found: Boolean(parsedLines.length > 0 || plainRaw || match.instrumental),
        synced: parsedLines.length > 0,
        lines: parsedLines,
        plainText: plainRaw,
        instrumental: Boolean(match.instrumental),
      };

      cacheSet(cacheKey, payload, 1000 * 60 * 60);
      res.setHeader('Cache-Control', 'public, max-age=600');
      res.json(payload);
    } catch {
      res.json({ found: false, synced: false, lines: [], plainText: '' } satisfies LyricsPayload);
    }
  });

  // 9. Siri & Apple Shortcuts JSON Endpoint ("Get Contents of URL" helper)
  app.get('/api/siri', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const rawMode = typeof req.query.mode === 'string' ? req.query.mode.trim().toLowerCase() : 'search';
    const mode = rawMode === 'top' || rawMode === 'radio' ? rawMode : 'search';
    const cacheKey = `siri-${mode}-${rawQ.toLowerCase()}`;
    const cached = cacheGet<Record<string, unknown>>(cacheKey);
    if (cached) return res.json(cached);

    try {
      if (mode === 'radio') {
        const tag = rawQ.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().slice(0, 32);
        const endpoint = tag
          ? `https://de1.api.radio-browser.info/json/stations/bytag/${encodeURIComponent(tag)}?limit=8&order=clickcount&reverse=true&hidebroken=true`
          : 'https://de1.api.radio-browser.info/json/stations/topclick/10?hidebroken=true';
        const raw = await fetchJson<Array<Record<string, unknown>>>(endpoint, undefined, 6000);
        const stations = raw
          .filter((s) => String(s.url_resolved || s.url || '').startsWith('https://'))
          .slice(0, 5)
          .map((s) => ({
            title: String(s.name || 'Live Station').trim(),
            artist: String(s.country || 'Global Radio'),
            streamUrl: String(s.url_resolved || s.url || ''),
            openUrl: `/?action=play-radio${tag ? `&q=${encodeURIComponent(tag)}` : ''}`,
          }));
        const top = stations[0] || null;
        const payload = {
          ok: true,
          mode: 'radio',
          query: rawQ || 'featured',
          spokenText: top
            ? `Found ${top.title} live from ${top.artist} on Sonora Music.`
            : 'No live radio stations matched right now.',
          topResult: top,
          results: stations,
          openUrl: top?.openUrl || '/?action=play-radio',
        };
        cacheSet(cacheKey, payload, 1000 * 60 * 3);
        return res.json(payload);
      }

      if (mode === 'top' || !rawQ) {
        const feed = await fetchJson<{ feed?: { results?: Array<Record<string, unknown>> } }>(
          'https://rss.applemarketingtools.com/api/v2/us/music/most-played/10/songs.json',
          undefined,
          6000
        );
        const items = (feed.feed?.results || []).slice(0, 5).map((r) => ({
          id: `apple-${String(r.id || '')}`,
          title: String(r.name || ''),
          artist: String(r.artistName || ''),
          artwork: String(r.artworkUrl100 || '').replace(/\/\d+x\d+bb\./i, '/512x512bb.'),
          openUrl: `/?action=play&q=${encodeURIComponent(`${String(r.name || '')} ${String(r.artistName || '')}`)}`,
        }));
        const top = items[0] || null;
        const payload = {
          ok: true,
          mode: 'top',
          query: '',
          spokenText: top
            ? `The top song right now is ${top.title} by ${top.artist}.`
            : 'Top charts are unavailable right now.',
          topResult: top,
          results: items,
          openUrl: top?.openUrl || '/?action=play-discovery',
        };
        cacheSet(cacheKey, payload, 1000 * 60 * 5);
        return res.json(payload);
      }

      const encoded = encodeURIComponent(rawQ);
      const data = await fetchJson<{ results?: Array<Record<string, unknown>> }>(
        `https://itunes.apple.com/search?term=${encoded}&entity=song&limit=5&country=US`,
        undefined,
        6000
      );
      const results = (data.results || [])
        .filter((r) => r.trackId && r.trackName)
        .map((r) => {
          const track = mapItunesSong(r);
          return {
            id: track.id,
            title: track.title,
            artist: track.artist,
            album: track.album,
            artwork: track.artworkLarge || track.artwork,
            previewUrl: track.previewUrl || null,
            openUrl: `/?action=play&q=${encodeURIComponent(`${track.title} ${track.artist}`)}`,
          };
        });
      const top = results[0] || null;
      const payload = {
        ok: true,
        mode: 'search',
        query: rawQ,
        spokenText: top
          ? `Playing ${top.title} by ${top.artist} on Sonora Music.`
          : `I couldn't find any songs matching ${rawQ}.`,
        topResult: top,
        results,
        openUrl: top?.openUrl || `/?action=open-search&q=${encoded}`,
      };
      cacheSet(cacheKey, payload, 1000 * 60 * 2);
      res.json(payload);
    } catch {
      res.status(502).json({
        ok: false,
        mode,
        query: rawQ,
        spokenText: 'Sonora Music is having trouble reaching the catalog right now.',
        topResult: null,
        results: [],
        openUrl: '/?action=play-discovery',
      });
    }
  });

  // Frontend serving (Vite dev middleware or production static build)
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sonora Music running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
