import { edition } from '../data/edition';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SkipForward } from 'lucide-react';


export interface BookFlipPageItem {
  id: string;
  title: string;
  thumbnailUrl: string;
  pageNumber: number;
}


export interface BookFlipTransitionProps {
  pagesToFlip: BookFlipPageItem[];
  targetPage: BookFlipPageItem;
  totalPagesInBook: number;
  /** Total saved images currently in the user's coloring book (Skip button appears at >= 5) */
  savedPagesCount?: number;
  onComplete: () => void;
}


interface ScheduledLeaf {
  item: BookFlipPageItem;
  delayMs: number;
  durationMs: number;
  zStart: number;
  zEnd: number;
}


const MAX_SAMPLED_FLIPS = 20;
const SKIP_BUTTON_MIN_SAVED_PAGES = 5;
const SLOWEST_STEP_MS = 700; // ~0.6-0.7s clearly visible per page with only a few saved pages
const FASTEST_STEP_MS = 300; // Never faster than 0.3s per page as the book fills up
const SLOWEST_TURN_MS = 460;
const FASTEST_TURN_MS = 300;
const FADE_OUT_MS = 220;
const REDUCED_MOTION_CROSSFADE_MS = 160;


/**
 * Evenly samples at most `maxCount` pages from `pages` so the total riffle
 * stays snappy (~650-850ms) even when jumping across 100+ saved drawings.
 */
function samplePagesToFlip(
  pages: BookFlipPageItem[],
  maxCount: number = MAX_SAMPLED_FLIPS,
): BookFlipPageItem[] {
  if (pages.length <= maxCount) {
    return pages;
  }
  const sampled: BookFlipPageItem[] = [];
  const lastIdx = pages.length - 1;
  for (let i = 0; i < maxCount; i++) {
    const idx = Math.round((i * lastIdx) / (maxCount - 1));
    sampled.push(pages[idx]);
  }
  return sampled;
}


function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}


const BOOK_FLIP_STYLES = `
@keyframes bft-overlay-in {
  0% {
    opacity: 0;
  }
  100% {
    opacity: 1;
  }
}


@keyframes bft-reduced-crossfade {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}


@keyframes bft-book-enter {
  0% {
    opacity: 0;
    transform: translate3d(0, 10px, 0) scale(0.96);
  }
  100% {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}


@keyframes bft-leaf-turn {
  0% {
    transform: rotateY(0deg) translateZ(0px);
    z-index: var(--bft-z-start);
  }
  49% {
    z-index: var(--bft-z-start);
  }
  50% {
    transform: rotateY(-92deg) translateZ(2px);
    z-index: var(--bft-z-end);
  }
  100% {
    transform: rotateY(-180deg) translateZ(0px);
    z-index: var(--bft-z-end);
  }
}


@keyframes bft-front-shade {
  0% {
    opacity: 0.04;
  }
  45% {
    opacity: 0.55;
  }
  55% {
    opacity: 0.7;
  }
  100% {
    opacity: 0;
  }
}


@keyframes bft-back-shade {
  0% {
    opacity: 0;
  }
  48% {
    opacity: 0.65;
  }
  72% {
    opacity: 0.28;
  }
  100% {
    opacity: 0.08;
  }
}


@keyframes bft-under-shadow {
  0% {
    opacity: 0.42;
  }
  65% {
    opacity: 0.16;
  }
  100% {
    opacity: 0;
  }
}


@keyframes bft-stamp-in {
  0% {
    opacity: 0;
    transform: translate3d(0, 6px, 0) scale(0.97);
  }
  100% {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}


.bft-stage {
  perspective: 1400px;
  -webkit-perspective: 1400px;
}


.bft-spread {
  transform-style: preserve-3d;
  -webkit-transform-style: preserve-3d;
  animation: bft-book-enter 110ms cubic-bezier(0.22, 1, 0.36, 1) both;
}


.bft-leaf {
  transform-origin: left center;
  -webkit-transform-origin: left center;
  transform-style: preserve-3d;
  -webkit-transform-style: preserve-3d;
  will-change: transform;
  animation-name: bft-leaf-turn;
  animation-timing-function: cubic-bezier(0.42, 0.04, 0.22, 1);
  animation-fill-mode: both;
}


.bft-face {
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}


.bft-face-back {
  transform: rotateY(180deg);
  -webkit-transform: rotateY(180deg);
}


.bft-front-shadow-layer {
  will-change: opacity;
  animation-name: bft-front-shade;
  animation-timing-function: ease-in-out;
  animation-fill-mode: both;
}


.bft-back-shadow-layer {
  will-change: opacity;
  animation-name: bft-back-shade;
  animation-timing-function: ease-out;
  animation-fill-mode: both;
}


.bft-target-shadow {
  will-change: opacity;
  animation-name: bft-under-shadow;
  animation-timing-function: ease-out;
  animation-fill-mode: both;
}


.bft-stamp {
  animation: bft-stamp-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
}


.bft-reduced-overlay {
  will-change: opacity;
  animation: bft-reduced-crossfade ${REDUCED_MOTION_CROSSFADE_MS}ms ease-out forwards;
}


@media (prefers-reduced-motion: reduce) {
  .bft-spread,
  .bft-leaf,
  .bft-front-shadow-layer,
  .bft-back-shadow-layer,
  .bft-target-shadow,
  .bft-stamp {
    animation: none !important;
  }
}
`;


