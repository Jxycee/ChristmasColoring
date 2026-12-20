import { FocusSwitch, FinishRibbon } from './ReadingTools';
import { puzzlePercent } from '../lib/puzzlePercent';
import { ComfortButton } from './ComfortButton';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  describeHexColor,
  getAccessibleTextColor,
  getCvdSymbol,
  useAccessibilityPrefs,
} from '../lib/accessibility';
import { ShortcutsModal, useShortcutsModalHotkey } from './ShortcutsModal';
import { StudioOverflowMenu, type StudioOverflowItem } from './StudioOverflowMenu';
import { AMBIENT_SOUNDSCAPES, useAmbientAudio } from '../lib/ambientAudio';
import { SwipeTrail } from '../lib/swipeTrail';
import { getScratchBadgeProps } from '../lib/scratchMode';
import {
  ArrowLeft,
  Check,
  CloudRain,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FastForward,
  Film,
  Flame,
  HelpCircle,
  Layers,
  Lightbulb,
  Maximize2,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  buildMasterpiecePuzzle,
  clearCbnProgress,
  loadBakedCbnPuzzle,
  restorePuzzle,
  readCbnSavedMeta,
  loadCbnProgress,
  renderMaskAndOverlayRect,
  saveCbnProgress,
  type BakedCbnPuzzle,
  type BakedCbnRegion,
  type CbnDetailMode,
} from '../lib/colorByNumber';
import { CbnTimelapseModal, type TimelapseSource } from './CbnTimelapseModal';
import { applyResolvedThemeToDocument, saveThemePreference } from '../lib/theme';

export interface ColorByNumberPageItem {
  id: string;
  title: string;
  subtitle?: string;
  category?: string;
  difficulty?: string;
  artImageUrl?: string;
  referenceColorUrl?: string;
  stockImageUrl?: string;
  previewOutlineUrl?: string;
  idMapUrl?: string;
  metaUrl?: string;
  palette?: Array<{ num: number; hex: string; name: string }>;
}

interface ColorByNumberStudioProps {
  page: ColorByNumberPageItem;
  onExit?: () => void;
  onBack?: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

interface PulseAnimation {
  x: number;
  y: number;
  maxRadius: number;
  startMs: number;
  durationMs: number;
  color: string;
  kind: 'reveal' | 'hint' | 'wrong';
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  startMs: number;
  durationMs: number;
}

interface CbnTestBridge {
  setFillRatio: (ratio: number) => { filledCount: number; totalRegions: number };
  fillColor: (colorNum: number) => { filledCount: number; totalRegions: number };
  simulateSwipe: (colorNum: number, count?: number) => { swiped: number; filledCount: number };
  setZoom: (z: number, cx?: number, cy?: number) => { zoom: number; pan: { x: number; y: number } };
  getStats: () => {
    pageId: string;
    filledCount: number;
    totalRegions: number;
    progressPct: number;
    activeColor: number;
    zoom: number;
    detailMode: CbnDetailMode;
    maskAlphaFilled: number | null;
    maskAlphaUnfilled: number | null;
  };
}

declare global {
  interface Window {
    __CBN_TEST__?: CbnTestBridge;
  }
}

const MAX_ZOOM = 8.0;
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// ─── SUBTLE WEB AUDIO MARIMBA CHIME ENGINE (ZERO EXTERNAL ASSETS) ───────────

let sharedAudioCtx: AudioContext | null = null;
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playMarimbaPop(streakIndex: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freq = PENTATONIC_HZ[streakIndex % PENTATONIC_HZ.length];

  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  harmonic.type = 'triangle';
  harmonic.frequency.setValueAtTime(freq * 2, now);

  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.08, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.1, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

  osc.connect(gain);
  harmonic.connect(harmGain);
  harmGain.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  harmonic.start(now);
  osc.stop(now + 0.15);
  harmonic.stop(now + 0.15);
}

function playSwatchCompleteChord(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.055;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.36);
  });
}

