import { useEffect, useRef, useState } from 'react';
import {
  Home,
  LayoutGrid,
  Library,
  Loader2,
  Radio,
  Search,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import type { AppTab } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

function MiniPlayIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7.2 4.3c-1.15-.68-2.6.15-2.6 1.48v12.44c0 1.33 1.45 2.16 2.6 1.48l10.6-6.22a1.71 1.71 0 0 0 0-2.96L7.2 4.3Z" />
    </svg>
  );
}

function MiniPauseIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="5.5" y="4" width="4.8" height="16" rx="1.6" />
      <rect x="13.7" y="4" width="4.8" height="16" rx="1.6" />
    </svg>
  );
}

function MiniFastForwardIcon() {
  return (
    <svg width="21" height="15" viewBox="0 0 36 24" fill="currentColor" aria-hidden="true">
      <path d="M3.6 4.2C2.5 3.55 1.15 4.34 1.15 5.62v12.76c0 1.28 1.35 2.07 2.45 1.42l10.8-6.38a1.64 1.64 0 0 0 0-2.84L3.6 4.2Z" />
      <path d="M18.6 4.2c-1.1-.65-2.45.14-2.45 1.42v12.76c0 1.28 1.35 2.07 2.45 1.42l10.8-6.38a1.64 1.64 0 0 0 0-2.84L18.6 4.2Z" />
    </svg>
  );
}

interface FloatingPlayerAndDockProps {
  activeTab: AppTab;
  isMinimized: boolean;
  onExpandDock: () => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSelectTab: (tab: AppTab) => void;
  onOpenNowPlaying: (panel: 'artwork' | 'lyrics' | 'queue') => void;
}

const MAIN_TABS: Array<{ id: Exclude<AppTab, 'search'>; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'new', label: 'New', icon: LayoutGrid },
  { id: 'radio', label: 'Radio', icon: Radio },
  { id: 'library', label: 'Library', icon: Library },
];