interface BlankLandingLeafProps {
  pageNumber: number;
  title: string;
}


/**
 * Tactile warm-cream blank landing leaf (#FAF7F2) with a subtle left-edge
 * spine vignette and bottom-corner "Page N" folio stamp so Blank Canvas and
 * Custom entries feel seamlessly bound into the same physical book.
 */
const BlankLandingLeaf: React.FC<BlankLandingLeafProps> = ({ pageNumber, title }) => (
  <div
    className="relative w-full h-full flex flex-col justify-between p-3 sm:p-4 overflow-hidden"
    style={{
      backgroundColor: '#FAF7F2',
      backgroundImage:
        'radial-gradient(circle at 72% 24%, rgba(255, 255, 255, 0.65) 0%, rgba(250, 247, 242, 0) 58%), radial-gradient(circle at 30% 80%, rgba(217, 160, 67, 0.05) 0%, transparent 55%)',
    }}
  >
    {/* Subtle Left-Edge Spine Vignette */}
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-12"
      style={{
        background:
          'linear-gradient(90deg, rgba(31, 29, 27, 0.14) 0%, rgba(31, 29, 27, 0.05) 38%, rgba(31, 29, 27, 0) 100%)',
      }}
    />


    {/* Fine Cotton Sketchbook Margin Frame */}
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-2.5 sm:inset-3.5 rounded-[6px] border border-[#E5DEC9]/70"
    />


    {/* Open Tactile Paper Center */}
    <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3 text-center">
      <div className="w-8 h-8 rounded-full border border-[#D9A043]/35 bg-[#FFFEFC]/70 flex items-center justify-center mb-2">
        <span className="font-display text-xs text-[#1E4D3B]/70" aria-hidden="true">
          ✦
        </span>
      </div>
      <span className="font-display text-xs sm:text-sm font-medium text-[#5C574F]/85 leading-snug max-w-[90%] truncate">
        {title}
      </span>
    </div>


    {/* Bottom-Corner Folio Stamp */}
    <div className="relative z-10 w-full flex items-center justify-end pt-1">
      <span
        className="inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-display font-semibold tracking-wide tabular-nums"
        style={{
          backgroundColor: 'rgba(255, 254, 252, 0.85)',
          borderColor: 'rgba(217, 160, 67, 0.45)',
          color: '#1E4D3B',
        }}
      >
        Page {pageNumber}
      </span>
    </div>
  </div>
);


export const BookFlipTransition: React.FC<BookFlipTransitionProps> = ({
  pagesToFlip,
  targetPage,
  totalPagesInBook,
  savedPagesCount,
  onComplete,
}) => {
  const [reducedMotion] = useState<boolean>(() => prefersReducedMotion());
  const [settled, setSettled] = useState<boolean>(false);
  const [fadingOut, setFadingOut] = useState<boolean>(false);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});


  const completedRef = useRef<boolean>(false);
  const onCompleteRef = useRef<() => void>(onComplete);


  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);


  const finishImmediately = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  }, []);

  const effectiveSavedCount = savedPagesCount ?? Math.max(pagesToFlip.length, totalPagesInBook);
  const showSkipButton = effectiveSavedCount >= SKIP_BUTTON_MIN_SAVED_PAGES;


  // Build adaptive chronological leaf schedule:
  // - With only a few saved pages: ~650-700ms per page so each colored image is clearly visible
  // - As the book grows: smoothly speeds up to a floor of 300ms (0.3s) per page, never faster
  const { leaves, flipEndMs, lastLeafDurationMs, settleEndMs, totalDurationMs } = useMemo(() => {
    const sampled = samplePagesToFlip(pagesToFlip, MAX_SAMPLED_FLIPS);
    const isOnlyFlyleaf = sampled.length === 0;

    // If no prior saved pages exist, do one crisp cream flyleaf turn into the new page
    const effectiveItems: BookFlipPageItem[] = !isOnlyFlyleaf
      ? sampled
      : [
          {
            id: '__flyleaf__',
            title: targetPage.title,
            thumbnailUrl: '',
            pageNumber: Math.max(1, targetPage.pageNumber - 1),
          },
        ];

    const count = effectiveItems.length;
    const scheduled: ScheduledLeaf[] = [];

    // Pace based on how many pages are flipping: 1-2 pages -> 700ms/page, smoothly down to 300ms at 12+ pages
    const speedFactor = isOnlyFlyleaf
      ? 0
      : Math.min(1, Math.max(0, (count - 2) / 10));
    const stepMs = isOnlyFlyleaf
      ? 400
      : Math.round(SLOWEST_STEP_MS - speedFactor * (SLOWEST_STEP_MS - FASTEST_STEP_MS));
    const turnDurationMs = isOnlyFlyleaf
      ? 380
      : Math.round(SLOWEST_TURN_MS - speedFactor * (SLOWEST_TURN_MS - FASTEST_TURN_MS));

    // Give Page 1 a full unobstructed viewing hold after the book opens before turning it
    let currentDelay = isOnlyFlyleaf ? 180 : Math.round(Math.max(FASTEST_STEP_MS, stepMs * 0.92));
    let maxEnd = 0;

    for (let i = 0; i < count; i++) {
      const leafEnd = currentDelay + turnDurationMs;
      if (leafEnd > maxEnd) {
        maxEnd = leafEnd;
      }

      scheduled.push({
        item: effectiveItems[i],
        delayMs: currentDelay,
        durationMs: turnDurationMs,
        zStart: count - i + 10,
        zEnd: i + 10,
      });

      currentDelay += stepMs;
    }

    // Hold clearly on the target destination page before gently fading into the studio
    const targetHoldMs = isOnlyFlyleaf
      ? 420
      : Math.round(Math.max(440, Math.min(640, stepMs * 0.92)));
    const computedSettleEnd = maxEnd + targetHoldMs;
    const computedTotal = computedSettleEnd + FADE_OUT_MS;

    return {
      leaves: scheduled,
      flipEndMs: maxEnd,
      lastLeafDurationMs: turnDurationMs,
      settleEndMs: computedSettleEnd,
      totalDurationMs: computedTotal,
    };
  }, [pagesToFlip, targetPage.pageNumber, targetPage.title]);


  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        finishImmediately();
      }
    };


    window.addEventListener('keydown', handleKeyDown);


    if (reducedMotion) {
      // Crisp 160ms opacity crossfade instead of an abrupt instant cut
      const reducedDoneTimer = window.setTimeout(() => {
        finishImmediately();
      }, REDUCED_MOTION_CROSSFADE_MS);


      return () => {
        window.clearTimeout(reducedDoneTimer);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }


    const settleTimer = window.setTimeout(() => {
      setSettled(true);
    }, Math.max(0, flipEndMs - 30));


    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, settleEndMs);


    const doneTimer = window.setTimeout(() => {
      finishImmediately();
    }, totalDurationMs);


    return () => {
      window.clearTimeout(settleTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [reducedMotion, flipEndMs, settleEndMs, totalDurationMs, finishImmediately]);


  const safeTotalPages = Math.max(totalPagesInBook, targetPage.pageNumber, 1);
  const hasTargetThumb =
    Boolean(targetPage.thumbnailUrl.trim()) && !failedThumbIds[targetPage.id];


  const handleThumbError = (id: string) => {
    setFailedThumbIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };


  // Reduced-motion path: crisp 160ms opacity crossfade bound to 100dvh + iPadOS safe areas
  if (reducedMotion) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Opening page ${targetPage.pageNumber} of ${safeTotalPages}: ${targetPage.title}`}
        onClick={finishImmediately}
        className="bft-reduced-overlay fixed inset-0 z-[70] h-[100dvh] w-full pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] flex items-center justify-center select-none cursor-pointer touch-manipulation overflow-hidden bg-[#FAF7F2]/96 dark:bg-[#121110]/96"
      >
        <style>{BOOK_FLIP_STYLES}</style>
        <div className="w-full h-full flex flex-col items-center justify-center px-4 py-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[#D9A043]/55 dark:border-[#D9A043]/45 bg-[#FAF7F2] dark:bg-[#1F1E1C] text-[#1E4D3B] dark:text-[#74C6A3] text-xs font-semibold tracking-wide tabular-nums">
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: '#D9A043' }}
            />
            <span>
              Page {targetPage.pageNumber} of {safeTotalPages}
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] mt-2 leading-snug max-w-md truncate px-2">
            {targetPage.title}
          </h2>
        </div>
      </div>
    );
  }


  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Opening page ${targetPage.pageNumber} of ${safeTotalPages}: ${targetPage.title}`}
      className="fixed inset-0 z-[70] h-[100dvh] w-full pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] flex items-center justify-center select-none touch-manipulation overflow-hidden bg-[#FAF9F7]/92 dark:bg-[#100F0E]/94 backdrop-blur-md"
      style={{
        opacity: fadingOut ? 0 : 1,
        transition: `opacity ${FADE_OUT_MS}ms ease-out`,
        animation: 'bft-overlay-in 120ms ease-out both',
      }}
    >
      <style>{BOOK_FLIP_STYLES}</style>


      {/* Safe-Area Inner Viewport Wrapper for Stage Manager Resizes */}
      <div className="w-full h-full flex flex-col items-center justify-center px-4 py-4 sm:py-6 min-h-0">
        {/* 3D Storybook Stage */}
        <div className="bft-stage w-full max-w-[680px] max-h-full flex flex-col items-center justify-center min-h-0">
          {/* Hardcover Linen Binding Frame */}
          <div
            className="bft-spread relative w-full max-w-[min(600px,calc((100dvh-180px)*1.5))] aspect-[3/2] rounded-[20px] p-2.5 sm:p-3.5 shrink"
            style={{
              background: 'linear-gradient(145deg, #235743 0%, #1E4D3B 55%, #163B2D 100%)',
              boxShadow:
                '0 24px 56px -14px rgba(31, 29, 27, 0.34), 0 8px 20px -8px rgba(30, 77, 59, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
              border: '1px solid rgba(217, 160, 67, 0.38)',
            }}
          >
            {/* Subtle Gold Foil Corner Trim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[6px] rounded-[15px]"
              style={{
                border: '1px solid rgba(217, 160, 67, 0.28)',
              }}
            />


            {/* Open Two-Page Spread Interior */}
            <div className="relative w-full h-full flex rounded-[12px] overflow-visible">
              {/* Left Page Base (Warm Cream Paper Back of Previously Turned Pages) */}
              <div
                className="relative w-1/2 h-full rounded-l-[10px] overflow-hidden"
                style={{
                  backgroundColor: '#FAF7F0',
                  boxShadow:
                    'inset -14px 0 22px -12px rgba(31, 29, 27, 0.16), -3px 2px 0 #EFEAE0, -5px 3px 0 #E4DDD0',
                  borderTop: '1px solid #E6E0D4',
                  borderBottom: '1px solid #E6E0D4',
                  borderLeft: '1px solid #DFD8CA',
                }}
              >
                {/* Subtle Paper Texture & Bookplate Emblem on Left Spread */}
                <div
                  aria-hidden="true"
                  className="w-full h-full flex flex-col items-center justify-center p-5 text-center"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 30% 25%, rgba(217, 160, 67, 0.06), transparent 60%)',
                  }}
                >
                  <div className="w-10 h-10 rounded-full border border-[#D9A043]/35 bg-[#FAF9F7]/80 flex items-center justify-center mb-2.5">
                    <span className="font-display text-sm font-semibold text-[#1E4D3B]">
                      ✦
                    </span>
                  </div>
                  <p className="font-display text-xs sm:text-sm text-[#5C574F]/75 tracking-wide">
                    {edition.appName}
                  </p>
                  <div className="mt-2 w-8 h-[1.5px] bg-[#D9A043]/40 rounded-full" />
                </div>
              </div>


              {/* Right Page Base (Target Destination Page) */}
              <div
                className="relative w-1/2 h-full rounded-r-[10px] overflow-hidden"
                style={{
                  backgroundColor: hasTargetThumb ? '#FFFFFF' : '#FAF7F2',
                  boxShadow:
                    'inset 14px 0 22px -12px rgba(31, 29, 27, 0.14), 3px 2px 0 #EFEAE0, 5px 3px 0 #E4DDD0',
                  borderTop: '1px solid #E6E0D4',
                  borderBottom: '1px solid #E6E0D4',
                  borderRight: '1px solid #DFD8CA',
                }}
              >
                {/* Target Artwork or Tactile Warm-Cream Blank Landing Leaf */}
                {hasTargetThumb ? (
                  <div className="relative w-full h-full p-2.5 sm:p-3.5 flex flex-col items-center justify-center bg-[#FFFEFC]">
                    <div className="relative w-full flex-1 min-h-0 rounded-md overflow-hidden border border-[#ECE7DC] bg-white flex items-center justify-center p-1.5">
                      <img
                        src={targetPage.thumbnailUrl}
                        alt={targetPage.title}
                        referrerPolicy="no-referrer"
                        onError={() => handleThumbError(targetPage.id)}
                        className="w-full h-full object-contain"
                      />
                    </div>


                    {/* Corner Folio Number */}
                    <div className="w-full flex items-center justify-between pt-1.5 px-0.5 text-[10px] sm:text-[11px] text-[#7A7368] tabular-nums">
                      <span className="truncate max-w-[72%] font-medium text-[#5C574F]">
                        {targetPage.title}
                      </span>
                      <span className="font-display font-semibold text-[#1E4D3B]">
                        {targetPage.pageNumber}
                      </span>
                    </div>
                  </div>
                ) : (
                  <BlankLandingLeaf
                    pageNumber={targetPage.pageNumber}
                    title={targetPage.title}
                  />
                )}


                {/* Cast Shadow from Flipping Leaves Settling Onto Target Page */}
                <div
                  aria-hidden="true"
                  className="bft-target-shadow pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(31, 29, 27, 0.24) 0%, rgba(31, 29, 27, 0.08) 38%, rgba(31, 29, 27, 0) 78%)',
                    animationDelay: `${Math.max(0, flipEndMs - Math.round(lastLeafDurationMs * 0.45))}ms`,
                    animationDuration: `${Math.round(lastLeafDurationMs * 0.55)}ms`,
                  }}
                />
              </div>


              {/* Center Spine Crease Accent */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[10px] z-[40]"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(31,29,27,0) 0%, rgba(31,29,27,0.16) 44%, rgba(217,160,67,0.22) 50%, rgba(31,29,27,0.18) 56%, rgba(31,29,27,0) 100%)',
                }}
              />


              {/* Animated 3D Riffle Leaves (anchored at center spine, turning right -> left) */}
              {leaves.map((leaf, index) => {
                const isFlyleaf = leaf.item.id === '__flyleaf__';
                const hasThumb =
                  !isFlyleaf &&
                  Boolean(leaf.item.thumbnailUrl.trim()) &&
                  !failedThumbIds[`${leaf.item.id}-${index}`];


                const leafStyle = {
                  animationDelay: `${leaf.delayMs}ms`,
                  animationDuration: `${leaf.durationMs}ms`,
                  '--bft-z-start': leaf.zStart,
                  '--bft-z-end': leaf.zEnd,
                } as React.CSSProperties;


                return (
                  <div
                    key={`${leaf.item.id}-${index}`}
                    className="bft-leaf absolute top-0 right-0 w-1/2 h-full"
                    style={leafStyle}
                  >
                    {/* Front Face of Turning Sheet */}
                    <div
                      className="bft-face absolute inset-0 rounded-r-[10px] overflow-hidden bg-[#FFFEFC]"
                      style={{
                        borderTop: '1px solid #E6E0D4',
                        borderBottom: '1px solid #E6E0D4',
                        borderRight: '1px solid #DFD8CA',
                        boxShadow: 'inset 10px 0 18px -12px rgba(31, 29, 27, 0.14)',
                      }}
                    >
                      <div className="w-full h-full p-2.5 sm:p-3.5 flex flex-col items-center justify-center">
                        {hasThumb ? (
                          <div className="w-full flex-1 min-h-0 rounded-md overflow-hidden border border-[#ECE7DC] bg-white flex items-center justify-center p-1.5">
                            <img
                              src={leaf.item.thumbnailUrl}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              onError={() => handleThumbError(`${leaf.item.id}-${index}`)}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="w-full flex-1 min-h-0 rounded-md border border-[#ECE7DC] bg-[#FAF7F2] flex items-center justify-center p-3">
                            <div className="w-12 h-12 rounded-full border border-[#D9A043]/30 flex items-center justify-center text-[#1E4D3B]/50 font-display text-base">
                              ✦
                            </div>
                          </div>
                        )}
                        <div className="w-full flex items-center justify-between pt-1.5 px-0.5 text-[10px] sm:text-[11px] text-[#7A7368] tabular-nums">
                          <span className="truncate max-w-[72%]">
                            {isFlyleaf ? 'Storybook' : leaf.item.title}
                          </span>
                          <span className="font-display font-medium text-[#1E4D3B]/75">
                            {leaf.item.pageNumber}
                          </span>
                        </div>
                      </div>


                      {/* Moving Spine-Shadow Gradient (Front Face) */}
                      <div
                        aria-hidden="true"
                        className="bft-front-shadow-layer pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(90deg, rgba(31, 29, 27, 0.34) 0%, rgba(31, 29, 27, 0.16) 28%, rgba(255, 255, 255, 0.12) 64%, rgba(31, 29, 27, 0.08) 100%)',
                          animationDelay: `${leaf.delayMs}ms`,
                          animationDuration: `${leaf.durationMs}ms`,
                        }}
                      />
                    </div>


                    {/* Back Face of Turning Sheet (Warm Cream Paper #FAF7F0) */}
                    <div
                      className="bft-face bft-face-back absolute inset-0 rounded-l-[10px] overflow-hidden"
                      style={{
                        backgroundColor: '#FAF7F0',
                        borderTop: '1px solid #E6E0D4',
                        borderBottom: '1px solid #E6E0D4',
                        borderLeft: '1px solid #DFD8CA',
                      }}
                    >
                      {/* Subtle Paper Bleed & Warm Craft Backing */}
                      <div
                        aria-hidden="true"
                        className="w-full h-full p-4 flex items-center justify-center"
                        style={{
                          backgroundImage:
                            'linear-gradient(135deg, rgba(255,255,255,0.45) 0%, rgba(217,160,67,0.05) 50%, rgba(30,77,59,0.03) 100%)',
                        }}
                      >
                        <div className="w-full h-full rounded border border-[#E8E1D3]/70" />
                      </div>


                      {/* Moving Spine-Shadow Gradient (Back Face) */}
                      <div
                        aria-hidden="true"
                        className="bft-back-shadow-layer pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(270deg, rgba(31, 29, 27, 0.32) 0%, rgba(31, 29, 27, 0.14) 26%, rgba(255, 255, 255, 0.08) 62%, rgba(31, 29, 27, 0.04) 100%)',
                          animationDelay: `${leaf.delayMs}ms`,
                          animationDuration: `${leaf.durationMs}ms`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>


          {/* Target Page Stamp & Title Caption */}
          <div
            className="mt-4 sm:mt-5 flex flex-col items-center text-center min-h-[68px] shrink-0"
            style={{
              opacity: settled ? 1 : 0.72,
              transition: 'opacity 140ms ease-out',
            }}
          >
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[#D9A043]/55 dark:border-[#D9A043]/45 bg-[#FAF7F0] dark:bg-[#1F1E1C] text-[#1E4D3B] dark:text-[#74C6A3] text-xs font-semibold tracking-wide tabular-nums shadow-[0_2px_10px_rgba(31,29,27,0.06)] dark:shadow-[0_2px_14px_rgba(0,0,0,0.45)] ${
                settled ? 'bft-stamp' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: '#D9A043' }}
              />
              <span>
                Page {targetPage.pageNumber} of {safeTotalPages}
              </span>
            </div>


            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] mt-2 leading-snug max-w-md truncate px-2">
              {targetPage.title}
            </h2>


            {showSkipButton && (
              <button
                type="button"
                onClick={finishImmediately}
                className="mt-3 min-h-[42px] px-4 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#3A3631] bg-[#FAF9F7] dark:bg-[#242220] hover:bg-white dark:hover:bg-[#2E2B28] text-[#1E4D3B] dark:text-[#F3F0EA] text-xs font-semibold tracking-wide inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <span>Skip</span>
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};


export default BookFlipTransition;