function playSoftThud(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(115, now + 0.08);
  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

export const ColorByNumberStudio: React.FC<ColorByNumberStudioProps> = ({
  page,
  onExit,
  onBack,
  isDarkMode: controlledDarkMode,
  onToggleDarkMode,
}) => {
  const handleExit = onExit ?? onBack ?? (() => {});

  const basePuzzleRef = useRef<BakedCbnPuzzle | null>(null);
  const masterpiecePuzzleRef = useRef<BakedCbnPuzzle | null>(null);

  const [detailMode, setDetailMode] = useState<CbnDetailMode>(() => {
    // Respect existing progress in either mode; default cleanly to freshly baked Standard regions
    const stdProgress = loadCbnProgress(page.id, 'standard');
    const mpProgress = loadCbnProgress(page.id, 'masterpiece');
    if (mpProgress.size > 0 && (stdProgress.size === 0 ||
      (readCbnSavedMeta(page.id, 'masterpiece')?.updatedAt ?? 0) >
      (readCbnSavedMeta(page.id, 'standard')?.updatedAt ?? 0))) return 'masterpiece';
    return 'standard';
  });
  const detailModeRef = useRef<CbnDetailMode>(detailMode);
  useEffect(() => {
    detailModeRef.current = detailMode;
  }, [detailMode]);

  const [puzzle, setPuzzle] = useState<BakedCbnPuzzle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [switchingDetail, setSwitchingDetail] = useState(false);

  const [filledIds, setFilledIds] = useState<Set<number>>(() =>
    loadCbnProgress(page.id, detailMode)
  );
  const filledIdsRef = useRef<Set<number>>(filledIds);
  useEffect(() => {
    filledIdsRef.current = filledIds;
  }, [filledIds]);

  const fillOrderRef = useRef<number[]>([]);
  const [undoHistory, setUndoHistory] = useState<number[][]>([]);
  const [selectedColorNum, setSelectedColorNum] = useState<number>(1);
  const selectedColorRef = useRef<number>(selectedColorNum);
  useEffect(() => {
    selectedColorRef.current = selectedColorNum;
  }, [selectedColorNum]);

  const [toast, setToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [hideCompletedSwatches, setHideCompletedSwatches] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('cbn_hide_done') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('cbn_hide_done', hideCompletedSwatches ? '1' : '0');
    } catch {}
  }, [hideCompletedSwatches]);

  const { prefs: a11yPrefs } = useAccessibilityPrefs();
  const [showShortcuts, setShowShortcuts] = useState(false);
  useShortcutsModalHotkey(showShortcuts, setShowShortcuts);
  const { mode: ambientAudioMode, cycleMode: cycleAmbientAudio } = useAmbientAudio();

  const [autoAdvance, setAutoAdvance] = useState<boolean>(() => {
    try {
      const v = window.localStorage.getItem('cbn_auto_advance');
      return v === null ? true : v === '1';
    } catch {
      return true;
    }
  });
  const autoAdvanceRef = useRef(autoAdvance);
  useEffect(() => {
    autoAdvanceRef.current = autoAdvance;
    try {
      window.localStorage.setItem('cbn_auto_advance', autoAdvance ? '1' : '0');
    } catch {}
  }, [autoAdvance]);

  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showTimelapseModal, setShowTimelapseModal] = useState(false);
  const [timelapseOrderSnapshot, setTimelapseOrderSnapshot] = useState<number[]>([]);
  const [peekingArt, setPeekingArt] = useState(false);
  const swipeTrailRef = useRef<SwipeTrail>(new SwipeTrail());
  const scratchBadge = getScratchBadgeProps();
  const swatchButtonRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  // Tactile chime toggle
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const v = window.localStorage.getItem('cbn_sound_on');
      return v === null ? true : v === '1';
    } catch {
      return true;
    }
  });
  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      window.localStorage.setItem('cbn_sound_on', soundEnabled ? '1' : '0');
    } catch {}
  }, [soundEnabled]);

  // Controlled or uncontrolled Dark Mode
  const [internalDark, setInternalDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );
  const isDark = controlledDarkMode !== undefined ? controlledDarkMode : internalDark;

  const toggleTheme = useCallback(() => {
    if (onToggleDarkMode) {
      onToggleDarkMode();
      return;
    }
    const next = isDark ? 'light' : 'dark';
    setInternalDark(!isDark);
    saveThemePreference(next);
    applyResolvedThemeToDocument(next);
  }, [isDark, onToggleDarkMode]);

  // Viewport transform (pan / zoom up to 8.0x with smooth camera glide)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  useEffect(() => {
    zoomRef.current = zoom;
    panRef.current = pan;
  }, [zoom, pan]);

  const cameraAnimRafRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  // 4-Layer Canvas Stack (Layer 3 labelsCanvas is retina screen-space over viewport!)
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const pendingTestZoomRef = useRef<{ z: number; reg: BakedCbnRegion } | null>(null);
  const artCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewportTick, setViewportTick] = useState(0);

  const toastTimerRef = useRef<number | null>(null);
  const pulsesRef = useRef<PulseAnimation[]>([]);
  const sparklesRef = useRef<SparkleParticle[]>([]);
  const fxRafRef = useRef<number | null>(null);
  const activeWavesRef = useRef<
    Array<{
      reg: BakedCbnRegion;
      originX: number;
      originY: number;
      maxRadius: number;
      startMs: number;
      durationMs: number;
    }>
  >([]);
  const waveRafRef = useRef<number | null>(null);
  const streakRef = useRef<{ count: number; lastMs: number }>({ count: 0, lastMs: 0 });

  // Pointer, focal pinch & Hold-and-Drag Swipe-to-Fill tracking
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    mode: 'swipeFill' | 'panOrTap' | 'pinch';
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
    pinchStartDist: number;
    pinchStartZoom: number;
    pinchFocalRelX: number;
    pinchFocalRelY: number;
    lastCanvasPt: { x: number; y: number } | null;
    swipeBatchIds: number[];
  } | null>(null);

  const isDevHost = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  }, []);

  const showToast = useCallback((msg: string, ms = 1700) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const artUrl = page.artImageUrl || page.referenceColorUrl || page.stockImageUrl || '';
  const idMapUrl = page.idMapUrl || `/assets/cbn/${page.id}/idmap.png`;
  const metaUrl = page.metaUrl || `/assets/cbn/${page.id}/meta.json`;

  // Clamp pan gently so the artwork stays comfortably reachable at every zoom (1x..8x)
  const clampPan = useCallback((rawX: number, rawY: number, z: number): { x: number; y: number } => {
    if (z <= 1.01) return { x: 0, y: 0 };
    const paperEl = paperRef.current;
    const vw = paperEl ? paperEl.offsetWidth : 540;
    const vh = paperEl ? paperEl.offsetHeight : 720;
    const maxPanX = Math.max(40, (vw * (z - 1)) * 0.5 + vw * 0.18);
    const maxPanY = Math.max(40, (vh * (z - 1)) * 0.5 + vh * 0.18);
    return {
      x: clamp(rawX, -maxPanX, maxPanX),
      y: clamp(rawY, -maxPanY, maxPanY),
    };
  }, []);

  const cancelCameraAnim = useCallback(() => {
    if (cameraAnimRafRef.current !== null) {
      cancelAnimationFrame(cameraAnimRafRef.current);
      cameraAnimRafRef.current = null;
    }
  }, []);

  // Smooth cubic-out camera glide for Hint, Fit, and Double-Tap
  const animateCameraTo = useCallback(
    (targetZ: number, targetPanX: number, targetPanY: number, durationMs = 300) => {
      cancelCameraAnim();
      const clampedZ = clamp(targetZ, 1, MAX_ZOOM);
      const clampedP = clampPan(targetPanX, targetPanY, clampedZ);
      if (a11yPrefs.calmMotion || durationMs <= 0) {
        zoomRef.current = clampedZ;
        panRef.current = clampedP;
        setZoom(clampedZ);
        setPan(clampedP);
        return;
      }

      const startZ = zoomRef.current;
      const startX = panRef.current.x;
      const startY = panRef.current.y;
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const ease = 1 - Math.pow(1 - t, 3);
        const curZ = startZ + (clampedZ - startZ) * ease;
        const curX = startX + (clampedP.x - startX) * ease;
        const curY = startY + (clampedP.y - startY) * ease;
        zoomRef.current = curZ;
        panRef.current = { x: curX, y: curY };
        setZoom(curZ);
        setPan({ x: curX, y: curY });
        if (t < 1) {
          cameraAnimRafRef.current = requestAnimationFrame(step);
        } else {
          cameraAnimRafRef.current = null;
        }
      };
      cameraAnimRafRef.current = requestAnimationFrame(step);
    },
    [a11yPrefs.calmMotion, cancelCameraAnim, clampPan]
  );

  // Keep retina labels canvas synced with viewport resize
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => {
      setViewportTick((t) => t + 1);
    });
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  // Auto-scroll active swatch smoothly into view inside the palette dock
  useEffect(() => {
    const btn = swatchButtonRefs.current.get(selectedColorNum);
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({
        behavior: a11yPrefs.calmMotion ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [selectedColorNum, a11yPrefs.calmMotion]);

  // Cancel any in-flight region-clipped radial reveal waves
  const cancelActiveWaves = useCallback(() => {
    if (waveRafRef.current !== null) {
      cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = null;
    }
    activeWavesRef.current = [];
  }, []);

  // Full render helper for Layer 1 (Mask) & Layer 2 (Frontier Outlines + Happy Color Diagonal Hatch)
  const redrawFullMaskAndOverlay = useCallback(
    (targetPuzzle: BakedCbnPuzzle, targetFilled: ReadonlySet<number>, activeNum: number | null) => {
      cancelActiveWaves();
      const maskCtx = maskCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const ovCtx = overlayCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!maskCtx || !ovCtx) return;
      renderMaskAndOverlayRect(targetPuzzle, maskCtx, ovCtx, targetFilled, activeNum);
    },
    [cancelActiveWaves]
  );

  // Silky 60fps Happy Color region-clipped radial fill wave runner
  const stepRegionWaves = useCallback(
    (targetPuzzle: BakedCbnPuzzle) => {
      const maskCtx = maskCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const ovCtx = overlayCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!maskCtx || !ovCtx || activeWavesRef.current.length === 0) {
        waveRafRef.current = null;
        return;
      }

      const now = performance.now();
      const nextWaves: typeof activeWavesRef.current = [];
      const curFilled = filledIdsRef.current;
      const isNowComplete = curFilled.size >= targetPuzzle.regions.length;
      const activeNum = isNowComplete ? null : selectedColorRef.current;

      for (const w of activeWavesRef.current) {
        const t = Math.min(1, (now - w.startMs) / w.durationMs);
        const [bx, by, bw, bh] = w.reg.bbox;
        const rect: [number, number, number, number] = [bx - 2, by - 2, bw + 4, bh + 4];
        if (t >= 1) {
          if (isNowComplete) {
            renderMaskAndOverlayRect(targetPuzzle, maskCtx, ovCtx, curFilled, null);
          } else {
            renderMaskAndOverlayRect(targetPuzzle, maskCtx, ovCtx, curFilled, activeNum, rect);
          }
        } else {
          // Ease-out cubic fluid paint expansion strictly clipped to this region
          const ease = 1 - Math.pow(1 - t, 3);
          renderMaskAndOverlayRect(targetPuzzle, maskCtx, ovCtx, curFilled, activeNum, rect, {
            regionId: w.reg.id,
            originX: w.originX,
            originY: w.originY,
            currentRadius: w.maxRadius * ease + 18,
            featherPx: 22,
          });
          nextWaves.push(w);
        }
      }

      activeWavesRef.current = nextWaves;
      if (nextWaves.length > 0) {
        waveRafRef.current = requestAnimationFrame(() => stepRegionWaves(targetPuzzle));
      } else {
        waveRafRef.current = null;
      }
    },
    []
  );

  // Load pre-baked puzzle assets + optional Masterpiece+ subdivision
  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setLoadError(null);
    setPuzzle(null);
    basePuzzleRef.current = null;
    masterpiecePuzzleRef.current = null;
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setUndoHistory([]);
    fillOrderRef.current = [];

    loadBakedCbnPuzzle(artUrl, idMapUrl, metaUrl, ac.signal)
      .then((loadedBase) => {
        if (ac.signal.aborted) return;
        basePuzzleRef.current = loadedBase;

        const targetMode = detailModeRef.current;
        const activePuzzle =
          targetMode === 'masterpiece'
            ? (masterpiecePuzzleRef.current = buildMasterpiecePuzzle(loadedBase))
            : loadedBase;

        let {filled: initialFilled, order} = restorePuzzle(page.id, activePuzzle);
        fillOrderRef.current = order;

        let initialColor =
          activePuzzle.palette.find((sw) =>
            (activePuzzle.regionsByColor.get(sw.num) || []).some((r) => !initialFilled.has(r.id))
          )?.num ?? activePuzzle.palette[0]?.num ?? 1;

        let initialZoom = 1;
        let focusRegion: BakedCbnRegion | null = null;

        // Dev-only URL test params: ?cbnTest=<id>&fill=0.5&zoom=3.5&color=3&theme=dark
        if (isDevHost && typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const themeParam = params.get('theme');
          if (themeParam === 'dark' || themeParam === 'light') {
            applyResolvedThemeToDocument(themeParam);
            if (controlledDarkMode === undefined) setInternalDark(themeParam === 'dark');
          }

          const fillParam = params.get('fill');
          if (fillParam !== null) {
            const ratio = clamp(parseFloat(fillParam) || 0, 0, 1);
            const sorted = [...activePuzzle.regions].sort(
              (a, b) => a.colorNum - b.colorNum || a.labelX - b.labelX
            );
            const count = Math.round(sorted.length * ratio);
            initialFilled = new Set(sorted.slice(0, count).map((r) => r.id));
            const nextOpen = activePuzzle.palette.find((sw) =>
              (activePuzzle.regionsByColor.get(sw.num) || []).some((r) => !initialFilled.has(r.id))
            );
            if (nextOpen) initialColor = nextOpen.num;
          }

          const colorParam = params.get('color');
          if (colorParam !== null) {
            const parsed = parseInt(colorParam, 10);
            if (activePuzzle.palette.some((p) => p.num === parsed)) initialColor = parsed;
          }

          const zoomParam = params.get('zoom');
          if (zoomParam !== null) {
            initialZoom = clamp(parseFloat(zoomParam) || 1, 1, MAX_ZOOM);
            focusRegion =
              (activePuzzle.regionsByColor.get(initialColor) || []).find(
                (r) => !initialFilled.has(r.id)
              ) ||
              activePuzzle.regions.find((r) => !initialFilled.has(r.id)) ||
              activePuzzle.regions[0] ||
              null;
          }
        }

        filledIdsRef.current = initialFilled;
        selectedColorRef.current = initialColor;
        setFilledIds(initialFilled);
        setSelectedColorNum(initialColor);
        setPuzzle(activePuzzle);
        setLoading(false);

        if (initialZoom > 1.02 && focusRegion) {
          pendingTestZoomRef.current = { z: initialZoom, reg: focusRegion };
        }
      })
      .catch((err) => {
        if (ac.signal.aborted) return;
        setLoadError(err instanceof Error ? err.message : 'Could not load Color-by-Number assets.');
        setLoading(false);
      });

    return () => {
      ac.abort();
      cancelCameraAnim();
      cancelActiveWaves();
    };
  }, [artUrl, idMapUrl, metaUrl, page.id, isDevHost, controlledDarkMode, cancelCameraAnim, cancelActiveWaves]);

  // Switch between Standard and Masterpiece+ Detail Mode cleanly without losing progress in either mode
  const handleSwitchDetailMode = useCallback(
    (nextMode: CbnDetailMode) => {
      if (nextMode === detailModeRef.current || !basePuzzleRef.current) return;
      setSwitchingDetail(true);
      window.setTimeout(() => {
        const base = basePuzzleRef.current;
        if (!base) {
          setSwitchingDetail(false);
          return;
        }
        let nextPuzzle: BakedCbnPuzzle;
        let restored: ReturnType<typeof restorePuzzle>;
        try {
          nextPuzzle = nextMode === 'masterpiece'
            ? (masterpiecePuzzleRef.current ??= buildMasterpiecePuzzle(base))
            : base;
          restored = restorePuzzle(page.id, nextPuzzle);
        } catch (error) {
          setSwitchingDetail(false);
          showToast(error instanceof Error ? error.message : 'Puzzle unavailable', 3200);
          return;
        }
        const { filled: validFilled, order: orderedClean } = restored;
        const nextColor =
          nextPuzzle.palette.find((sw) =>
            (nextPuzzle.regionsByColor.get(sw.num) || []).some((r) => !validFilled.has(r.id))
          )?.num ?? nextPuzzle.palette[0]?.num ?? 1;

        detailModeRef.current = nextMode;
        setDetailMode(nextMode);
        filledIdsRef.current = validFilled;
        fillOrderRef.current = orderedClean;
        setFilledIds(validFilled);
        setUndoHistory([]);
        selectedColorRef.current = nextColor;
        setSelectedColorNum(nextColor);
        setPuzzle(nextPuzzle);
        animateCameraTo(1, 0, 0, 220);
        setSwitchingDetail(false);
        showToast(
          nextMode === 'masterpiece'
            ? `Masterpiece+ · ${nextPuzzle.regions.length} intricate shapes`
            : `Standard · ${nextPuzzle.regions.length} classic shapes`,
          1800
        );
      }, 24);
    },
    [page.id, animateCameraTo, showToast]
  );

  useEffect(() => {
    if (!puzzle || !pendingTestZoomRef.current || !paperRef.current) return;
    const { z, reg } = pendingTestZoomRef.current;
    pendingTestZoomRef.current = null;
    const pw = paperRef.current.offsetWidth;
    const ph = paperRef.current.offsetHeight;
    const normX = reg.labelX / puzzle.width - 0.5;
    const normY = reg.labelY / puzzle.height - 0.5;
    const clampedP = clampPan(-normX * pw * z, -normY * ph * z, z);
    setZoom(z);
    setPan(clampedP);
  }, [puzzle, clampPan]);

  // Draw Layer 0 (Pristine full-resolution artwork using exact fit:'contain' + high smoothing)
  useEffect(() => {
    if (!puzzle) return;
    const artCanvas = artCanvasRef.current;
    if (!artCanvas) return;
    const ctx = artCanvas.getContext('2d');
    if (!ctx) return;

    const { width, height, artImage } = puzzle;
    ctx.fillStyle = '#FAF9F7';
    ctx.fillRect(0, 0, width, height);

    const imgW = artImage.naturalWidth || width;
    const imgH = artImage.naturalHeight || height;
    const scale = Math.min(width / imgW, height / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const dx = (width - drawW) * 0.5;
    const dy = (height - drawH) * 0.5;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(artImage, dx, dy, drawW, drawH);
  }, [puzzle]);

  // Sync Layer 1 & 2 on puzzle load or selectedColorNum change
  useEffect(() => {
    if (!puzzle) return;
    const isComplete =
      puzzle.regions.length > 0 && filledIdsRef.current.size >= puzzle.regions.length;
    redrawFullMaskAndOverlay(puzzle, filledIdsRef.current, isComplete ? null : selectedColorNum);
  }, [puzzle, selectedColorNum, redrawFullMaskAndOverlay]);

  // Render Layer 3 in Retina Screen Space: Crisp Zoom-Adaptive Numbers + Ink Blooms + Hint Beacon
  const drawLabelsAndFx = useCallback(() => {
    const canvas = labelsCanvasRef.current;
    const vp = viewportRef.current;
    const paperEl = paperRef.current;
    if (!puzzle || !canvas || !vp || !paperEl) return;

    const vpRect = vp.getBoundingClientRect();
    const paperRect = paperEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = Math.max(1, Math.round(vpRect.width * dpr));
    const ch = Math.max(1, Math.round(vpRect.height * dpr));

    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vpRect.width, vpRect.height);

    if (peekingArt) return;

    const originX = paperRect.left - vpRect.left;
    const originY = paperRect.top - vpRect.top;
    const scaleX = paperRect.width / puzzle.width;
    const scaleY = paperRect.height / puzzle.height;
    const displayScale = (scaleX + scaleY) * 0.5;

    const currentFilled = filledIdsRef.current;
    const activeNum = selectedColorRef.current;
    const isComplete = puzzle.regions.length > 0 && currentFilled.size >= puzzle.regions.length;

    // Clip crisp numbers & blooms neatly to the floating paper boundary
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(originX, originY, paperRect.width, paperRect.height, 12);
    ctx.clip();

    if (!isComplete) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const reg of puzzle.regions) {
        if (currentFilled.has(reg.id)) continue;

        const sx = originX + reg.labelX * scaleX;
        const sy = originY + reg.labelY * scaleY;
        if (sx < -32 || sx > vpRect.width + 32 || sy < -32 || sy > vpRect.height + 32) continue;

        const screenR = reg.inscribedRadius * displayScale;
        const isActive = reg.colorNum === activeNum;

        if (!isActive) {
          // Clean breathing Happy Color numerals: fade in gently as shapes grow comfortable
          if (screenR < 7.0) continue;
          const alpha = clamp((screenR - 7.0) / 4.5, 0.28, 0.8);
          const fontSize = clamp(screenR * 0.64, 8.5, 13.5);
          ctx.font = `500 ${fontSize.toFixed(1)}px ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif`;
          const text = String(reg.colorNum);
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 2.4;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(253, 252, 250, 0.92)';
          ctx.strokeText(text, sx, sy + 0.5);
          ctx.fillStyle = '#78726B';
          ctx.fillText(text, sx, sy + 0.5);
          ctx.globalAlpha = 1;
        } else {
          // Active color: crisp legible slate-ink numerals over Happy Color diagonal hatch (no bulky dots!)
          if (screenR < 4.4) {
            // Subtle translucent slate pinpoint ONLY for ultra-small unzoomed shapes so linework stays pristine
            ctx.fillStyle = 'rgba(58, 79, 92, 0.72)';
            ctx.beginPath();
            ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }

          const fontSize = clamp(screenR * 0.78, 9.5, 15.5);
          ctx.font = `700 ${fontSize.toFixed(1)}px ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif`;
          const text = String(reg.colorNum);
          ctx.lineWidth = 3.0;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.strokeText(text, sx, sy + 0.5);
          ctx.fillStyle = '#1E293B';
          ctx.fillText(text, sx, sy + 0.5);
        }
      }
    }

    // Active pulses (soft highlight gleam, calm wrong-tap ring, golden hint beacon)
    const now = performance.now();
    const alivePulses: PulseAnimation[] = [];
    for (const p of pulsesRef.current) {
      const t = (now - p.startMs) / p.durationMs;
      if (t >= 1) continue;
      alivePulses.push(p);

      const sx = originX + p.x * scaleX;
      const sy = originY + p.y * scaleY;
      const ease = 1 - Math.pow(1 - t, 3);

      ctx.save();
      if (p.kind === 'reveal') {
        // Ultra-subtle tactile tap gleam (main fill animation is the region-clipped radial wave!)
        const curR = Math.max(8, Math.min(34, p.maxRadius * displayScale * 0.38) * ease);
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = (1 - t) * 0.45;
        ctx.lineWidth = Math.max(1.2, 2.2 * (1 - t));
        ctx.beginPath();
        ctx.arc(sx, sy, curR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'wrong') {
        // Calm non-punishing neutral slate ring (Happy Color zen feel)
        const curR = 10 + ease * 10;
        ctx.strokeStyle = '#64748B';
        ctx.globalAlpha = (1 - t) * 0.65;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, curR, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Dual-ring golden Hint beacon reticle
        const pulseA = Math.sin(t * Math.PI);
        const outerR = 18 + Math.sin(t * Math.PI * 3) * 8;
        ctx.strokeStyle = '#F59E0B';
        ctx.globalAlpha = pulseA * 0.95;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = pulseA * 0.85;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, outerR + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    pulsesRef.current = alivePulses;

    // Celebratory sparkles
    const aliveSparkles: SparkleParticle[] = [];
    if (!a11yPrefs.calmMotion) {
      for (const sp of sparklesRef.current) {
        const t = (now - sp.startMs) / sp.durationMs;
        if (t >= 1) continue;
        aliveSparkles.push(sp);
        const px = originX + (sp.x + sp.vx * t) * scaleX;
        const py = originY + (sp.y + sp.vy * t + 36 * t * t) * scaleY;
        const sz = Math.max(2, sp.size * displayScale * (1 - t * 0.65));
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.95;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.moveTo(px, py - sz);
        ctx.quadraticCurveTo(px, py, px + sz, py);
        ctx.quadraticCurveTo(px, py, px, py + sz);
        ctx.quadraticCurveTo(px, py, px - sz, py);
        ctx.quadraticCurveTo(px, py, px, py - sz);
        ctx.fill();
        ctx.restore();
      }
    }
    sparklesRef.current = aliveSparkles;

    // Swipe trail converted cleanly into paper space
    ctx.save();
    ctx.translate(originX, originY);
    ctx.scale(scaleX, scaleY);
    const activeHex =
      puzzle.palette.find((sw) => sw.num === selectedColorRef.current)?.hex || '#1E4D3B';
    const trailActive = swipeTrailRef.current.render(ctx, activeHex, {
      calmMotion: a11yPrefs.calmMotion,
      lineWidth: 10 / Math.max(0.4, displayScale),
    });
    ctx.restore();

    ctx.restore();

    if (alivePulses.length > 0 || aliveSparkles.length > 0 || trailActive) {
      fxRafRef.current = requestAnimationFrame(drawLabelsAndFx);
    } else {
      fxRafRef.current = null;
    }
  }, [puzzle, peekingArt, a11yPrefs.calmMotion]);

  useEffect(() => {
    drawLabelsAndFx();
    return () => {
      if (fxRafRef.current !== null) {
        cancelAnimationFrame(fxRafRef.current);
        fxRafRef.current = null;
      }
    };
  }, [drawLabelsAndFx, filledIds, selectedColorNum, zoom, pan, viewportTick, peekingArt]);

  const ensureFxLoop = useCallback(() => {
    if (fxRafRef.current === null) {
      fxRafRef.current = requestAnimationFrame(drawLabelsAndFx);
    }
  }, [drawLabelsAndFx]);

  const spawnSwatchCelebration = useCallback(
    (cx: number, cy: number, swatchHex: string, scaleFactor = 1) => {
      const now = performance.now();
      const colors = [swatchHex, '#FDE047', '#FFFFFF', '#74C6A3'];
      const count = 18;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        const speed = (60 + Math.random() * 110) * scaleFactor;
        sparklesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 25 * scaleFactor,
          size: (5 + Math.random() * 6) * scaleFactor,
          color: colors[i % colors.length],
          startMs: now,
          durationMs: 560 + Math.random() * 240,
        });
      }
      ensureFxLoop();
    },
    [ensureFxLoop]
  );

  // Per-palette completion stats
  const paletteStats = useMemo(() => {
    const map = new Map<number, { filled: number; total: number; done: boolean }>();
    if (!puzzle) return map;
    for (const sw of puzzle.palette) {
      const regs = puzzle.regionsByColor.get(sw.num) || [];
      let f = 0;
      for (const r of regs) {
        if (filledIds.has(r.id)) f++;
      }
      map.set(sw.num, { filled: f, total: regs.length, done: regs.length > 0 && f >= regs.length });
    }
    return map;
  }, [puzzle, filledIds]);

  const totalRegions = puzzle?.regions.length ?? 0;
  const filledCount = filledIds.size;
  const [focused,setFocused] = useState(false);
  const progressPct =
    puzzlePercent(filledCount, totalRegions);
  const isComplete = totalRegions > 0 && filledCount >= totalRegions;

  const activeSwatch = useMemo(
    () => puzzle?.palette.find((s) => s.num === selectedColorNum) ?? null,
    [puzzle, selectedColorNum]
  );
  const activeSwatchStat = paletteStats.get(selectedColorNum) || { filled: 0, total: 0, done: false };
  const activeRemaining = Math.max(0, activeSwatchStat.total - activeSwatchStat.filled);

  const visiblePalette = useMemo(() => {
    if (!puzzle) return [];
    if (!hideCompletedSwatches) return puzzle.palette;
    const remaining = puzzle.palette.filter((sw) => !(paletteStats.get(sw.num)?.done ?? false));
    return remaining.length > 0 ? remaining : puzzle.palette;
  }, [puzzle, hideCompletedSwatches, paletteStats]);

  const completedColorCount = useMemo(() => {
    let c = 0;
    for (const stat of paletteStats.values()) {
      if (stat.done) c++;
    }
    return c;
  }, [paletteStats]);

  /**
   * Reveals a single region immediately (used by both tap and Hold-and-Drag swipe-to-fill).
   */
  const revealRegionLive = useCallback(
    (reg: BakedCbnRegion, tapX: number, tapY: number, deferCommit = false): boolean => {
      if (!puzzle || filledIdsRef.current.has(reg.id)) return false;

      const nextFilled = new Set(filledIdsRef.current);
      nextFilled.add(reg.id);
      filledIdsRef.current = nextFilled;
      fillOrderRef.current.push(reg.id);
      setFilledIds(nextFilled);

      if (!deferCommit) {
        setUndoHistory((prev) => [...prev.slice(-49), [reg.id]]);
        saveCbnProgress(
          page.id,
          nextFilled,
          puzzle.regions.length,
          detailModeRef.current,
          fillOrderRef.current,
          puzzle.revision
        );
      }

      // Bounded O(bbox) Layer 1 & Layer 2 update — with silky Happy Color region-clipped radial wave!
      const maskCtx = maskCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const ovCtx = overlayCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const nextComplete = nextFilled.size >= puzzle.regions.length;
      const [bx, by, bw, bh] = reg.bbox;
      const useWave =
        !a11yPrefs.calmMotion &&
        !nextComplete &&
        bw * bh <= 320000 &&
        activeWavesRef.current.length < 4;

      if (maskCtx && ovCtx) {
        if (useWave) {
          const maxCornerDist = Math.max(
            Math.hypot(tapX - bx, tapY - by),
            Math.hypot(tapX - (bx + bw), tapY - by),
            Math.hypot(tapX - bx, tapY - (by + bh)),
            Math.hypot(tapX - (bx + bw), tapY - (by + bh))
          );
          activeWavesRef.current.push({
            reg,
            originX: tapX,
            originY: tapY,
            maxRadius: Math.max(28, maxCornerDist + 24),
            startMs: performance.now(),
            durationMs: 210,
          });
          if (waveRafRef.current === null) {
            waveRafRef.current = requestAnimationFrame(() => stepRegionWaves(puzzle));
          }
        } else if (nextComplete) {
          cancelActiveWaves();
          renderMaskAndOverlayRect(puzzle, maskCtx, ovCtx, nextFilled, null);
        } else {
          renderMaskAndOverlayRect(puzzle, maskCtx, ovCtx, nextFilled, selectedColorRef.current, [
            bx - 2,
            by - 2,
            bw + 4,
            bh + 4,
          ]);
        }
      }

      const now = performance.now();
      if (now - streakRef.current.lastMs < 950) {
        streakRef.current.count += 1;
      } else {
        streakRef.current.count = 0;
      }
      streakRef.current.lastMs = now;
      if (soundEnabledRef.current) {
        playMarimbaPop(streakRef.current.count);
      }

      const swatchHex = puzzle.palette.find((p) => p.num === reg.colorNum)?.hex || '#1E4D3B';
      const maxR = Math.min(240, Math.max(40, Math.hypot(reg.bbox[2], reg.bbox[3]) * 0.68));
      pulsesRef.current.push({
        x: tapX,
        y: tapY,
        maxRadius: maxR,
        startMs: now,
        durationMs: 260,
        color: swatchHex,
        kind: 'reveal',
      });
      ensureFxLoop();

      const resScale = Math.max(1, puzzle.width / 900);
      if (nextComplete) {
        if (soundEnabledRef.current) playSwatchCompleteChord();
        spawnSwatchCelebration(puzzle.width * 0.5, puzzle.height * 0.45, swatchHex, resScale * 1.6);
        animateCameraTo(1, 0, 0, 380);
        showToast('Masterpiece complete!', 2600);
        setTimeout(() => setShowCompletionModal(true), 460);
        return true;
      }

      // Check if swatch just hit 100% -> sparkle burst + chord + optional auto-advance
      const sameColorRegs = puzzle.regionsByColor.get(reg.colorNum) || [];
      if (sameColorRegs.every((r) => nextFilled.has(r.id))) {
        if (soundEnabledRef.current) playSwatchCompleteChord();
        spawnSwatchCelebration(reg.labelX, reg.labelY, swatchHex, resScale);
        if (autoAdvanceRef.current) {
          const curIdx = puzzle.palette.findIndex((sw) => sw.num === reg.colorNum);
          const ordered = [
            ...puzzle.palette.slice(curIdx + 1),
            ...puzzle.palette.slice(0, Math.max(0, curIdx)),
          ];
          const nextSw = ordered.find((sw) =>
            (puzzle.regionsByColor.get(sw.num) || []).some((r) => !nextFilled.has(r.id))
          );
          if (nextSw) {
            setTimeout(() => {
              selectedColorRef.current = nextSw.num;
              setSelectedColorNum(nextSw.num);
              showToast(`Color #${reg.colorNum} complete · Next #${nextSw.num}`, 1500);
            }, 320);
          }
        } else {
          showToast(`Color #${reg.colorNum} complete!`, 1400);
        }
      }
      return true;
    },
    [
      puzzle,
      page.id,
      a11yPrefs.calmMotion,
      stepRegionWaves,
      cancelActiveWaves,
      ensureFxLoop,
      spawnSwatchCelebration,
      showToast,
      animateCameraTo,
    ]
  );

  // Convert client pointer to puzzle canvas coordinates
  const clientToPuzzlePoint = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      if (!puzzle || !paperRef.current) return null;
      const rect = paperRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const x = Math.floor(((clientX - rect.left) / rect.width) * puzzle.width);
      const y = Math.floor(((clientY - rect.top) / rect.height) * puzzle.height);
      if (x < 0 || y < 0 || x >= puzzle.width || y >= puzzle.height) return null;
      return { x, y };
    },
    [puzzle]
  );

  const paintAlongSwipeSegment = useCallback(
    (fromPt: { x: number; y: number }, toPt: { x: number; y: number }, batchIds: number[]) => {
      if (!puzzle) return;
      const dx = toPt.x - fromPt.x;
      const dy = toPt.y - fromPt.y;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(dist / 6));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const sx = Math.round(fromPt.x + dx * t);
        const sy = Math.round(fromPt.y + dy * t);
        if (sx < 0 || sy < 0 || sx >= puzzle.width || sy >= puzzle.height) continue;
        const id = puzzle.regionIdMap[sy * puzzle.width + sx];
        if (id === 0 || filledIdsRef.current.has(id)) continue;
        const reg = puzzle.regionById.get(id);
        if (reg && reg.colorNum === selectedColorRef.current) {
          if (revealRegionLive(reg, sx, sy, true)) {
            batchIds.push(reg.id);
          }
        }
      }
    },
    [puzzle, revealRegionLive]
  );

  // Pointer handlers: Hold-and-Drag Swipe-to-Fill + Clamped 1-finger Pan + True Focal 2-finger Pinch Zoom + Double-Tap Smart Zoom
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelCameraAnim();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const vpRect = viewportRef.current?.getBoundingClientRect();
      const vpCx = vpRect ? vpRect.left + vpRect.width * 0.5 : midX;
      const vpCy = vpRect ? vpRect.top + vpRect.height * 0.5 : midY;

      gestureRef.current = {
        mode: 'pinch',
        startX: midX,
        startY: midY,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        moved: true,
        pinchStartDist: Math.max(12, dist),
        pinchStartZoom: zoomRef.current,
        pinchFocalRelX: midX - vpCx,
        pinchFocalRelY: midY - vpCy,
        lastCanvasPt: null,
        swipeBatchIds: [],
      };
      return;
    }

    if (activePointersRef.current.size === 1) {
      const pt = clientToPuzzlePoint(e.clientX, e.clientY);
      let startSwipeFill = false;
      const batchIds: number[] = [];

      if (puzzle && pt && !isComplete) {
        const id = puzzle.regionIdMap[pt.y * puzzle.width + pt.x];
        if (id > 0 && !filledIdsRef.current.has(id)) {
          const reg = puzzle.regionById.get(id);
          if (reg && reg.colorNum === selectedColorRef.current) {
            startSwipeFill = true;
            if (revealRegionLive(reg, pt.x, pt.y, true)) {
              batchIds.push(reg.id);
            }
          }
        }
      }

      gestureRef.current = {
        mode: startSwipeFill ? 'swipeFill' : 'panOrTap',
        startX: e.clientX,
        startY: e.clientY,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        moved: false,
        pinchStartDist: 0,
        pinchStartZoom: zoomRef.current,
        pinchFocalRelX: 0,
        pinchFocalRelY: 0,
        lastCanvasPt: pt,
        swipeBatchIds: batchIds,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;
    if (!g) return;

    if (g.mode === 'pinch' && activePointersRef.current.size === 2 && g.pinchStartDist > 0) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const nextZoom = clamp(g.pinchStartZoom * (dist / g.pinchStartDist), 1, MAX_ZOOM);
      const ratio = nextZoom / g.pinchStartZoom;
      // Focal-locked zoom math: keeps exact artwork pixel glued beneath finger midpoint!
      const rawPanX =
        g.pinchFocalRelX - (g.pinchFocalRelX - g.startPanX) * ratio + (midX - g.startX);
      const rawPanY =
        g.pinchFocalRelY - (g.pinchFocalRelY - g.startPanY) * ratio + (midY - g.startY);
      const clamped = clampPan(rawPanX, rawPanY, nextZoom);
      zoomRef.current = nextZoom;
      panRef.current = clamped;
      setZoom(nextZoom);
      setPan(clamped);
      g.moved = true;
      return;
    }

    if (g.mode === 'swipeFill' && activePointersRef.current.size === 1) {
      const curPt = clientToPuzzlePoint(e.clientX, e.clientY);
      if (curPt) {
        paintAlongSwipeSegment(g.lastCanvasPt ?? curPt, curPt, g.swipeBatchIds);
        swipeTrailRef.current.push(curPt.x, curPt.y);
        ensureFxLoop();
        g.lastCanvasPt = curPt;
      }
      g.moved = true;
      return;
    }

    if (g.mode === 'panOrTap' && activePointersRef.current.size === 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.hypot(dx, dy) > 7) {
        g.moved = true;
        if (zoomRef.current > 1.02) {
          const clamped = clampPan(g.startPanX + dx, g.startPanY + dy, zoomRef.current);
          panRef.current = clamped;
          setPan(clamped);
        }
      }
    }
  };

  const onPointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    const isLastPointer = activePointersRef.current.size <= 1;
    activePointersRef.current.delete(e.pointerId);

    if (g && g.mode === 'swipeFill' && g.swipeBatchIds.length > 0 && puzzle) {
      const batch = [...g.swipeBatchIds];
      g.swipeBatchIds = [];
      setUndoHistory((prev) => [...prev.slice(-49), batch]);
      saveCbnProgress(
        page.id,
        filledIdsRef.current,
        puzzle.regions.length,
        detailModeRef.current,
        fillOrderRef.current,
        puzzle.revision
      );
    } else if (
      e.type === 'pointerup' &&
      isLastPointer &&
      g &&
      g.mode === 'panOrTap' &&
      !g.moved &&
      puzzle
    ) {
      const now = performance.now();
      const pt = clientToPuzzlePoint(e.clientX, e.clientY);
      const id = pt ? puzzle.regionIdMap[pt.y * puzzle.width + pt.x] : 0;
      const hitUnfilledWrong =
        !isComplete &&
        id > 0 &&
        !filledIdsRef.current.has(id) &&
        puzzle.regionById.get(id)?.colorNum !== selectedColorRef.current;

      // Double-tap on filled/canvas space toggles smart zoom (1x <-> 2.8x focused on tap)
      const prevTap = lastTapRef.current;
      if (
        !hitUnfilledWrong &&
        prevTap &&
        now - prevTap.time < 320 &&
        Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 32
      ) {
        lastTapRef.current = null;
        if (zoomRef.current > 1.25) {
          animateCameraTo(1, 0, 0, 260);
        } else {
          const vpRect = viewportRef.current?.getBoundingClientRect();
          const relX = vpRect ? e.clientX - (vpRect.left + vpRect.width * 0.5) : 0;
          const relY = vpRect ? e.clientY - (vpRect.top + vpRect.height * 0.5) : 0;
          const targetZ = 2.8;
          animateCameraTo(targetZ, -relX * (targetZ - 1), -relY * (targetZ - 1), 280);
        }
      } else {
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        if (hitUnfilledWrong && pt) {
          const reg = puzzle.regionById.get(id);
          if (reg) {
            if (soundEnabledRef.current) playSoftThud();
            pulsesRef.current.push({
              x: pt.x,
              y: pt.y,
              maxRadius: 24,
              startMs: now,
              durationMs: 240,
              color: '#64748B',
              kind: 'wrong',
            });
            ensureFxLoop();
            showToast(`Color #${reg.colorNum}`, 1050);
          }
        }
      }
    }

    if (activePointersRef.current.size === 0) {
      gestureRef.current = null;
    }
  };

  // Cursor-focal wheel zoom (trackpad & mouse wheel)
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    cancelCameraAnim();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    const prevZ = zoomRef.current;
    const nextZ = clamp(prevZ * factor, 1, MAX_ZOOM);
    if (nextZ <= 1.02) {
      zoomRef.current = 1;
      panRef.current = { x: 0, y: 0 };
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const vpRect = viewportRef.current?.getBoundingClientRect();
    const relX = vpRect ? e.clientX - (vpRect.left + vpRect.width * 0.5) : 0;
    const relY = vpRect ? e.clientY - (vpRect.top + vpRect.height * 0.5) : 0;
    const ratio = nextZ / prevZ;
    const rawX = relX - (relX - panRef.current.x) * ratio;
    const rawY = relY - (relY - panRef.current.y) * ratio;
    const clamped = clampPan(rawX, rawY, nextZ);
    zoomRef.current = nextZ;
    panRef.current = clamped;
    setZoom(nextZ);
    setPan(clamped);
  };

  // Actions: Undo, Smart Animated Hint, Reset, DEV Color All, Save PNG
  const handleUndo = useCallback(() => {
    if (!puzzle || undoHistory.length === 0) return;
    const lastBatch = undoHistory[undoHistory.length - 1];
    const nextFilled = new Set(filledIdsRef.current);
    const batchSet = new Set(lastBatch);
    for (const id of lastBatch) nextFilled.delete(id);
    fillOrderRef.current = fillOrderRef.current.filter((id) => !batchSet.has(id));
    filledIdsRef.current = nextFilled;
    setFilledIds(nextFilled);
    setUndoHistory((prev) => prev.slice(0, -1));
    saveCbnProgress(
      page.id,
      nextFilled,
      puzzle.regions.length,
      detailModeRef.current,
      fillOrderRef.current,
      puzzle.revision
    );
    redrawFullMaskAndOverlay(puzzle, nextFilled, selectedColorRef.current);
    showToast(lastBatch.length > 1 ? `Undid ${lastBatch.length} fills` : 'Undid', 1100);
  }, [puzzle, undoHistory, page.id, redrawFullMaskAndOverlay, showToast]);

  const handleHint = useCallback(() => {
    if (!puzzle || isComplete) return;
    const activeRegs = (puzzle.regionsByColor.get(selectedColorRef.current) || []).filter(
      (r) => !filledIdsRef.current.has(r.id)
    );
    let target: BakedCbnRegion | undefined;
    if (activeRegs.length > 0) {
      // Prioritize smallest remaining region of the active color (most helpful for elusive details!)
      target = [...activeRegs].sort((a, b) => a.inscribedRadius - b.inscribedRadius)[0];
    } else {
      target = puzzle.regions.find((r) => !filledIdsRef.current.has(r.id));
      if (target) {
        selectedColorRef.current = target.colorNum;
        setSelectedColorNum(target.colorNum);
      }
    }
    if (!target) return;

    const idealZoom =
      target.inscribedRadius < 10
        ? 4.6
        : target.inscribedRadius < 16
        ? 3.4
        : target.inscribedRadius < 26
        ? 2.4
        : 1.85;
    const targetZoom = clamp(Math.max(zoomRef.current, idealZoom), 1.7, MAX_ZOOM);
    const paperEl = paperRef.current;
    if (paperEl) {
      const normX = target.labelX / puzzle.width - 0.5;
      const normY = target.labelY / puzzle.height - 0.5;
      animateCameraTo(
        targetZoom,
        -normX * paperEl.offsetWidth * targetZoom,
        -normY * paperEl.offsetHeight * targetZoom,
        360
      );
    }

    pulsesRef.current.push({
      x: target.labelX,
      y: target.labelY,
      maxRadius: 64,
      startMs: performance.now(),
      durationMs: 1700,
      color: '#F59E0B',
      kind: 'hint',
    });
    ensureFxLoop();
    showToast(`Located #${target.colorNum}`, 1400);
  }, [puzzle, isComplete, animateCameraTo, ensureFxLoop, showToast]);

  // Keyboard shortcuts for effortless desktop/iPad-keyboard workflow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleHint();
        return;
      }
      if (e.key === '0' && !e.metaKey && !e.ctrlKey) {
        animateCameraTo(1, 0, 0, 240);
        return;
      }
      if (e.code === 'Space' && !e.repeat && puzzle && !isComplete) {
        e.preventDefault();
        setPeekingArt(true);
        return;
      }
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && puzzle) {
        e.preventDefault();
        const pool = hideCompletedSwatches ? visiblePalette : puzzle.palette;
        if (pool.length === 0) return;
        const idx = pool.findIndex((s) => s.num === selectedColorRef.current);
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const next = pool[(idx + delta + pool.length) % pool.length];
        if (next) setSelectedColorNum(next.num);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setPeekingArt(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleUndo, handleHint, animateCameraTo, puzzle, isComplete, hideCompletedSwatches, visiblePalette]);

  const handleReset = useCallback(() => {
    if (!puzzle) return;
    const empty = new Set<number>();
    filledIdsRef.current = empty;
    fillOrderRef.current = [];
    setFilledIds(empty);
    setUndoHistory([]);
    clearCbnProgress(page.id, detailModeRef.current);
    setConfirmReset(false);
    animateCameraTo(1, 0, 0, 240);
    const firstNum = puzzle.palette[0]?.num ?? 1;
    selectedColorRef.current = firstNum;
    setSelectedColorNum(firstNum);
    redrawFullMaskAndOverlay(puzzle, empty, firstNum);
    showToast('Page reset', 1400);
  }, [puzzle, page.id, animateCameraTo, redrawFullMaskAndOverlay, showToast]);

  const handleDevColorAll = useCallback(() => {
    if (!puzzle) return;
    const allIds = new Set(puzzle.regions.map((r) => r.id));
    filledIdsRef.current = allIds;
    fillOrderRef.current = puzzle.regions.map((r) => r.id);
    setFilledIds(allIds);
    saveCbnProgress(
      page.id,
      allIds,
      puzzle.regions.length,
      detailModeRef.current,
      fillOrderRef.current,
      puzzle.revision
    );
    redrawFullMaskAndOverlay(puzzle, allIds, null);
    animateCameraTo(1, 0, 0, 260);
    showToast('DEV: Revealed 100% pristine artwork', 2000);
    setTimeout(() => setShowCompletionModal(true), 350);
  }, [puzzle, page.id, redrawFullMaskAndOverlay, animateCameraTo, showToast]);

  const handleSavePng = useCallback(() => {
    if (!puzzle) return;
    const out = document.createElement('canvas');
    out.width = puzzle.width;
    out.height = puzzle.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    if (artCanvasRef.current) ctx.drawImage(artCanvasRef.current, 0, 0);
    if (!isComplete) {
      if (maskCanvasRef.current) ctx.drawImage(maskCanvasRef.current, 0, 0);
      if (overlayCanvasRef.current) ctx.drawImage(overlayCanvasRef.current, 0, 0);
    }

    const link = document.createElement('a');
    link.download = `${page.id}-color-by-number.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    showToast('PNG download requested', 1600);
  }, [puzzle, isComplete, page.id, showToast]);

  // Open full-stage Happy-Color slow timelapse player with real chronological stroke order
  const openTimelapsePlayer = useCallback(() => {
    if (!puzzle || !artCanvasRef.current) return;
    if (filledIdsRef.current.size < 3) {
      showToast('Color at least 3 shapes to watch a timelapse', 1700);
      return;
    }
    const order =
      fillOrderRef.current.length > 0
        ? [...fillOrderRef.current]
        : Array.from(filledIdsRef.current);
    setTimelapseOrderSnapshot(order);
    setShowCompletionModal(false);
    setShowTimelapseModal(true);
  }, [puzzle, showToast]);

  const timelapseSource = useMemo<TimelapseSource | null>(() => {
    if (!showTimelapseModal || !puzzle || !artCanvasRef.current) return null;
    return {
      kind: 'cbn',
      puzzle,
      artCanvas: artCanvasRef.current,
      fillOrder: timelapseOrderSnapshot,
      title: page.title,
      subtitle: `${timelapseOrderSnapshot.length} of ${puzzle.regions.length} shapes · ${
        detailMode === 'masterpiece' ? 'Masterpiece+' : 'Standard'
      }`,
    };
  }, [showTimelapseModal, puzzle, timelapseOrderSnapshot, page.title, detailMode]);

  // Expose lightweight `window.__CBN_TEST__` bridge on dev hosts only
  useEffect(() => {
    if (!isDevHost || !puzzle) {
      if (typeof window !== 'undefined') delete window.__CBN_TEST__;
      return;
    }

    window.__CBN_TEST__ = {
      setFillRatio: (ratio: number) => {
        const clamped = clamp(ratio, 0, 1);
        const sorted = [...puzzle.regions].sort(
          (a, b) => a.colorNum - b.colorNum || a.labelX - b.labelX
        );
        const count = Math.round(sorted.length * clamped);
        const nextFilled = new Set(sorted.slice(0, count).map((r) => r.id));
        filledIdsRef.current = nextFilled;
        setFilledIds(nextFilled);
        const nextOpen = puzzle.palette.find((sw) =>
          (puzzle.regionsByColor.get(sw.num) || []).some((r) => !nextFilled.has(r.id))
        );
        const nextColor = nextOpen ? nextOpen.num : selectedColorRef.current;
        selectedColorRef.current = nextColor;
        setSelectedColorNum(nextColor);
        redrawFullMaskAndOverlay(
          puzzle,
          nextFilled,
          nextFilled.size >= puzzle.regions.length ? null : nextColor
        );
        return { filledCount: nextFilled.size, totalRegions: puzzle.regions.length };
      },
      fillColor: (colorNum: number) => {
        const regs = puzzle.regionsByColor.get(colorNum) || [];
        const nextFilled = new Set(filledIdsRef.current);
        for (const r of regs) nextFilled.add(r.id);
        filledIdsRef.current = nextFilled;
        setFilledIds(nextFilled);
        redrawFullMaskAndOverlay(
          puzzle,
          nextFilled,
          nextFilled.size >= puzzle.regions.length ? null : selectedColorRef.current
        );
        return { filledCount: nextFilled.size, totalRegions: puzzle.regions.length };
      },
      simulateSwipe: (colorNum: number, count = 4) => {
        selectedColorRef.current = colorNum;
        setSelectedColorNum(colorNum);
        const targets = (puzzle.regionsByColor.get(colorNum) || [])
          .filter((r) => !filledIdsRef.current.has(r.id))
          .slice(0, count);
        const batch: number[] = [];
        for (let i = 0; i < targets.length; i++) {
          const t = targets[i];
          if (revealRegionLive(t, t.labelX, t.labelY, true)) {
            batch.push(t.id);
          }
        }
        if (batch.length > 0) {
          setUndoHistory((prev) => [...prev.slice(-49), batch]);
          saveCbnProgress(
            page.id,
            filledIdsRef.current,
            puzzle.regions.length,
            detailModeRef.current,
            fillOrderRef.current,
            puzzle.revision
          );
        }
        return { swiped: batch.length, filledCount: filledIdsRef.current.size };
      },
      setZoom: (z: number, cx?: number, cy?: number) => {
        const nextZ = clamp(z, 1, MAX_ZOOM);
        let nextPan = { x: 0, y: 0 };
        if (nextZ > 1.02 && paperRef.current) {
          const targetX = cx ?? puzzle.width * 0.5;
          const targetY = cy ?? puzzle.height * 0.5;
          const normX = targetX / puzzle.width - 0.5;
          const normY = targetY / puzzle.height - 0.5;
          nextPan = clampPan(
            -normX * paperRef.current.offsetWidth * nextZ,
            -normY * paperRef.current.offsetHeight * nextZ,
            nextZ
          );
        }
        setZoom(nextZ);
        setPan(nextPan);
        return { zoom: nextZ, pan: nextPan };
      },
      getStats: () => {
        const maskCtx = maskCanvasRef.current?.getContext('2d', { willReadFrequently: true });
        let maskAlphaFilled: number | null = null;
        let maskAlphaUnfilled: number | null = null;
        if (maskCtx) {
          const filledReg = puzzle.regions.find((r) => filledIdsRef.current.has(r.id));
          const unfilledReg = puzzle.regions.find((r) => !filledIdsRef.current.has(r.id));
          if (filledReg) {
            maskAlphaFilled = maskCtx.getImageData(
              Math.round(filledReg.labelX),
              Math.round(filledReg.labelY),
              1,
              1
            ).data[3];
          }
          if (unfilledReg) {
            maskAlphaUnfilled = maskCtx.getImageData(
              Math.round(unfilledReg.labelX),
              Math.round(unfilledReg.labelY),
              1,
              1
            ).data[3];
          }
        }
        const total = puzzle.regions.length;
        const count = filledIdsRef.current.size;
        return {
          pageId: page.id,
          filledCount: count,
          totalRegions: total,
          progressPct: puzzlePercent(count, total),
          activeColor: selectedColorRef.current,
          zoom: zoomRef.current,
          detailMode: detailModeRef.current,
          maskAlphaFilled,
          maskAlphaUnfilled,
        };
      },
    };

    return () => {
      delete window.__CBN_TEST__;
    };
  }, [isDevHost, puzzle, page.id, redrawFullMaskAndOverlay, revealRegionLive, clampPan]);

  const cbnOverflowItems: StudioOverflowItem[] = [
    ...(isDevHost && puzzle
      ? [
          {
            id: 'dev-color-all',
            label: 'DEV: Color All',
            icon: <Sparkles className="w-4 h-4 text-amber-500" />,
            onClick: handleDevColorAll,
          },
        ]
      : []),
    ...(puzzle && filledCount >= 3
      ? [
          {
            id: 'timelapse',
            label: 'Watch Timelapse',
            icon: <Film className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />,
            onClick: openTimelapsePlayer,
          },
        ]
      : []),
    {
      id: 'detail-toggle',
      label: detailMode === 'masterpiece' ? 'Switch to Standard Detail' : 'Switch to Masterpiece+ Detail',
      icon: <Layers className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />,
      onClick: () => handleSwitchDetailMode(detailMode === 'masterpiece' ? 'standard' : 'masterpiece'),
    },
    {
      id: 'chimes',
      label: soundEnabled ? 'Mute Chimes' : 'Enable Chimes',
      keepOpen: true,
      icon: soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />,
      onClick: () => setSoundEnabled((s) => !s),
    },
    {
      id: 'soundscape',
      label: `Ambience: ${AMBIENT_SOUNDSCAPES.find((s) => s.id === ambientAudioMode)?.shortLabel || 'Off'}`,
      active: ambientAudioMode !== 'off',
      keepOpen: true,
      icon:
        ambientAudioMode === 'fireplace' ? (
          <Flame className="w-4 h-4 text-amber-500" />
        ) : ambientAudioMode === 'rain' ? (
          <CloudRain className="w-4 h-4 text-sky-500" />
        ) : ambientAudioMode === 'wind' ? (
          <Wind className="w-4 h-4 text-teal-500" />
        ) : (
          <VolumeX className="w-4 h-4" />
        ),
      onClick: cycleAmbientAudio,
    },
    {
      id: 'shortcuts',
      label: 'Shortcuts & Accessibility (?)',
      icon: <HelpCircle className="w-4 h-4" />,
      onClick: () => setShowShortcuts(true),
    },
    {
      id: 'theme',
      label: isDark ? 'Light Mode' : 'Dark Mode',
      keepOpen: true,
      icon: isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />,
      onClick: toggleTheme,
    },
    ...(filledCount > 0
      ? [
          {
            id: 'reset',
            label: 'Reset Page',
            danger: true,
            icon: <RotateCcw className="w-4 h-4" />,
            onClick: () => setConfirmReset(true),
          },
        ]
      : []),
  ];

  // SVG progress ring geometry for sculpted circular paint-well swatches
  const RING_R = 22;
  const RING_CIRC = 2 * Math.PI * RING_R;

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] flex flex-col bg-[#EEEAE2] dark:bg-[#0F0E0D] text-[#1F1D1B] dark:text-[#F3F0EA] select-none overflow-hidden transition-colors">
      {/* Streamlined Calm Studio Header (Zero Button Bloat) */}
      <header hidden={focused} className="pt-[env(safe-area-inset-top)] bg-[#FAF9F7]/96 dark:bg-[#171614]/96 backdrop-blur-md border-b border-[#E3DFD6] dark:border-[#2A2724] shrink-0 z-20">
        <div className="h-14 sm:h-[60px] px-2.5 sm:px-4 flex items-center justify-between gap-2">
          {/* Left: Back + Title + Live Progress Bar */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleExit}
              aria-label="Back to Color by Number gallery"
              className="min-w-[42px] min-h-[42px] rounded-xl border border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] hover:bg-[#F2EFE9] dark:hover:bg-[#2B2825] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <ComfortButton dark={isDark} puzzle />
            <div className="min-w-0 flex-1 max-w-[260px] sm:max-w-[320px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-display text-sm sm:text-base font-semibold truncate">
                  {page.title}
                </h1>
                {scratchBadge.visible && (
                  <span
                    title={scratchBadge.title}
                    className="px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0"
                  >
                    {scratchBadge.label}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="hidden lg:block flex-1 max-w-28 h-1.5 rounded-full bg-[#E3DFD6] dark:bg-[#2C2926] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E4D3B] dark:bg-[#74C6A3] transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium text-[#6B655D] dark:text-[#A39C92] tabular-nums whitespace-nowrap">
                  {progressPct}%
                  {totalRegions > 0 && (
                    <span className="hidden sm:inline">
                      {' '}
                      · {filledCount}/{totalRegions}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Center: Standard vs Masterpiece+ Detail Mode Segmented Control */}
          {puzzle && (
            <div
              role="group"
              aria-label="Puzzle Detail Level"
              className="hidden md:flex items-center p-1 rounded-xl bg-[#EFECE5] dark:bg-[#23211E] border border-[#E2DDD4] dark:border-[#302D29] shrink-0"
            >
              <button
                type="button"
                disabled={switchingDetail}
                onClick={() => handleSwitchDetailMode('standard')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  detailMode === 'standard'
                    ? 'bg-white dark:bg-[#161513] text-[#1F1D1B] dark:text-[#F3F0EA] shadow-xs'
                    : 'text-[#6B655D] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                disabled={switchingDetail}
                onClick={() => handleSwitchDetailMode('masterpiece')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  detailMode === 'masterpiece'
                    ? 'bg-[#1E4D3B] text-white shadow-xs'
                    : 'text-[#6B655D] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Masterpiece+</span>
              </button>
            </div>
          )}

          {/* Right: Focused Tactile Studio Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoHistory.length === 0}
              aria-label="Undo last fill"
              title="Undo (Cmd/Ctrl+Z)"
              className="min-w-[42px] min-h-[42px] rounded-xl border border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] hover:bg-[#F2EFE9] dark:hover:bg-[#2B2825] disabled:opacity-35 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleHint}
              disabled={!puzzle || isComplete}
              aria-label="Find next region"
              title="Hint — glide to next region (H)"
              className="min-w-[42px] min-h-[42px] px-2.5 sm:px-3 rounded-xl border border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] hover:bg-[#F2EFE9] dark:hover:bg-[#2B2825] disabled:opacity-35 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <span className="hidden sm:inline">Hint</span>
            </button>

            {puzzle && !isComplete && (
              <button
                type="button"
                onPointerDown={() => setPeekingArt(true)}
                onPointerUp={() => setPeekingArt(false)}
                onPointerLeave={() => setPeekingArt(false)}
                onPointerCancel={() => setPeekingArt(false)}
                aria-label="Hold to peek at finished artwork"
                title="Hold to peek at finished artwork (Space)"
                className={`min-w-[42px] min-h-[42px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                  peekingArt
                    ? 'border-[#1E4D3B] bg-[#1E4D3B] text-white'
                    : 'border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] hover:bg-[#F2EFE9] dark:hover:bg-[#2B2825]'
                }`}
              >
                <Eye className="w-4 h-4" />
              </button>
            )}

            {puzzle && (
              <button
                type="button"
                onClick={e => { e.currentTarget.focus(); openTimelapsePlayer(); }}
                disabled={filledCount < 3}
                aria-label="Watch coloring timelapse"
                title={
                  filledCount < 3
                    ? 'Color at least 3 shapes to watch timelapse'
                    : 'Watch slow coloring timelapse & export video'
                }
                className="hidden sm:inline-flex min-w-[42px] min-h-[42px] px-2.5 rounded-xl border border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] hover:bg-[#F2EFE9] dark:hover:bg-[#2B2825] disabled:opacity-35 text-xs font-semibold items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Film className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />
                <span className="hidden xl:inline">Timelapse</span>
              </button>
            )}

            <div className="hidden lg:flex items-center rounded-xl border border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] overflow-hidden">
              <button
                type="button"
                onClick={() => animateCameraTo(zoomRef.current * 0.78, panRef.current.x * 0.78, panRef.current.y * 0.78, 180)}
                aria-label="Zoom out"
                className="min-w-[36px] min-h-[42px] flex items-center justify-center hover:bg-[#F2EFE9] dark:hover:bg-[#2B2825] cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => animateCameraTo(1, 0, 0, 240)}
                aria-label="Reset zoom"
                className="min-h-[42px] px-2 text-xs font-semibold tabular-nums hover:bg-[#F2EFE9] dark:hover:bg-[#2B2825] cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => animateCameraTo(zoomRef.current * 1.32, panRef.current.x * 1.32, panRef.current.y * 1.32, 180)}
                aria-label="Zoom in"
                className="min-w-[36px] min-h-[42px] flex items-center justify-center hover:bg-[#F2EFE9] dark:hover:bg-[#2B2825] cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <StudioOverflowMenu items={cbnOverflowItems} isDarkMode={isDark} align="right" />

            <button
              type="button"
              onClick={handleSavePng}
              aria-label="Download PNG"
              disabled={!puzzle}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#1E4D3B] hover:bg-[#173D2E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export PNG</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Interactive Canvas Viewport (With Floating White-Glow Canvas Facade in Dark Mode) */}
      <main
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUpOrCancel}
        onPointerCancel={onPointerUpOrCancel}
        onWheel={onWheel}
        className="relative flex-1 flex items-center justify-center overflow-hidden touch-none p-3 sm:p-5 dark:bg-[radial-gradient(circle_at_center,#1B1917_0%,#0C0B0A_78%)]"
      >
        {(loading || switchingDetail) && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 text-sm text-[#6B655D] dark:text-[#A39C92] bg-[#EEEAE2]/75 dark:bg-[#0F0E0D]/75 backdrop-blur-xs">
            <div className="w-8 h-8 rounded-full border-2 border-[#1E4D3B] dark:border-[#74C6A3] border-t-transparent animate-spin" />
            <span>
              {switchingDetail ? 'Refining Masterpiece+ facets…' : 'Preparing studio regions…'}
            </span>
          </div>
        )}

        {loadError && (
          <div className="max-w-md rounded-2xl border border-red-300/60 dark:border-red-500/40 bg-white dark:bg-[#1E1C1A] p-5 text-center space-y-2 shadow-lg">
            <p className="font-semibold text-sm">Could not open puzzle</p>
            <p className="text-xs text-[#6B655D] dark:text-[#A39C92]">{loadError}</p>
          </div>
        )}

        {puzzle && (
          <div
            ref={paperRef}
            style={{
              aspectRatio: `${puzzle.width} / ${puzzle.height}`,
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="relative w-[min(calc(100%-16px),calc((100dvh-236px)*0.75),700px)] max-h-[calc(100%-16px)] h-auto shrink-0 rounded-xl overflow-hidden border border-[#DCD6CB] dark:border-white/65 bg-[#FAF9F7] shadow-[0_14px_42px_rgba(31,29,27,0.14)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.72),0_0_26px_rgba(255,255,255,0.34),0_0_68px_rgba(255,253,248,0.18),0_28px_64px_rgba(0,0,0,0.85)] transition-[box-shadow,border-color] duration-300"
          >
            {/* Layer 0: Pristine full-resolution artwork */}
            <canvas
              ref={artCanvasRef}
              width={puzzle.width}
              height={puzzle.height}
              className="relative w-full h-full block pointer-events-none"
            />
            {/* Layer 1: Warm cotton paper mask + signature active checkerboard */}
            <canvas
              ref={maskCanvasRef}
              width={puzzle.width}
              height={puzzle.height}
              className={`absolute inset-0 w-full h-full block pointer-events-none transition-opacity duration-150 ${
                peekingArt ? 'opacity-0' : 'opacity-100'
              }`}
            />
            {/* Layer 2: Crisp anti-aliased frontier outlines */}
            <canvas
              ref={overlayCanvasRef}
              width={puzzle.width}
              height={puzzle.height}
              className={`absolute inset-0 w-full h-full block pointer-events-none transition-opacity duration-150 ${
                peekingArt ? 'opacity-0' : 'opacity-100'
              }`}
            />
          </div>
        )}

        {/* Layer 3: Retina Viewport-Space Crisp Vector Numbers, Ink Blooms & Hint Reticle */}
        <canvas
          ref={labelsCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
        />

        {/* Quick Fit Control when Zoomed */}
        {zoom > 1.1 && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => animateCameraTo(1, 0, 0, 0)}
            className="absolute top-3 right-3 z-20 min-h-[40px] px-3.5 rounded-xl bg-[#FAF9F7]/95 dark:bg-[#22201E]/95 border border-[#DFDBD2] dark:border-[#34302C] shadow-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Fit ({Math.round(zoom * 100)}%)</span>
          </button>
        )}

        {/* Floating Subtle Feedback Banner */}
        {toast && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#1F1D1B]/92 dark:bg-[#F3F0EA]/95 text-white dark:text-[#181715] text-xs font-semibold shadow-lg pointer-events-none whitespace-nowrap">
            {toast}
          </div>
        )}
      </main>

      {/* Sculpted Ceramic Paint-Well Palette Dock (Signature colorbynumber.com Polish) */}
      {puzzle && (
        <footer className="pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2 px-3 sm:px-4 bg-[#FAF9F7]/96 dark:bg-[#171614]/96 backdrop-blur-md border-t border-[#E3DFD6] dark:border-[#2A2724] shrink-0 z-20">
          {/* Compact Active Color Context Bar */}
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 pb-2 text-xs">
            <FocusSwitch active={focused} toggle={()=>setFocused(v=>!v)}/>
            <div className="flex items-center gap-2 min-w-0">
              {activeSwatch && !isComplete ? (
                <>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20 shrink-0"
                    style={{ backgroundColor: activeSwatch.hex }}
                  />
                  <span className="font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
                    #{activeSwatch.num} {activeSwatch.name || describeHexColor(activeSwatch.hex)}
                  </span>
                  <span aria-hidden="true" className="text-[#A39C92]">
                    ·
                  </span>
                  <span className="text-[#6B655D] dark:text-[#A39C92] tabular-nums whitespace-nowrap">
                    {activeSwatchStat.done
                      ? 'Completed'
                      : `${activeRemaining} ${activeRemaining === 1 ? 'shape' : 'shapes'} left`}
                  </span>
                </>
              ) : (
                <span className="font-semibold text-[#1E4D3B] dark:text-[#74C6A3]">
                  All {puzzle.palette.length} colors complete
                </span>
              )}
            </div>

            <div className={focused ? "hidden" : "flex items-center gap-1.5 shrink-0"}>
              {!isComplete && !activeSwatchStat.done && (
                <button
                  type="button"
                  onClick={handleHint}
                  className="min-h-[44px] px-2.5 rounded-lg border border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] hover:border-[#1E4D3B] dark:hover:border-[#74C6A3] text-[11px] font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Crosshair className="w-3 h-3 text-[#1E4D3B] dark:text-[#74C6A3]" />
                  <span>Hint</span>
                </button>
              )}

              {completedColorCount > 0 && completedColorCount < puzzle.palette.length && (
                <button
                  type="button"
                  onClick={() => setHideCompletedSwatches((v) => !v)}
                  aria-pressed={hideCompletedSwatches}
                  className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    hideCompletedSwatches
                      ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3]'
                      : 'border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] text-[#6B655D] dark:text-[#A39C92]'
                  }`}
                >
                  <EyeOff className="w-3 h-3" />
                  <span className="hidden sm:inline">Hide Done ({completedColorCount})</span>
                  <span className="sm:hidden">{completedColorCount}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setAutoAdvance((v) => !v)}
                aria-pressed={autoAdvance}
                title="Auto-advance to the next incomplete color"
                className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  autoAdvance
                    ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3]'
                    : 'border-[#E2DDD4] dark:border-[#302D29] bg-white dark:bg-[#22201E] text-[#6B655D] dark:text-[#A39C92]'
                }`}
              >
                <FastForward className="w-3 h-3" />
                <span title="Move to the next color when this one is finished">Auto-advance</span>
              </button>
            </div>
          </div>

          {/* Sculpted Circular Swatch Strip with Live SVG Radial Progress Rings */}
          <div className="max-w-5xl mx-auto flex items-center gap-2 overflow-x-auto studio-scroll py-1.5 px-1">
            {visiblePalette.map((sw) => {
              const stat = paletteStats.get(sw.num) || { filled: 0, total: 0, done: false };
              const isSelected = selectedColorNum === sw.num && !isComplete;
              const ratio = stat.total > 0 ? clamp(stat.filled / stat.total, 0, 1) : 0;
              const dashOffset = RING_CIRC * (1 - ratio);

              return (
                <button
                  key={sw.num}
                  ref={(el) => {
                    if (el) swatchButtonRefs.current.set(sw.num, el);
                    else swatchButtonRefs.current.delete(sw.num);
                  }}
                  type="button"
                  onClick={() => {
                    if (isSelected && !stat.done) {
                      handleHint();
                    } else {
                      setSelectedColorNum(sw.num);
                    }
                  }}
                  title={
                    isSelected && !stat.done
                      ? `Tap again to locate next #${sw.num} shape`
                      : `#${sw.num} ${sw.name} (${stat.filled}/${stat.total})`
                  }
                  className={`relative shrink-0 w-[52px] h-[52px] rounded-full flex items-center justify-center transition-transform duration-150 cursor-pointer ${
                    isSelected ? '-translate-y-1 scale-105' : 'hover:scale-105'
                  } ${stat.done ? 'opacity-50' : ''}`}
                >
                  {/* Animated SVG Completion Progress Ring */}
                  <svg
                    viewBox="0 0 52 52"
                    className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                    aria-hidden="true"
                  >
                    <circle
                      cx="26"
                      cy="26"
                      r={RING_R}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={isSelected ? '3' : '2.2'}
                      className={
                        isSelected
                          ? 'text-[#1E4D3B]/20 dark:text-[#74C6A3]/25'
                          : 'text-[#DFDBD2] dark:text-[#332F2B]'
                      }
                    />
                    <circle
                      cx="26"
                      cy="26"
                      r={RING_R}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={isSelected ? '3.2' : '2.4'}
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRC}
                      strokeDashoffset={dashOffset}
                      className={
                        stat.done
                          ? 'text-[#1E4D3B] dark:text-[#74C6A3]'
                          : isSelected
                          ? 'text-[#1E4D3B] dark:text-[#74C6A3]'
                          : 'text-[#6B655D] dark:text-[#A39C92]'
                      }
                    />
                  </svg>

                  {/* Sculpted Ceramic Pigment Well */}
                  <span
                    className={`w-[38px] h-[38px] rounded-full flex items-center justify-center border transition-shadow ${
                      isSelected
                        ? 'border-white dark:border-[#171614] shadow-[0_3px_10px_rgba(0,0,0,0.22)]'
                        : 'border-black/10 dark:border-white/15'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  >
                    <span
                      className="text-[13px] font-bold leading-none inline-flex items-center gap-0.5 tabular-nums"
                      style={{ color: getAccessibleTextColor(sw.hex) }}
                    >
                      {stat.done ? (
                        <Check className="w-4 h-4 stroke-[2.75]" />
                      ) : (
                        <>
                          {a11yPrefs.cvdAids && (
                            <span className="text-[9px] opacity-90">{getCvdSymbol(sw.num)}</span>
                          )}
                          {sw.num}
                        </>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </footer>
      )}

      {/* Reset Confirmation Modal */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setConfirmReset(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#FAF9F7] dark:bg-[#1E1C1A] border border-[#DFDBD2] dark:border-[#322F2B] p-5 shadow-2xl space-y-4"
          >
            <h2 className="font-display text-lg font-semibold">Reset this page?</h2>
            <p className="text-sm text-[#6B655D] dark:text-[#A39C92]">
              This clears your filled regions on <strong>{page.title}</strong> ({detailMode === 'masterpiece' ? 'Masterpiece+' : 'Standard'} mode).
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[42px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                Reset Page
              </button>
            </div>
          </div>
        </div>
      )}

      <ShortcutsModal
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
        isDarkMode={isDark}
        mode="cbn"
      />

      {/* 100% Completion Keepsake Modal with Full-Stage Cinematic Timelapse */}
      {showCompletionModal && puzzle && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCompletionModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#FAF9F7] dark:bg-[#1E1C1A] border border-[#DFDBD2] dark:border-[#322F2B] p-6 shadow-2xl space-y-4 text-center"
          >
            <FinishRibbon/>
            <p className="text-xs font-semibold tracking-wide text-[#1E4D3B] dark:text-[#74C6A3]">
              {puzzle.regions.length} shapes revealed
            </p>
            <h2 className="font-display text-2xl font-semibold">{page.title}</h2>
            <div className="mx-auto w-60 max-h-[40dvh] aspect-[3/4] rounded-xl overflow-hidden border border-[#DFDBD2] dark:border-white/40 shadow-md dark:shadow-[0_0_24px_rgba(255,255,255,0.18)] bg-white">
              <img
                src={page.artImageUrl}
                alt={page.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={e => { e.currentTarget.focus(); openTimelapsePlayer(); }}
                className="min-h-[44px] px-4 rounded-xl bg-[#1E4D3B] hover:bg-[#173D2E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>Watch Timelapse</span>
              </button>
              <button
                type="button"
                onClick={handleSavePng}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#252320] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export PNG</span>
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] text-xs font-semibold cursor-pointer"
              >
                Choose another picture
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Stage Slow Happy-Color Timelapse Modal */}
      <CbnTimelapseModal
        isOpen={showTimelapseModal}
        source={timelapseSource}
        onClose={() => setShowTimelapseModal(false)}
      />
    </div>
  );
};
