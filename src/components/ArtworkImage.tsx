import { memo, useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';

interface ArtworkImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackSeed?: string;
  iconSize?: number;
  eager?: boolean;
}

const FALLBACK_GRADIENTS = [
  'from-rose-600/80 via-fuchsia-800/80 to-zinc-900',
  'from-indigo-600/80 via-slate-800/80 to-zinc-950',
  'from-amber-600/80 via-rose-800/80 to-zinc-900',
  'from-emerald-700/80 via-teal-900/80 to-zinc-950',
  'from-violet-600/80 via-indigo-900/80 to-zinc-950',
];

function pickGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return FALLBACK_GRADIENTS[Math.abs(hash) % FALLBACK_GRADIENTS.length];
}

export const ArtworkImage = memo(function ArtworkImage({
  src,
  alt,
  className = '',
  fallbackSeed = '',
  iconSize = 24,
  eager = false,
}: ArtworkImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-gradient-to-br ${pickGradient(fallbackSeed || alt)} text-white/75 select-none ${className}`}
      >
        <Music2 size={iconSize} strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-cover bg-zinc-200 dark:bg-zinc-900 ${className}`}
    />
  );
});
