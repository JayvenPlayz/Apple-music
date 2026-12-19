import React, { useEffect, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ArtworkImage } from './ArtworkImage';

interface IPhoneFrameProps {
  children: React.ReactNode;
  isNowPlayingOpen: boolean;
  onTapDynamicIsland: () => void;
}

function formatClock(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes().toString().padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m}`;
}

export function IPhoneFrame({
  children,
  isNowPlayingOpen,
  onTapDynamicIsland,
}: IPhoneFrameProps) {
  const { currentTrack, isPlaying, palette, theme } = usePlayer();
  const { isInstalled: isStandalone } = usePWAInstall();
  const [clock, setClock] = useState(() => formatClock(new Date()));
  const [expandedDesktop, setExpandedDesktop] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClock(new Date())), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Force crisp white status bar icons over the dark Now Playing artwork or dark mode
  const lightStatusIcons = isNowPlayingOpen || theme === 'dark';
  const showIslandActivity = Boolean(currentTrack) && !isNowPlayingOpen;

  // True full-screen edge-to-edge shell when launched from iPhone Home Screen / installed PWA
  if (isStandalone) {
    return (
      <div className="relative h-[100dvh] w-full overflow-hidden bg-[#F5F5F7] dark:bg-black text-zinc-950 dark:text-white flex flex-col isolate">
        {children}
      </div>
    );
  }

  if (expandedDesktop) {
    return (
      <div className="relative h-screen w-full bg-[#F5F5F7] dark:bg-black transition-colors duration-300 overflow-hidden">
        <button
          type="button"
          onClick={() => setExpandedDesktop(false)}
          className="hidden sm:flex fixed top-4 right-4 z-[60] items-center gap-1.5 px-3.5 py-2 rounded-full liquid-glass text-xs font-semibold text-zinc-900 dark:text-white hover:scale-105 active:scale-95 transition-transform"
        >
          <Smartphone size={14} />
          <span>iPhone View</span>
        </button>
        <div className="max-w-5xl mx-auto h-full relative flex flex-col overflow-hidden">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[100dvh] w-full flex items-center justify-center sm:py-5 sm:px-4 bg-black sm:bg-[#09090b] overflow-hidden">
      {/* Subtle studio ambient backdrop behind the iPhone on desktop */}
      <div
        aria-hidden="true"
        className="hidden sm:block fixed inset-0 pointer-events-none overflow-hidden"
      >
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[720px] rounded-full blur-[160px] opacity-30 transition-colors duration-1000"
          style={{ backgroundColor: currentTrack ? palette.primary : '#FA2D48' }}
        />
        <div
          className="absolute bottom-0 right-1/4 w-[480px] h-[480px] rounded-full blur-[140px] opacity-20 transition-colors duration-1000"
          style={{ backgroundColor: currentTrack ? palette.secondary : '#261447' }}
        />
      </div>

      {/* Subtle Desktop View Toggle */}
      <button
        type="button"
        onClick={() => setExpandedDesktop(true)}
        className="hidden sm:flex fixed top-4 right-5 z-50 items-center gap-1.5 px-3.5 py-2 rounded-full liquid-glass-dark-control text-xs font-semibold text-white/85 hover:text-white active:scale-95 transition-all"
      >
        <Maximize2 size={13} />
        <span>Expand</span>
      </button>

      {/* iPhone Hardware Chassis */}
      <div className="relative w-full h-[100dvh] sm:w-[412px] sm:h-[852px] sm:max-h-[94dvh] sm:rounded-[56px] sm:p-[11px] sm:iphone-chassis flex flex-col">
        {/* Side Hardware Buttons (Desktop visual polish) */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -left-[3px] top-[128px] w-[3px] h-[30px] rounded-l-sm bg-zinc-400/80"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -left-[3px] top-[178px] w-[3px] h-[56px] rounded-l-sm bg-zinc-400/80"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -left-[3px] top-[248px] w-[3px] h-[56px] rounded-l-sm bg-zinc-400/80"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -right-[3px] top-[204px] w-[3px] h-[86px] rounded-r-sm bg-zinc-400/80"
        />

        {/* Inner OLED Display Screen */}
        <div className="relative flex-1 w-full h-full sm:rounded-[45px] overflow-hidden bg-[#F5F5F7] dark:bg-black text-zinc-950 dark:text-white flex flex-col isolate">
          {/* Authentic iOS Status Bar + Interactive Dynamic Island (desktop hardware preview only) */}
          <div
            className={`hidden sm:flex absolute top-0 inset-x-0 z-40 h-[52px] px-7 items-center justify-between pointer-events-none select-none transition-colors duration-300 ${
              lightStatusIcons ? 'text-white' : 'text-zinc-950'
            }`}
          >
            {/* Left Time */}
            <span className="text-[15px] font-semibold tracking-tight tabular-nums w-[54px]">
              {clock}
            </span>

            {/* Center Dynamic Island */}
            <button
              type="button"
              onClick={() => {
                if (currentTrack) onTapDynamicIsland();
              }}
              aria-label={currentTrack ? 'Open Now Playing from Dynamic Island' : 'Dynamic Island'}
              className={`pointer-events-auto h-[33px] rounded-full bg-black flex items-center justify-between px-2.5 transition-all duration-300 apple-spring shadow-md ${
                showIslandActivity
                  ? 'w-[146px] hover:scale-[1.03] active:scale-[0.97] cursor-pointer'
                  : 'w-[122px] cursor-default'
              }`}
            >
              {showIslandActivity && currentTrack ? (
                <>
                  <div className="w-[21px] h-[21px] rounded-[6px] overflow-hidden shrink-0">
                    <ArtworkImage
                      src={currentTrack.artwork}
                      alt=""
                      className="w-full h-full"
                      iconSize={10}
                    />
                  </div>
                  <div className="flex items-end gap-[2px] h-3 pr-0.5">
                    <span
                      className={`w-[2.5px] rounded-full bg-[#FA2D48] ${
                        isPlaying ? 'h-full eq-bar-1' : 'h-1.5 opacity-60'
                      }`}
                    />
                    <span
                      className={`w-[2.5px] rounded-full bg-[#FA2D48] ${
                        isPlaying ? 'h-full eq-bar-2' : 'h-2.5 opacity-60'
                      }`}
                    />
                    <span
                      className={`w-[2.5px] rounded-full bg-[#FA2D48] ${
                        isPlaying ? 'h-full eq-bar-3' : 'h-1 opacity-60'
                      }`}
                    />
                  </div>
                </>
              ) : (
                <span className="w-full" />
              )}
            </button>

            {/* Right Cellular, Wi-Fi & Battery */}
            <div className="flex items-center justify-end gap-1.5 w-[64px]">
              {/* Cellular Signal */}
              <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor" aria-hidden="true">
                <rect x="0" y="7.5" width="3" height="3.5" rx="0.8" />
                <rect x="4.5" y="5.2" width="3" height="5.8" rx="0.8" />
                <rect x="9" y="2.8" width="3" height="8.2" rx="0.8" />
                <rect x="13.5" y="0.4" width="3" height="10.6" rx="0.8" />
              </svg>
              {/* Wi-Fi */}
              <svg width="15" height="11" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true">
                <path d="M8 9.4a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm-3.5-2.1a5 5 0 0 1 7 0l1.1-1.1a6.6 6.6 0 0 0-9.2 0l1.1 1.1zm-2.4-2.4a8.4 8.4 0 0 1 11.8 0l1.1-1.1a10 10 0 0 0-14 0l1.1 1.1z" />
              </svg>
              {/* Battery */}
              <svg width="24" height="11.5" viewBox="0 0 25 12" fill="none" aria-hidden="true">
                <rect
                  x="0.75"
                  y="0.75"
                  width="20.5"
                  height="10.5"
                  rx="3"
                  stroke="currentColor"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <rect x="2.2" y="2.2" width="17.6" height="7.6" rx="1.7" fill="currentColor" />
                <path
                  d="M22.8 4.2v3.6a1.4 1.4 0 0 0 0-3.6z"
                  fill="currentColor"
                  fillOpacity="0.55"
                />
              </svg>
            </div>
          </div>

          {/* App Viewport Content */}
          {children}

          {/* Bottom iOS Home Indicator (desktop hardware preview only) */}
          <div
            aria-hidden="true"
            className="hidden sm:flex pointer-events-none absolute bottom-[7px] inset-x-0 z-50 justify-center"
          >
            <span
              className={`w-[132px] h-[4.5px] rounded-full transition-colors duration-300 ${
                lightStatusIcons ? 'bg-white/85' : 'bg-zinc-900/75'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
