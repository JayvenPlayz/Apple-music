import type { DownloadedTrackMeta, LyricsPayload, Track } from '../types/music';
import { apiUrl, fetchTrackLyrics, resolveFullTrackIds } from './api';

const DB_NAME = 'sonora_offline_v1';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

export interface DownloadedRecord {
  id: string;
  track: Track;
  blob: Blob;
  lyrics: LyricsPayload | null;
  sizeBytes: number;
  downloadedAt: number;
  isFullTrack: boolean;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Offline storage is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline library.'));
  });
}

function toMeta(rec: DownloadedRecord): DownloadedTrackMeta {
  return {
    track: rec.track,
    sizeBytes: rec.sizeBytes,
    downloadedAt: rec.downloadedAt,
    isFullTrack: rec.isFullTrack,
    hasLyrics: Boolean(rec.lyrics?.found),
  };
}

export function canDownloadTrack(track: Track): boolean {
  if (track.isLive || track.source === 'radio') return false;
  if (track.source === 'audius' && track.audiusId) return true;
  if (track.source === 'apple' || track.previewUrl) return true;
  return false;
}

export async function listDownloadedMeta(): Promise<DownloadedTrackMeta[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result || []) as DownloadedRecord[];
        const metas = records.map(toMeta).sort((a, b) => b.downloadedAt - a.downloadedAt);
        resolve(metas);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getDownloadedRecord(trackId: string): Promise<DownloadedRecord | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(trackId);
      req.onsuccess = () => resolve((req.result as DownloadedRecord) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveDownloadedRecord(record: DownloadedRecord): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Could not save offline file.'));
  });
}

export async function deleteDownloadedTrack(trackId: string): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(trackId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function clearAllDownloads(): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function downloadTrackWithProgress(
  track: Track,
  onProgress: (pct: number) => void
): Promise<DownloadedTrackMeta> {
  if (!canDownloadTrack(track)) {
    throw new Error('This track cannot be saved offline.');
  }

  onProgress(5);

  let isFullTrack = track.source === 'audius' && Boolean(track.audiusId);
  let targetUrl = track.previewUrl || '';

  // For Apple catalog tracks, resolve the full-length 320kbps direct AAC stream first
  if (!isFullTrack && track.source === 'apple') {
    try {
      const resolved = await resolveFullTrackIds(track.title, track.artist, track.duration);
      if (resolved.directAudioUrl) {
        targetUrl = resolved.directAudioUrl;
        isFullTrack = true;
      }
    } catch {
      // Fall back to previewUrl if available
    }
  }

  if (!isFullTrack && !targetUrl) {
    throw new Error('No downloadable stream available for this track.');
  }

  const proxyUrl = apiUrl(
    track.source === 'audius' && track.audiusId
      ? `/api/download-audio?audiusId=${encodeURIComponent(track.audiusId)}`
      : `/api/download-audio?url=${encodeURIComponent(targetUrl)}`
  );

  // Fetch audio bytes and time-synced lyrics concurrently
  const lyricsPromise = fetchTrackLyrics(track).catch(() => null);

  const response = await fetch(proxyUrl);
  if (!response.ok) {
    let msg = 'Could not download audio.';
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson.error) msg = errJson.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(msg);
  }

  const contentType = response.headers.get('content-type') || (isFullTrack ? 'audio/mpeg' : 'audio/mp4');
  const totalBytes = Number(response.headers.get('content-length') || 0);

  let blob: Blob;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: BlobPart[] = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      chunks.push(value);
      received += value.byteLength;
      if (totalBytes > 0) {
        onProgress(Math.min(94, Math.max(8, Math.round((received / totalBytes) * 90) + 5)));
      } else {
        // Estimate smooth progress when upstream omits Content-Length
        const estTotal = isFullTrack ? 4 * 1024 * 1024 : 520 * 1024;
        onProgress(Math.min(92, Math.max(10, Math.round((received / estTotal) * 84) + 8)));
      }
    }
    blob = new Blob(chunks, { type: contentType });
  } else {
    blob = await response.blob();
    onProgress(92);
  }

  if (blob.size < 1024) {
    throw new Error('Downloaded audio file was empty.');
  }

  const lyrics = await lyricsPromise;
  const record: DownloadedRecord = {
    id: track.id,
    track,
    blob,
    lyrics,
    sizeBytes: blob.size,
    downloadedAt: Date.now(),
    isFullTrack,
  };

  await saveDownloadedRecord(record);
  onProgress(100);
  return toMeta(record);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
