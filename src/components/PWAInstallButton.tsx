import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const BANNER_DISMISSED_KEY = 'sonora_a2hs_banner_dismissed_v1';

interface PWAInstallButtonProps {
  variant?: 'orb' | 'card' | 'banner';
}

export function PWAInstallButton({ variant = 'orb' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Hide once already launched as an installed Home Screen app
  if (isInstalled) return null;

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const shareUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(BANNER_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const guideModal = showGuide && (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add Sonora to Home Screen"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-md p-4"
      onClick={() => setShowGuide(false)}
    >
      <div
        className="w-full max-w-sm rounded-[30px] p-5 liquid-glass-sheet text-zinc-950 dark:text-white space-y-4 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/apple-touch-icon.png"
              alt="Sonora icon"
              className="w-12 h-12 rounded-[13px] shadow-md shrink-0"
            />
            <div>
              <h3 className="text-base font-bold tracking-tight">Add to Home Screen</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Full-screen app on iPhone, iPad &amp; Android
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label="Close install instructions"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-black/5 dark:bg-white/10"
          >
            <X size={16} />
          </button>
        </div>

        {isInIframe && (
          <div className="p-3 rounded-2xl bg-[#FA2D48]/10 border border-[#FA2D48]/25 text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">
            You’re inside a preview frame. Copy the link below and open it directly in{' '}
            <span className="font-semibold">Safari</span> (iPhone/iPad) or{' '}
            <span className="font-semibold">Chrome</span> (Android) to add it to your Home Screen.
          </div>
        )}

        <ol className="space-y-3 text-sm text-zinc-800 dark:text-zinc-200">
          <li className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-xl bg-[#FA2D48]/12 text-[#FA2D48] flex items-center justify-center shrink-0 mt-0.5">
              <Share size={15} />
            </span>
            <p className="leading-snug">
              {isIOS
                ? 'Open this page in Safari on iPhone or iPad and tap the Share button.'
                : 'Open this link in Safari (iPhone/iPad) or Chrome (Android) and tap Share / Menu.'}
            </p>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-xl bg-[#FA2D48]/12 text-[#FA2D48] flex items-center justify-center shrink-0 mt-0.5">
              <PlusSquare size={15} />
            </span>
            <p className="leading-snug">
              Tap <span className="font-semibold">Add to Home Screen</span>, then confirm{' '}
              <span className="font-semibold">Add</span>.
            </p>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-xl bg-[#FA2D48]/12 text-[#FA2D48] flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone size={15} />
            </span>
            <p className="leading-snug">
              Launch <span className="font-semibold">Sonora</span> from your Home Screen for full-screen playback with AirPods, Lock Screen &amp; Siri Shortcuts.
            </p>
          </li>
        </ol>

        <div className="flex items-center gap-2 pt-1">
          {shareUrl && (
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="flex-1 h-11 rounded-2xl bg-black/5 dark:bg-white/10 text-zinc-900 dark:text-white text-sm font-semibold hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
            >
              {copied ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
              <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="flex-1 h-11 rounded-2xl bg-[#FA2D48] text-white text-sm font-semibold hover:bg-[#E0203B] active:scale-[0.98] transition-all"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );

  if (variant === 'banner') {
    if (bannerDismissed) return null;
    return (
      <>
        <div className="rounded-[22px] p-3 border border-[#FA2D48]/25 bg-[#FA2D48]/10 dark:bg-[#FA2D48]/12 flex items-center gap-3">
          <img
            src="/apple-touch-icon.png"
            alt="Sonora"
            className="w-10 h-10 rounded-[11px] shadow-sm shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-bold text-zinc-950 dark:text-white truncate">
              Add to Home Screen
            </p>
            <p className="text-[11.5px] text-zinc-600 dark:text-zinc-300 truncate">
              Full-screen app on iPhone &amp; iPad
            </p>
          </div>
          <button
            type="button"
            onClick={handleAction}
            className="h-8 px-3.5 rounded-full bg-[#FA2D48] text-white text-xs font-semibold hover:bg-[#E0203B] active:scale-95 transition-all shrink-0"
          >
            {isInstallable ? 'Install' : 'Add'}
          </button>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss Add to Home Screen banner"
            className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-500 hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
          >
            <X size={14} />
          </button>
        </div>
        {guideModal}
      </>
    );
  }

  if (variant === 'card') {
    return (
      <>
        <button
          type="button"
          onClick={handleAction}
          className="w-full mb-5 p-3.5 rounded-2xl border border-[#FA2D48]/30 bg-[#FA2D48]/10 hover:bg-[#FA2D48]/15 flex items-center justify-between gap-3 text-left transition-colors active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/apple-touch-icon.png"
              alt="Sonora"
              className="w-10 h-10 rounded-[11px] shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                {isInstallable ? 'Install Sonora App' : 'Add to Home Screen'}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 truncate">
                Full-screen iPhone &amp; iPad app with icon
              </p>
            </div>
          </div>
          <span className="w-8 h-8 rounded-full bg-[#FA2D48] text-white flex items-center justify-center shrink-0">
            <Download size={15} />
          </span>
        </button>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        aria-label="Add Sonora to Home Screen"
        title="Add to Home Screen"
        className="w-9 h-9 rounded-full liquid-glass-orb flex items-center justify-center text-[#FA2D48] hover:scale-105 active:scale-95 transition-transform apple-spring"
      >
        <Download size={16} strokeWidth={2.2} />
      </button>
      {guideModal}
    </>
  );
}