export function FloatingPlayerAndDock({
  activeTab,
  isMinimized,
  onExpandDock,
  searchQuery,
  onSearchQueryChange,
  onSelectTab,
  onOpenNowPlaying,
}: FloatingPlayerAndDockProps) {
  const { currentTrack, isPlaying, isBuffering, togglePlayPause, nextTrack, prevTrack } =
    usePlayer();

  const [lastMainTab, setLastMainTab] = useState<Exclude<AppTab, 'search'>>('home');
  const [shimmerTick, setShimmerTick] = useState(0);

  // Dual-edge elastic droplet state: leading edge races ahead, trailing edge snaps behind
  const prevMainIndexRef = useRef<number>(0);
  const [edgeDir, setEdgeDir] = useState<'right' | 'left'>('right');

  // Velocity-aware drag scrubbing across tabs (only captures pointer AFTER real drag threshold)
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragCenter, setDragCenter] = useState<number | null>(null);
  const [dragVelocity, setDragVelocity] = useState(0);
  const [isDraggingTabs, setIsDraggingTabs] = useState(false);
  const pointerStartXRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const lastMoveRef = useRef<{ x: number; t: number } | null>(null);
  const hasDraggedTabsRef = useRef(false);

  // Mini-player horizontal swipe-to-skip (ref-backed so fast flicks never read stale state)
  const [miniSwipeX, setMiniSwipeX] = useState(0);
  const [isSwipingMini, setIsSwipingMini] = useState(false);
  const miniSwipeXRef = useRef(0);
  const miniStartXRef = useRef<number | null>(null);
  const miniPointerIdRef = useRef<number | null>(null);
  const didSwipeMiniRef = useRef(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const isSearchActive = activeTab === 'search';
  const showInline = isMinimized && !isSearchActive;
  const activeMainIndex = MAIN_TABS.findIndex((t) => t.id === activeTab);

  useEffect(() => {
    if (activeTab !== 'search') {
      setLastMainTab(activeTab);
      const nextIdx = MAIN_TABS.findIndex((t) => t.id === activeTab);
      if (nextIdx >= 0 && nextIdx !== prevMainIndexRef.current) {
        setEdgeDir(nextIdx > prevMainIndexRef.current ? 'right' : 'left');
        prevMainIndexRef.current = nextIdx;
        setShimmerTick((t) => t + 1);
      }
    }
  }, [activeTab]);

  const focusSearchInput = () => {
    try {
      searchInputRef.current?.focus({ preventScroll: true });
    } catch {
      searchInputRef.current?.focus();
    }
  };

  const openSearchTab = () => {
    onSelectTab('search');
    // Focus synchronously inside the user gesture so iOS opens the keyboard cleanly without viewport jump
    focusSearchInput();
  };

  useEffect(() => {
    if (!isSearchActive && document.activeElement === searchInputRef.current) {
      searchInputRef.current?.blur();
    }
  }, [isSearchActive]);

  const getContinuousIndex = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const slotWidth = rect.width / MAIN_TABS.length;
    const relX = clientX - rect.left - slotWidth / 2;
    return Math.max(0, Math.min(MAIN_TABS.length - 1, relX / slotWidth));
  };

  // Delayed pointer capture ensures normal tab clicks ALWAYS fire reliably
  const handleTabPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSearchActive || showInline) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerStartXRef.current = e.clientX;
    activePointerIdRef.current = e.pointerId;
    lastMoveRef.current = { x: e.clientX, t: performance.now() };
    hasDraggedTabsRef.current = false;
  };

  const handleTabPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartXRef.current === null || isSearchActive || showInline) return;
    const dx = Math.abs(e.clientX - pointerStartXRef.current);
    if (!hasDraggedTabsRef.current && dx > 8) {
      hasDraggedTabsRef.current = true;
      setIsDraggingTabs(true);
      try {
        if (activePointerIdRef.current !== null) {
          e.currentTarget.setPointerCapture(activePointerIdRef.current);
        }
      } catch {
        // ignore
      }
    }
    if (hasDraggedTabsRef.current) {
      const now = performance.now();
      if (lastMoveRef.current) {
        const dt = Math.max(8, now - lastMoveRef.current.t);
        const vx = (e.clientX - lastMoveRef.current.x) / dt;
        setDragVelocity(Math.max(-2.0, Math.min(2.0, vx)));
      }
      lastMoveRef.current = { x: e.clientX, t: now };
      setDragCenter(getContinuousIndex(e.clientX));
    }
  };

  const finishTabPointer = (e: React.PointerEvent<HTMLDivElement>, commit: boolean) => {
    if (pointerStartXRef.current === null) return;
    const wasDragging = hasDraggedTabsRef.current;
    if (wasDragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (commit) {
        const targetIdx = Math.round(getContinuousIndex(e.clientX));
        const targetTab = MAIN_TABS[targetIdx];
        if (targetTab && targetTab.id !== activeTab) {
          setEdgeDir(targetIdx > prevMainIndexRef.current ? 'right' : 'left');
          onSelectTab(targetTab.id);
        }
      }
    }
    pointerStartXRef.current = null;
    activePointerIdRef.current = null;
    lastMoveRef.current = null;
    // Clear drag flag after click phase so dragging doesn't trigger a stray click
    window.setTimeout(() => {
      hasDraggedTabsRef.current = false;
    }, 0);
    setIsDraggingTabs(false);
    setDragCenter(null);
    setDragVelocity(0);
  };

  // Delayed pointer capture on mini-player so tapping opens Now Playing cleanly
  const handleMiniPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button[data-control="true"]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    miniStartXRef.current = e.clientX;
    miniPointerIdRef.current = e.pointerId;
    miniSwipeXRef.current = 0;
    didSwipeMiniRef.current = false;
  };

  const handleMiniPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (miniStartXRef.current === null) return;
    const rawDx = e.clientX - miniStartXRef.current;
    if (!didSwipeMiniRef.current && Math.abs(rawDx) > 10) {
      didSwipeMiniRef.current = true;
      setIsSwipingMini(true);
      try {
        if (miniPointerIdRef.current !== null) {
          e.currentTarget.setPointerCapture(miniPointerIdRef.current);
        }
      } catch {
        // ignore
      }
    }
    if (didSwipeMiniRef.current) {
      const damped = Math.max(-72, Math.min(72, rawDx * 0.72));
      miniSwipeXRef.current = damped;
      setMiniSwipeX(damped);
    }
  };

  const handleMiniPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (miniStartXRef.current === null) return;
    const didSwipe = didSwipeMiniRef.current;
    const finalSwipeX = miniSwipeXRef.current;
    if (didSwipe) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    miniStartXRef.current = null;
    miniPointerIdRef.current = null;
    miniSwipeXRef.current = 0;
    setIsSwipingMini(false);
    setMiniSwipeX(0);

    if (didSwipe) {
      if (finalSwipeX < -34) {
        nextTrack();
      } else if (finalSwipeX > 34) {
        prevTrack();
      }
      window.setTimeout(() => {
        didSwipeMiniRef.current = false;
      }, 0);
    }
  };

  // Dual-edge percentage droplet bounds (permanently mounted — zero flicker!)
  const slotPct = 100 / MAIN_TABS.length;
  const targetIdx =
    activeMainIndex >= 0 ? activeMainIndex : MAIN_TABS.findIndex((t) => t.id === lastMainTab);

  let lensLeftPct = targetIdx * slotPct;
  let lensRightPct = (MAIN_TABS.length - 1 - targetIdx) * slotPct;

  if (isDraggingTabs && dragCenter !== null) {
    const stretchLeft = dragVelocity > 0 ? Math.min(10, dragVelocity * 6) : 0;
    const stretchRight = dragVelocity < 0 ? Math.min(10, -dragVelocity * 6) : 0;
    lensLeftPct = Math.max(0, dragCenter * slotPct - stretchLeft);
    lensRightPct = Math.max(0, (MAIN_TABS.length - 1 - dragCenter) * slotPct - stretchRight);
  }

  const leadingTransition = '220ms cubic-bezier(0.22, 1.15, 0.36, 1)';
  const trailingTransition = '420ms cubic-bezier(0.30, 1.20, 0.36, 1)';
  const leftTransition = edgeDir === 'left' ? leadingTransition : trailingTransition;
  const rightTransition = edgeDir === 'right' ? leadingTransition : trailingTransition;

  const highlightedIndex = dragCenter !== null ? Math.round(dragCenter) : activeMainIndex;
  const ContextTabIcon = MAIN_TABS.find((t) => t.id === lastMainTab)?.icon || Home;

  // Matching calc(% + px) units in every state guarantees smooth 60fps CSS interpolation in Safari & Chrome
  const isLeftCollapsed = isSearchActive || showInline;
  const miniInlineActive = showInline && Boolean(currentTrack);

  const navStyle: React.CSSProperties = isSearchActive
    ? { left: '0px', right: 'calc(100% - 58px)', top: '0px', height: '58px' }
    : showInline
      ? { left: '0px', right: 'calc(100% - 52px)', top: '3px', height: '52px' }
      : { left: '0px', right: 'calc(0% + 66px)', top: '0px', height: '58px' };

  const searchStyle: React.CSSProperties = isSearchActive
    ? { left: 'calc(0% + 66px)', right: '0px', top: '0px', height: '58px' }
    : showInline
      ? { left: 'calc(100% - 52px)', right: '0px', top: '3px', height: '52px' }
      : { left: 'calc(100% - 58px)', right: '0px', top: '0px', height: '58px' };

  const miniStyle: React.CSSProperties = {
    left: miniInlineActive ? 'calc(0% + 60px)' : 'calc(0% + 0px)',
    right: miniInlineActive ? 'calc(0% + 60px)' : 'calc(0% + 0px)',
    top: '0px',
    height: miniInlineActive ? '52px' : '54px',
    transform: `translate3d(${miniSwipeX}px, ${miniInlineActive ? '3px' : '-62px'}, 0)`,
    transition: isSwipingMini
      ? 'left 360ms cubic-bezier(0.22, 1, 0.36, 1), right 360ms cubic-bezier(0.22, 1, 0.36, 1), height 360ms cubic-bezier(0.22, 1, 0.36, 1)'
      : undefined,
  };

  return (
    <div className="absolute bottom-[max(14px,env(safe-area-inset-bottom))] sm:bottom-[18px] inset-x-3 z-20 h-[58px] pointer-events-none select-none">
      {/* ====================================================================
          PERSISTENT LIQUID GLASS MINI-PLAYER
          (Floats above in Expanded & Search; glides inline when scrolled down)
          ==================================================================== */}
      {currentTrack && (
        <div
          onPointerDown={handleMiniPointerDown}
          onPointerMove={handleMiniPointerMove}
          onPointerUp={handleMiniPointerEnd}
          onPointerCancel={handleMiniPointerEnd}
          style={miniStyle}
          className={`pointer-events-auto absolute rounded-full liquid-glass flex items-center touch-pan-y cursor-pointer overflow-hidden ${
            isSwipingMini ? '' : 'liquid-morph-mini active:scale-[0.98]'
          } ${miniInlineActive ? 'px-2 gap-1.5' : 'px-2.5 gap-2.5'}`}
        >
          <button
            type="button"
            onClick={() => {
              if (!didSwipeMiniRef.current) onOpenNowPlaying('artwork');
            }}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
          >
            <div
              className={`rounded-[10px] overflow-hidden shrink-0 shadow-sm ring-1 ring-black/5 dark:ring-white/10 transition-all duration-300 ${
                miniInlineActive ? 'w-[34px] h-[34px]' : 'w-[38px] h-[38px]'
              }`}
            >
              <ArtworkImage
                src={currentTrack.artwork}
                alt={currentTrack.title}
                className="w-full h-full"
                iconSize={14}
              />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <p
                className={`font-semibold tracking-[-0.012em] text-zinc-950 dark:text-white truncate leading-tight transition-all duration-300 ${
                  miniInlineActive ? 'text-[13px]' : 'text-[13.5px]'
                }`}
              >
                {currentTrack.title}
              </p>
              <p
                className={`text-[11.5px] text-zinc-600/90 dark:text-zinc-300/80 truncate leading-tight transition-all duration-200 ${
                  miniInlineActive ? 'h-0 opacity-0 mt-0' : 'h-4 opacity-100 mt-0.5'
                }`}
              >
                {currentTrack.artist}
              </p>
            </div>
          </button>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              data-control="true"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className={`rounded-full flex items-center justify-center text-zinc-950 dark:text-white active:scale-85 transition-all ${
                miniInlineActive ? 'w-9 h-9' : 'w-10 h-10'
              }`}
            >
              {isBuffering ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isPlaying ? (
                <MiniPauseIcon />
              ) : (
                <MiniPlayIcon />
              )}
            </button>

            <button
              type="button"
              data-control="true"
              onClick={nextTrack}
              aria-label="Next Track"
              tabIndex={miniInlineActive ? -1 : 0}
              className={`rounded-full flex items-center justify-center text-zinc-950 dark:text-white active:scale-85 transition-all overflow-hidden ${
                miniInlineActive
                  ? 'w-0 opacity-0 scale-50 pointer-events-none'
                  : 'w-9 h-9 opacity-100 scale-100'
              }`}
            >
              <MiniFastForwardIcon />
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
          LEFT MORPHING TAB CAPSULE <-> COMPACT ACTIVE-TAB ORB
          ==================================================================== */}
      <nav
        aria-label="Primary navigation"
        style={navStyle}
        className={`pointer-events-auto absolute rounded-full liquid-glass liquid-morph-bar overflow-hidden ${
          isLeftCollapsed ? 'cursor-pointer active:scale-90' : ''
        } ${isDraggingTabs ? 'scale-[1.03]' : 'scale-100'}`}
        onClick={() => {
          if (isSearchActive) {
            onSelectTab(lastMainTab);
          } else if (showInline) {
            onExpandDock();
          }
        }}
      >
        {/* Specular shimmer sweep when switching tabs */}
        {!isLeftCollapsed && shimmerTick > 0 && (
          <div
            key={`shimmer-${shimmerTick}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 dark:via-white/25 to-transparent animate-glass-shimmer"
          />
        )}

        {/* Collapsed Orb Icon */}
        <div
          className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ${
            isLeftCollapsed
              ? 'opacity-100 scale-100 delay-75 pointer-events-auto'
              : 'opacity-0 scale-75 pointer-events-none'
          }`}
        >
          <button
            type="button"
            tabIndex={isLeftCollapsed ? 0 : -1}
            aria-label={isSearchActive ? `Return to ${lastMainTab}` : 'Expand tab bar'}
            onClick={(e) => {
              e.stopPropagation();
              if (isSearchActive) {
                onSelectTab(lastMainTab);
              } else {
                onExpandDock();
              }
            }}
            className={`w-full h-full flex items-center justify-center ${
              showInline ? 'text-[#FA2D48]' : 'text-zinc-900 dark:text-white'
            }`}
          >
            <ContextTabIcon size={20} strokeWidth={showInline ? 2.3 : 2.1} />
          </button>
        </div>

        {/* Expanded 4-Tab Track + Permanently-Mounted Dual-Edge Droplet Lens */}
        <div
          ref={trackRef}
          onPointerDown={handleTabPointerDown}
          onPointerMove={handleTabPointerMove}
          onPointerUp={(e) => finishTabPointer(e, true)}
          onPointerCancel={(e) => finishTabPointer(e, false)}
          className={`absolute inset-[5px] grid grid-cols-4 items-center touch-none transition-opacity ${
            isLeftCollapsed
              ? 'opacity-0 duration-100 pointer-events-none'
              : 'opacity-100 duration-200 delay-75 pointer-events-auto'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 rounded-full"
            style={{
              left: `${lensLeftPct}%`,
              right: `${lensRightPct}%`,
              transition: isDraggingTabs
                ? 'none'
                : `left ${leftTransition}, right ${rightTransition}, transform 240ms cubic-bezier(0.22, 1.25, 0.36, 1)`,
              transform: isDraggingTabs ? 'scaleY(1.10)' : 'scaleY(1)',
            }}
          >
            <div
              className={`w-full h-full rounded-full liquid-glass-active-lens transition-shadow duration-200 ${
                isDraggingTabs ? 'liquid-glass-active-lens-lifted' : ''
              }`}
            />
          </div>

          {MAIN_TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const active = !isLeftCollapsed && highlightedIndex === idx;
            return (
              <button
                key={tab.id}
                type="button"
                tabIndex={isLeftCollapsed ? -1 : 0}
                onClick={() => {
                  if (!hasDraggedTabsRef.current) onSelectTab(tab.id);
                }}
                className={`relative z-10 h-full rounded-full flex flex-col items-center justify-center gap-[3px] transition-all duration-200 active:scale-90 ${
                  active
                    ? 'text-[#FA2D48]'
                    : 'text-zinc-800/85 dark:text-zinc-200/85 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <Icon
                  size={19}
                  strokeWidth={active ? 2.35 : 1.85}
                  className={`transition-transform duration-300 apple-spring ${
                    active ? 'scale-[1.12]' : 'scale-100'
                  } ${
                    active && (tab.id === 'home' || tab.id === 'new') ? 'fill-current' : ''
                  }`}
                />
                <span
                  className={`text-[10px] font-semibold leading-none tracking-[-0.01em] transition-transform duration-300 apple-spring ${
                    active ? 'scale-[1.05]' : 'scale-100'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ====================================================================
          RIGHT MORPHING SEARCH ORB <-> FULL-WIDTH GLASS SEARCH INPUT PILL
          ==================================================================== */}
      <div
        style={searchStyle}
        className={`pointer-events-auto absolute rounded-full liquid-glass liquid-morph-bar overflow-hidden ${
          isSearchActive ? '' : 'cursor-pointer active:scale-90'
        }`}
        onClick={() => {
          if (!isSearchActive) {
            openSearchTab();
          } else {
            focusSearchInput();
          }
        }}
      >
        {/* Collapsed Search Magnifying-Glass Orb Layer */}
        <div
          className={`absolute inset-0 flex items-center justify-center liquid-morph-fade ${
            isSearchActive
              ? 'opacity-0 scale-75 pointer-events-none'
              : 'opacity-100 scale-100 pointer-events-auto'
          }`}
        >
          <button
            type="button"
            tabIndex={isSearchActive ? -1 : 0}
            onClick={(e) => {
              e.stopPropagation();
              openSearchTab();
            }}
            aria-label="Search"
            className="w-full h-full flex items-center justify-center text-zinc-900 dark:text-white"
          >
            <Search size={showInline ? 19 : 21} strokeWidth={2.25} />
          </button>
        </div>

        {/* Expanded Glass Search Input Layer (permanently mounted so focus is instant & text never squishes) */}
        <div
          className={`absolute inset-0 flex items-center px-4 gap-2.5 transition-opacity duration-200 ${
            isSearchActive
              ? 'opacity-100 delay-75 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          <Search size={19} strokeWidth={2.2} className="text-[#FA2D48] shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            tabIndex={isSearchActive ? 0 : -1}
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onSearchQueryChange('');
                onSelectTab(lastMainTab);
              } else if (e.key === 'Enter') {
                searchInputRef.current?.blur();
              }
            }}
            placeholder="Artists, Songs, Lyrics, and More"
            aria-label="Search Apple Music"
            className="flex-1 min-w-0 bg-transparent text-[16px] font-medium text-zinc-950 dark:text-white placeholder:text-zinc-500 dark:placeholder:text-zinc-400 outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              tabIndex={isSearchActive ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                onSearchQueryChange('');
                focusSearchInput();
              }}
              aria-label="Clear search"
              className="w-6 h-6 rounded-full bg-black/10 dark:bg-white/20 flex items-center justify-center text-zinc-800 dark:text-white shrink-0 active:scale-90 transition-transform"
            >
              <X size={13} strokeWidth={2.4} />
            </button>
          ) : (
            <button
              type="button"
              tabIndex={isSearchActive ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                onSelectTab(lastMainTab);
              }}
              aria-label="Close search"
              className="w-7 h-7 rounded-full bg-black/8 dark:bg-white/15 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0 active:scale-90 transition-transform"
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
