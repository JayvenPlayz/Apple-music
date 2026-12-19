export interface AmbientPalette {
  primary: string;
  secondary: string;
  tertiary: string;
  bottomTone: string; // Harmonious muted color sampled from lower artwork edge for seamless melt
}

const DEFAULT_PALETTES: AmbientPalette[] = [
  { primary: '#8F1D3A', secondary: '#261447', tertiary: '#1B3A5C', bottomTone: '#2E3440' },
  { primary: '#1E3C72', secondary: '#4A1942', tertiary: '#0F2027', bottomTone: '#31424E' },
  { primary: '#6B2D5C', secondary: '#B8336A', tertiary: '#1B1F3B', bottomTone: '#392B3D' },
  { primary: '#134E5E', secondary: '#3B1D5E', tertiary: '#141E30', bottomTone: '#2E3E47' },
  { primary: '#7B2C1B', secondary: '#2B193D', tertiary: '#12263A', bottomTone: '#3F2D2C' },
];

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getDeterministicPalette(seed: string): AmbientPalette {
  return DEFAULT_PALETTES[hashSeed(seed || 'sonora') % DEFAULT_PALETTES.length];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

function formatHsl(h: number, s: number, l: number): string {
  return `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;
}

const paletteCache = new Map<string, AmbientPalette>();
const inflightPalettes = new Map<string, Promise<AmbientPalette>>();
const MAX_PALETTE_CACHE = 120;

function toSmallSampleUrl(url: string): string {
  // Sample a lightweight 100x100 thumbnail instead of downloading a 600–1000px image for a 24x24 canvas
  return /mzstatic\.com/i.test(url)
    ? url.replace(/\/\d+x\d+(bb)?\./i, '/100x100bb.')
    : url;
}

function storePalette(key: string, pal: AmbientPalette): AmbientPalette {
  if (paletteCache.size >= MAX_PALETTE_CACHE) {
    const oldest = paletteCache.keys().next().value;
    if (oldest) paletteCache.delete(oldest);
  }
  paletteCache.set(key, pal);
  return pal;
}

export function extractPaletteFromImage(url: string, seed: string): Promise<AmbientPalette> {
  const fallback = getDeterministicPalette(seed);
  if (!url) return Promise.resolve(fallback);

  const sampleUrl = toSmallSampleUrl(url);
  const cached = paletteCache.get(sampleUrl);
  if (cached) return Promise.resolve(cached);

  const pending = inflightPalettes.get(sampleUrl);
  if (pending) return pending;

  const task = new Promise<AmbientPalette>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';

    const finish = (pal: AmbientPalette, cacheResult = false) => {
      inflightPalettes.delete(sampleUrl);
      resolve(cacheResult ? storePalette(sampleUrl, pal) : pal);
    };

    const timer = window.setTimeout(() => finish(fallback), 2200);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(fallback);
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const samples: Array<[number, number, number]> = [];
        let br = 0;
        let bg = 0;
        let bb = 0;
        let bCount = 0;

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            // Collect bottom band average for seamless progressive melt
            if (y >= Math.floor(size * 0.68)) {
              br += r;
              bg += g;
              bb += b;
              bCount++;
            }

            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const sat = max === 0 ? 0 : (max - min) / max;
            if (max > 35 && (sat > 0.14 || max > 95)) {
              samples.push([r, g, b]);
            }
          }
        }

        if (samples.length < 3) return finish(fallback, true);

        const clampPrimary = ([r, g, b]: [number, number, number]) => {
          const [h, s, l] = rgbToHsl(r, g, b);
          return formatHsl(h, Math.min(72, Math.max(24, s * 1.05)), Math.min(46, Math.max(22, l * 0.85)));
        };

        const c1 = samples[0];
        const c2 = samples[Math.floor(samples.length / 2)];
        const c3 = samples[samples.length - 1];

        let bottomTone = fallback.bottomTone;
        if (bCount > 0) {
          const avgR = br / bCount;
          const avgG = bg / bCount;
          const avgB = bb / bCount;
          const [bh, bs, bl] = rgbToHsl(avgR, avgG, avgB);
          // Luminous, calm mid-dark slate/tinted tone matching Apple Music iOS 26/27 reference
          bottomTone = formatHsl(
            bh,
            Math.min(34, Math.max(10, bs * 0.72)),
            Math.min(34, Math.max(22, bl * 0.62 + 8))
          );
        }

        finish(
          {
            primary: clampPrimary(c1),
            secondary: clampPrimary(c2),
            tertiary: clampPrimary(c3),
            bottomTone,
          },
          true
        );
      } catch {
        finish(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      finish(fallback);
    };

    img.src = sampleUrl;
  });

  inflightPalettes.set(sampleUrl, task);
  return task;
}
