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
  Download,
  Eye,
  FastForward,
  Flame,
  HelpCircle,
  Lightbulb,
  Maximize2,
  Moon,
  Play,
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
  clearCbnProgress,
  loadBakedCbnPuzzle,
  loadCbnProgress,
  renderMaskAndOverlayRect,
  saveCbnProgress,
  type BakedCbnPuzzle,
  type BakedCbnRegion,
} from '../lib/colorByNumber';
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
    maskAlphaFilled: number | null;
    maskAlphaUnfilled: number | null;
  };
}

declare global {
  interface Window {
    __CBN_TEST__?: CbnTestBridge;
  }
}

const MAX_ZOOM = 3.5;
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function isColorLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.64;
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
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);

  osc.connect(gain);
  harmonic.connect(harmGain);
  harmGain.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  harmonic.start(now);
  osc.stop(now + 0.16);
  harmonic.stop(now + 0.16);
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
    gain.gain.exponentialRampToValueAtTime(0.085, start + 0.015);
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
  gain.gain.setValueAtTime(0.06, now);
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

  const [puzzle, setPuzzle] = useState<BakedCbnPuzzle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [filledIds, setFilledIds] = useState<Set<number>>(() => loadCbnProgress(page.id));
  const filledIdsRef = useRef<Set<number>>(filledIds);
  useEffect(() => {
    filledIdsRef.current = filledIds;
  }, [filledIds]);

  const [undoHistory, setUndoHistory] = useState<number[][]>([]);
  const [selectedColorNum, setSelectedColorNum] = useState<number>(1);
  const selectedColorRef = useRef<number>(selectedColorNum);
  useEffect(() => {
    selectedColorRef.current = selectedColorNum;
  }, [selectedColorNum]);

  const [toast, setToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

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
  const [peekingArt, setPeekingArt] = useState(false);
  const [replayingReveal, setReplayingReveal] = useState(false);
  const replayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const replayRafRef = useRef<number | null>(null);
  const swipeTrailRef = useRef<SwipeTrail>(new SwipeTrail());
  const scratchBadge = getScratchBadgeProps();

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
    } catch {
      // Ignore storage error
    }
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

  // Viewport transform (pan / zoom capped at 3.5x)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  useEffect(() => {
    zoomRef.current = zoom;
    panRef.current = pan;
  }, [zoom, pan]);

  // 4-Layer Canvas Stack
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const pendingTestZoomRef = useRef<{ z: number; reg: BakedCbnRegion } | null>(null);
  const artCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelsCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const pulsesRef = useRef<PulseAnimation[]>([]);
  const sparklesRef = useRef<SparkleParticle[]>([]);
  const fxRafRef = useRef<number | null>(null);
  const streakRef = useRef<{ count: number; lastMs: number }>({ count: 0, lastMs: 0 });

  // Pointer, pinch & Hold-and-Drag Swipe-to-Fill tracking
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
    lastCanvasPt: { x: number; y: number } | null;
    swipeBatchIds: number[];
  } | null>(null);

  const isDevHost = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  }, []);

  const showToast = useCallback((msg: string, ms = 1800) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const artUrl = page.artImageUrl || page.referenceColorUrl || page.stockImageUrl || '';
  const idMapUrl = page.idMapUrl || `/assets/cbn/${page.id}/idmap.png`;
  const metaUrl = page.metaUrl || `/assets/cbn/${page.id}/meta.json`;

  // Full render helper for Layer 1 (Mask) & Layer 2 (Frontier Outlines + Active Hatch)
  const redrawFullMaskAndOverlay = useCallback(
    (targetPuzzle: BakedCbnPuzzle, targetFilled: ReadonlySet<number>, activeNum: number | null) => {
      const maskCtx = maskCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const ovCtx = overlayCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (!maskCtx || !ovCtx) return;
      renderMaskAndOverlayRect(targetPuzzle, maskCtx, ovCtx, targetFilled, activeNum);
    },
    []
  );

  // Load pre-baked puzzle assets + honor ?cbnTest= URL params on dev host
  useEffect(() => {
    let cancelled = false;
    const ac = new AbortController();
    setLoading(true);
    setLoadError(null);
    setPuzzle(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setUndoHistory([]);

    const saved = loadCbnProgress(page.id);
    setFilledIds(saved);

    loadBakedCbnPuzzle(artUrl, idMapUrl, metaUrl, ac.signal)
      .then((loaded) => {
        if (ac.signal.aborted) return;

        let initialFilled = new Set<number>();
        for (const id of saved) {
          if (loaded.regionById.has(id)) initialFilled.add(id);
        }

        let initialColor =
          loaded.palette.find((sw) =>
            (loaded.regionsByColor.get(sw.num) || []).some((r) => !initialFilled.has(r.id))
          )?.num ?? loaded.palette[0]?.num ?? 1;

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
            const sorted = [...loaded.regions].sort(
              (a, b) => a.colorNum - b.colorNum || a.labelX - b.labelX
            );
            const count = Math.round(sorted.length * ratio);
            initialFilled = new Set(sorted.slice(0, count).map((r) => r.id));
            const nextOpen = loaded.palette.find((sw) =>
              (loaded.regionsByColor.get(sw.num) || []).some((r) => !initialFilled.has(r.id))
            );
            if (nextOpen) initialColor = nextOpen.num;
          }

          const colorParam = params.get('color');
          if (colorParam !== null) {
            const parsed = parseInt(colorParam, 10);
            if (loaded.palette.some((p) => p.num === parsed)) initialColor = parsed;
          }

          const zoomParam = params.get('zoom');
          if (zoomParam !== null) {
            initialZoom = clamp(parseFloat(zoomParam) || 1, 1, MAX_ZOOM);
            focusRegion =
              (loaded.regionsByColor.get(initialColor) || []).find((r) => !initialFilled.has(r.id)) ||
              loaded.regions.find((r) => !initialFilled.has(r.id)) ||
              loaded.regions[0] ||
              null;
          }
        }

        filledIdsRef.current = initialFilled;
        selectedColorRef.current = initialColor;
        setFilledIds(initialFilled);
        setSelectedColorNum(initialColor);
        setPuzzle(loaded);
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
      cancelled = true;
      ac.abort();
    };
  }, [artUrl, idMapUrl, metaUrl, page.id, isDevHost, controlledDarkMode]);

  useEffect(() => {
    if (!puzzle || !pendingTestZoomRef.current || !paperRef.current) return;
    const { z, reg } = pendingTestZoomRef.current;
    pendingTestZoomRef.current = null;
    const pw = paperRef.current.offsetWidth;
    const ph = paperRef.current.offsetHeight;
    const normX = reg.labelX / puzzle.width - 0.5;
    const normY = reg.labelY / puzzle.height - 0.5;
    const maxPanX = Math.max(0, (pw * (z - 1)) / 2);
    const maxPanY = Math.max(0, (ph * (z - 1)) / 2);
    setZoom(z);
    setPan({
      x: clamp(-normX * pw * z, -maxPanX, maxPanX),
      y: clamp(-normY * ph * z, -maxPanY, maxPanY),
    });
  }, [puzzle]);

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
    const isComplete = puzzle.regions.length > 0 && filledIdsRef.current.size >= puzzle.regions.length;
    redrawFullMaskAndOverlay(puzzle, filledIdsRef.current, isComplete ? null : selectedColorNum);
  }, [puzzle, selectedColorNum, redrawFullMaskAndOverlay]);

  // Render Layer 3: Progressive Number Discovery + Reveal Blooms + Swatch Sparkle Bursts
  const drawLabelsAndFx = useCallback(() => {
    if (!puzzle) return;
    const canvas = labelsCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, puzzle.width, puzzle.height);

    const currentFilled = filledIdsRef.current;
    const activeNum = selectedColorRef.current;
    const curZoom = zoomRef.current;
    const isComplete = puzzle.regions.length > 0 && currentFilled.size >= puzzle.regions.length;

    // Scale font cleanly for high-res 1792x2400 baked canvases
    const resScale = Math.max(1, puzzle.width / 900);

    if (!isComplete) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const reg of puzzle.regions) {
        if (currentFilled.has(reg.id)) continue;

        const isActive = reg.colorNum === activeNum;
        // Progressive Number Discovery:
        // Always show all active-color shapes + plump shapes (inscribedRadius >= 11);
        // reveal smaller intricate details cleanly when zoomed >= 1.35x
        const isVisible = isActive || reg.inscribedRadius >= 11 || curZoom >= 1.35;
        if (!isVisible) continue;

        const fontSize = clamp(reg.inscribedRadius * 0.72, 10 * resScale, 26 * resScale);
        ctx.font = `700 ${fontSize.toFixed(1)}px ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif`;
        const text = String(reg.colorNum);

        if (isActive) {
          const badgeR = Math.max(fontSize * 0.68, 9 * resScale);
          ctx.fillStyle = 'rgba(30, 77, 59, 0.94)';
          ctx.beginPath();
          ctx.arc(reg.labelX, reg.labelY, badgeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(text, reg.labelX, reg.labelY + 0.5 * resScale);
        } else {
          ctx.lineWidth = 2.8 * resScale;
          ctx.strokeStyle = 'rgba(250, 249, 247, 0.94)';
          ctx.strokeText(text, reg.labelX, reg.labelY + 0.5 * resScale);
          ctx.fillStyle = '#3B342E';
          ctx.fillText(text, reg.labelX, reg.labelY + 0.5 * resScale);
        }
      }
    }

    // Active pulses & celebratory sparkle particles
    const now = performance.now();
    const alivePulses: PulseAnimation[] = [];
    for (const p of pulsesRef.current) {
      const t = (now - p.startMs) / p.durationMs;
      if (t >= 1) continue;
      alivePulses.push(p);
      const ease = 1 - Math.pow(1 - t, 3);
      ctx.save();
      if (p.kind === 'reveal') {
        const curR = Math.max(6 * resScale, p.maxRadius * ease);
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = (1 - t) * 0.75;
        ctx.lineWidth = Math.max(2 * resScale, 6 * resScale * (1 - t));
        ctx.beginPath();
        ctx.arc(p.x, p.y, curR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'wrong') {
        // Subtle horizontal shake ring for wrong color
        const shakeX = Math.sin(t * Math.PI * 5) * 8 * resScale * (1 - t);
        ctx.strokeStyle = '#DC2626';
        ctx.globalAlpha = (1 - t) * 0.85;
        ctx.lineWidth = 3.5 * resScale;
        ctx.beginPath();
        ctx.arc(p.x + shakeX, p.y, 18 * resScale, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Golden Hint ring
        ctx.strokeStyle = '#EAB308';
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.95;
        ctx.lineWidth = 5 * resScale;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (22 + Math.sin(t * Math.PI * 3) * 10) * resScale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    pulsesRef.current = alivePulses;

    const aliveSparkles: SparkleParticle[] = [];
    if (!a11yPrefs.calmMotion) {
      for (const sp of sparklesRef.current) {
        const t = (now - sp.startMs) / sp.durationMs;
        if (t >= 1) continue;
        aliveSparkles.push(sp);
        const px = sp.x + sp.vx * t;
        const py = sp.y + sp.vy * t + 36 * resScale * t * t;
        const sz = sp.size * (1 - t * 0.65);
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

    const activeHex =
      puzzle.palette.find((sw) => sw.num === selectedColorRef.current)?.hex || '#1E4D3B';
    const trailActive = swipeTrailRef.current.render(ctx, activeHex, {
      calmMotion: a11yPrefs.calmMotion,
      lineWidth: 10 * resScale,
    });

    if (alivePulses.length > 0 || aliveSparkles.length > 0 || trailActive) {
      fxRafRef.current = requestAnimationFrame(drawLabelsAndFx);
    } else {
      fxRafRef.current = null;
    }
  }, [puzzle]);

  useEffect(() => {
    drawLabelsAndFx();
    return () => {
      if (fxRafRef.current !== null) {
        cancelAnimationFrame(fxRafRef.current);
        fxRafRef.current = null;
      }
    };
  }, [drawLabelsAndFx, filledIds, selectedColorNum, zoom]);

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
  const progressPct = totalRegions > 0 ? Math.min(100, Math.round((filledCount / totalRegions) * 100)) : 0;
  const isComplete = totalRegions > 0 && filledCount >= totalRegions;

  /**
   * Reveals a single region immediately (used by both tap and Hold-and-Drag swipe-to-fill).
   * When `deferCommit` is true (active swipe), skips localStorage write & Undo push until pointerup.
   */
  const revealRegionLive = useCallback(
    (reg: BakedCbnRegion, tapX: number, tapY: number, deferCommit = false): boolean => {
      if (!puzzle || filledIdsRef.current.has(reg.id)) return false;

      const nextFilled = new Set(filledIdsRef.current);
      nextFilled.add(reg.id);
      filledIdsRef.current = nextFilled;
      setFilledIds(nextFilled);

      if (!deferCommit) {
        setUndoHistory((prev) => [...prev.slice(-49), [reg.id]]);
        saveCbnProgress(page.id, nextFilled, puzzle.regions.length);
      }

      // Bounded O(bbox) Layer 1 & Layer 2 update (<1ms on iPad!)
      const maskCtx = maskCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const ovCtx = overlayCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      const nextComplete = nextFilled.size >= puzzle.regions.length;
      if (maskCtx && ovCtx) {
        if (nextComplete) {
          renderMaskAndOverlayRect(puzzle, maskCtx, ovCtx, nextFilled, null);
        } else {
          const [bx, by, bw, bh] = reg.bbox;
          renderMaskAndOverlayRect(puzzle, maskCtx, ovCtx, nextFilled, selectedColorRef.current, [
            bx - 2,
            by - 2,
            bw + 4,
            bh + 4,
          ]);
        }
      }

      // Escalating marimba chime on consecutive fills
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
      const maxR = Math.min(220, Math.max(32, Math.hypot(reg.bbox[2], reg.bbox[3]) * 0.6));
      pulsesRef.current.push({
        x: tapX,
        y: tapY,
        maxRadius: maxR,
        startMs: now,
        durationMs: 220,
        color: swatchHex,
        kind: 'reveal',
      });
      ensureFxLoop();

      const resScale = Math.max(1, puzzle.width / 900);
      if (nextComplete) {
        if (soundEnabledRef.current) playSwatchCompleteChord();
        spawnSwatchCelebration(puzzle.width * 0.5, puzzle.height * 0.45, swatchHex, resScale * 1.6);
        showToast('Masterpiece complete!', 2800);
        setTimeout(() => setShowCompletionModal(true), 420);
        return true;
      }

      // Check if swatch just hit 100% -> sparkle burst + chord + optional auto-advance
      const sameColorRegs = puzzle.regionsByColor.get(reg.colorNum) || [];
      if (sameColorRegs.every((r) => nextFilled.has(r.id))) {
        if (soundEnabledRef.current) playSwatchCompleteChord();
        spawnSwatchCelebration(reg.labelX, reg.labelY, swatchHex, resScale);
        if (autoAdvanceRef.current) {
          const nextSw = puzzle.palette.find((sw) =>
            (puzzle.regionsByColor.get(sw.num) || []).some((r) => !nextFilled.has(r.id))
          );
          if (nextSw) {
            setTimeout(() => {
              selectedColorRef.current = nextSw.num;
              setSelectedColorNum(nextSw.num);
              showToast(`Color #${reg.colorNum} complete · Next #${nextSw.num}`, 1600);
            }, 350);
          }
        } else {
          showToast(`Color #${reg.colorNum} complete!`, 1500);
        }
      }
      return true;
    },
    [puzzle, page.id, ensureFxLoop, spawnSwatchCelebration, showToast]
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

  // Sample along swipe segment so fast drags never skip narrow matching shapes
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

  // Pointer handlers: Hold-and-Drag Swipe-to-Fill + 1-finger Pan + 2-finger Pinch Zoom
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      // 2-finger pinch always takes priority
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureRef.current = {
        mode: 'pinch',
        startX: (pts[0].x + pts[1].x) * 0.5,
        startY: (pts[0].y + pts[1].y) * 0.5,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        moved: true,
        pinchStartDist: Math.max(10, dist),
        pinchStartZoom: zoomRef.current,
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
      setZoom(nextZoom);
      setPan({
        x: g.startPanX + (midX - g.startX),
        y: g.startPanY + (midY - g.startY),
      });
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
      if (Math.hypot(dx, dy) > 8) {
        g.moved = true;
        if (zoomRef.current > 1.02) {
          setPan({ x: g.startPanX + dx, y: g.startPanY + dy });
        }
      }
    }
  };

  const onPointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    const isLastPointer = activePointersRef.current.size <= 1;
    activePointersRef.current.delete(e.pointerId);

    if (g && g.mode === 'swipeFill' && g.swipeBatchIds.length > 0 && puzzle) {
      // Commit entire swipe as one atomic Undo entry + single localStorage write
      const batch = [...g.swipeBatchIds];
      g.swipeBatchIds = [];
      setUndoHistory((prev) => [...prev.slice(-49), batch]);
      saveCbnProgress(page.id, filledIdsRef.current, puzzle.regions.length);
    } else if (
      e.type === 'pointerup' &&
      isLastPointer &&
      g &&
      g.mode === 'panOrTap' &&
      !g.moved &&
      puzzle &&
      !isComplete
    ) {
      // Single tap on a non-matching unfilled region -> subtle wrong-color shake + toast
      const pt = clientToPuzzlePoint(e.clientX, e.clientY);
      if (pt) {
        const id = puzzle.regionIdMap[pt.y * puzzle.width + pt.x];
        if (id > 0 && !filledIdsRef.current.has(id)) {
          const reg = puzzle.regionById.get(id);
          if (reg && reg.colorNum !== selectedColorRef.current) {
            if (soundEnabledRef.current) playSoftThud();
            pulsesRef.current.push({
              x: pt.x,
              y: pt.y,
              maxRadius: 30,
              startMs: performance.now(),
              durationMs: 280,
              color: '#DC2626',
              kind: 'wrong',
            });
            ensureFxLoop();
            showToast(`Tap color #${reg.colorNum} first`, 1200);
          }
        }
      }
    }

    if (activePointersRef.current.size === 0) {
      gestureRef.current = null;
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((z) => {
      const next = clamp(z * factor, 1, MAX_ZOOM);
      if (next <= 1.02) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  // Actions: Undo, Hint, Reset, DEV Color All, Save PNG
  const handleUndo = useCallback(() => {
    if (!puzzle || undoHistory.length === 0) return;
    const lastBatch = undoHistory[undoHistory.length - 1];
    const nextFilled = new Set(filledIdsRef.current);
    for (const id of lastBatch) nextFilled.delete(id);
    filledIdsRef.current = nextFilled;
    setFilledIds(nextFilled);
    setUndoHistory((prev) => prev.slice(0, -1));
    saveCbnProgress(page.id, nextFilled, puzzle.regions.length);
    redrawFullMaskAndOverlay(puzzle, nextFilled, selectedColorRef.current);
    showToast(lastBatch.length > 1 ? `Undid ${lastBatch.length} fills` : 'Undid', 1100);
  }, [puzzle, undoHistory, page.id, redrawFullMaskAndOverlay, showToast]);

  const handleHint = useCallback(() => {
    if (!puzzle || isComplete) return;
    const activeRegs = puzzle.regionsByColor.get(selectedColorRef.current) || [];
    let target = activeRegs.find((r) => !filledIdsRef.current.has(r.id));
    if (!target) {
      target = puzzle.regions.find((r) => !filledIdsRef.current.has(r.id));
      if (target) {
        selectedColorRef.current = target.colorNum;
        setSelectedColorNum(target.colorNum);
      }
    }
    if (!target) return;

    const targetZoom = clamp(Math.max(zoomRef.current, target.inscribedRadius < 14 ? 3.0 : 2.1), 1.6, MAX_ZOOM);
    const paperEl = paperRef.current;
    if (paperEl) {
      const normX = target.labelX / puzzle.width - 0.5;
      const normY = target.labelY / puzzle.height - 0.5;
      setZoom(targetZoom);
      setPan({
        x: -normX * paperEl.offsetWidth * targetZoom,
        y: -normY * paperEl.offsetHeight * targetZoom,
      });
    }

    pulsesRef.current.push({
      x: target.labelX,
      y: target.labelY,
      maxRadius: 56,
      startMs: performance.now(),
      durationMs: 1400,
      color: '#EAB308',
      kind: 'hint',
    });
    ensureFxLoop();
    showToast(`Hint: Look for #${target.colorNum}`, 1600);
  }, [puzzle, isComplete, ensureFxLoop, showToast]);

  const handleReset = useCallback(() => {
    if (!puzzle) return;
    const empty = new Set<number>();
    filledIdsRef.current = empty;
    setFilledIds(empty);
    setUndoHistory([]);
    clearCbnProgress(page.id);
    setConfirmReset(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    const firstNum = puzzle.palette[0]?.num ?? 1;
    selectedColorRef.current = firstNum;
    setSelectedColorNum(firstNum);
    redrawFullMaskAndOverlay(puzzle, empty, firstNum);
    showToast('Page reset', 1400);
  }, [puzzle, page.id, redrawFullMaskAndOverlay, showToast]);

  const handleDevColorAll = useCallback(() => {
    if (!puzzle) return;
    const allIds = new Set(puzzle.regions.map((r) => r.id));
    filledIdsRef.current = allIds;
    setFilledIds(allIds);
    saveCbnProgress(page.id, allIds, puzzle.regions.length);
    redrawFullMaskAndOverlay(puzzle, allIds, null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    showToast('DEV: Revealed 100% pristine artwork', 2000);
    setTimeout(() => setShowCompletionModal(true), 350);
  }, [puzzle, page.id, redrawFullMaskAndOverlay, showToast]);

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
      if (labelsCanvasRef.current) ctx.drawImage(labelsCanvasRef.current, 0, 0);
    }

    const link = document.createElement('a');
    link.download = `${page.id}-color-by-number.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    showToast('Saved PNG!', 1600);
  }, [puzzle, isComplete, page.id, showToast]);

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
        redrawFullMaskAndOverlay(puzzle, nextFilled, nextFilled.size >= puzzle.regions.length ? null : nextColor);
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
          saveCbnProgress(page.id, filledIdsRef.current, puzzle.regions.length);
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
          nextPan = {
            x: -normX * paperRef.current.offsetWidth * nextZ,
            y: -normY * paperRef.current.offsetHeight * nextZ,
          };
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
          progressPct: total > 0 ? Math.round((count / total) * 100) : 0,
          activeColor: selectedColorRef.current,
          zoom: zoomRef.current,
          maskAlphaFilled,
          maskAlphaUnfilled,
        };
      },
    };

    return () => {
      delete window.__CBN_TEST__;
    };
  }, [isDevHost, puzzle, page.id, redrawFullMaskAndOverlay, revealRegionLive]);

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
    {
      id: 'chimes',
      label: soundEnabled ? 'Mute Chimes' : 'Enable Chimes',
      keepOpen: true,
      icon: soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />,
      onClick: () => setSoundEnabled((s) => !s),
    },
    {
      id: 'soundscape',
      label: `Sound: ${AMBIENT_SOUNDSCAPES.find((s) => s.id === ambientAudioMode)?.shortLabel || 'Off'}`,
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

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] flex flex-col bg-[#F3EFE8] dark:bg-[#141312] text-[#1F1D1B] dark:text-[#F3F0EA] select-none overflow-hidden transition-colors">
      {/* Top Studio Header (Safe-Area Aware) */}
      <header className="pt-[env(safe-area-inset-top)] bg-[#FAF9F7]/95 dark:bg-[#181715]/95 border-b border-[#DFDBD2] dark:border-[#2C2926] shrink-0 z-20">
        <div className="h-14 sm:h-16 px-2.5 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Back + Title + Progress */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleExit}
              aria-label="Back to Color by Number gallery"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] flex items-center justify-center cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-display text-sm sm:text-base font-semibold truncate">{page.title}</h1>
                {scratchBadge.visible && (
                  <span
                    title={scratchBadge.title}
                    className="px-1.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 shrink-0"
                  >
                    {scratchBadge.label}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#6B655D] dark:text-[#A39C92] tabular-nums">
                <span>{progressPct}% complete</span>
                {totalRegions > 0 && (
                  <span className="hidden sm:inline">
                    · {filledCount}/{totalRegions} regions
                  </span>
                )}
                {a11yPrefs.cvdAids && puzzle && (() => {
                  const sw = puzzle.palette.find((p) => p.num === selectedColorNum);
                  return sw ? (
                    <span className="hidden md:inline font-semibold text-[#1E4D3B] dark:text-[#74C6A3]">
                      · #{sw.num} {sw.name || describeHexColor(sw.hex)}
                    </span>
                  ) : null;
                })()}
              </div>
            </div>
          </div>

          {/* Right: Controls (All >= 44px touch targets) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {isDevHost && puzzle && (
              <button
                type="button"
                onClick={handleDevColorAll}
                className="hidden lg:inline-flex min-h-[44px] px-3 rounded-xl bg-amber-600/90 hover:bg-amber-600 text-white text-xs font-semibold items-center gap-1.5 cursor-pointer"
                title="DEV: Instantly fill all regions to verify 100% pristine artwork reveal"
              >
                <Sparkles className="w-4 h-4" />
                <span>Color All</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleUndo}
              disabled={undoHistory.length === 0}
              aria-label="Undo last fill"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleHint}
              disabled={!puzzle || isComplete}
              aria-label="Find next region"
              className="min-w-[44px] min-h-[44px] px-2.5 sm:px-3 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] disabled:opacity-40 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <span className="hidden md:inline">Hint</span>
            </button>

            {puzzle && !isComplete && (
              <button
                type="button"
                onPointerDown={() => setPeekingArt(true)}
                onPointerUp={() => setPeekingArt(false)}
                onPointerLeave={() => setPeekingArt(false)}
                onPointerCancel={() => setPeekingArt(false)}
                aria-label="Hold to peek at finished artwork"
                title="Hold to peek at finished artwork"
                className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                  peekingArt
                    ? 'border-[#1E4D3B] bg-[#1E4D3B] text-white'
                    : 'border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] hover:bg-[#EFECE6] dark:hover:bg-[#2C2926]'
                }`}
              >
                <Eye className="w-4 h-4" />
              </button>
            )}

            <div className="hidden lg:flex items-center rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] overflow-hidden">
              <button
                type="button"
                onClick={() => setZoom((z) => clamp(z * 0.8, 1, MAX_ZOOM))}
                aria-label="Zoom out"
                className="min-w-[40px] min-h-[44px] flex items-center justify-center hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                aria-label="Reset zoom"
                className="min-h-[44px] px-2 text-xs font-medium tabular-nums hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => clamp(z * 1.25, 1, MAX_ZOOM))}
                aria-label="Zoom in"
                className="min-w-[40px] min-h-[44px] flex items-center justify-center hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
              title={soundEnabled ? 'Sound chimes on' : 'Sound chimes muted'}
              className="hidden lg:flex min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] items-center justify-center cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 opacity-50" />}
            </button>

            <button
              type="button"
              onClick={cycleAmbientAudio}
              aria-label={`Cozy ambient soundscape: ${AMBIENT_SOUNDSCAPES.find((s) => s.id === ambientAudioMode)?.label || 'Off'}`}
              title={`Ambient Soundscape: ${AMBIENT_SOUNDSCAPES.find((s) => s.id === ambientAudioMode)?.label || 'Off'} (tap to cycle)`}
              className={`hidden lg:inline-flex min-h-[44px] px-2.5 rounded-xl border text-xs font-medium items-center gap-1.5 cursor-pointer transition-colors ${
                ambientAudioMode !== 'off'
                  ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3]'
                  : 'border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] hover:bg-[#EFECE6] dark:hover:bg-[#2C2926]'
              }`}
            >
              {ambientAudioMode === 'fireplace' ? (
                <Flame className="w-4 h-4 text-amber-500" />
              ) : ambientAudioMode === 'rain' ? (
                <CloudRain className="w-4 h-4 text-sky-500" />
              ) : ambientAudioMode === 'wind' ? (
                <Wind className="w-4 h-4 text-teal-500" />
              ) : (
                <VolumeX className="w-4 h-4 opacity-55" />
              )}
              <span className="hidden xl:inline">
                {AMBIENT_SOUNDSCAPES.find((s) => s.id === ambientAudioMode)?.shortLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              title="Keyboard Shortcuts & Accessibility (?)"
              aria-label="Keyboard shortcuts and accessibility preferences"
              className="hidden lg:flex min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] items-center justify-center cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="hidden lg:flex min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] items-center justify-center cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              disabled={filledCount === 0}
              aria-label="Reset page"
              className="hidden lg:flex min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] hover:bg-[#EFECE6] dark:hover:bg-[#2C2926] disabled:opacity-40 items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <StudioOverflowMenu
              items={cbnOverflowItems}
              isDarkMode={isDark}
              align="right"
              className="lg:hidden"
            />

            <button
              type="button"
              onClick={handleSavePng}
              disabled={!puzzle}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#1E4D3B] hover:bg-[#173D2E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Save PNG</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Interactive Canvas Viewport */}
      <main
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUpOrCancel}
        onPointerCancel={onPointerUpOrCancel}
        onWheel={onWheel}
        className="relative flex-1 flex items-center justify-center overflow-hidden touch-none p-3 sm:p-5"
      >
        {loading && (
          <div className="flex flex-col items-center gap-3 text-sm text-[#6B655D] dark:text-[#A39C92]">
            <div className="w-8 h-8 rounded-full border-2 border-[#1E4D3B] border-t-transparent animate-spin" />
            <span>Preparing studio regions…</span>
          </div>
        )}

        {loadError && (
          <div className="max-w-md rounded-2xl border border-red-300/60 dark:border-red-500/40 bg-white dark:bg-[#1E1C1A] p-5 text-center space-y-2 shadow-lg">
            <p className="font-semibold text-sm">Could not open baked puzzle</p>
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
            className="relative w-[min(calc(100%-16px),calc((100dvh-210px)*0.75),680px)] max-h-[calc(100%-16px)] h-auto shrink-0 rounded-xl overflow-hidden border border-[#DCD6CB] dark:border-white/60 bg-[#FAF9F7] shadow-[0_14px_40px_rgba(31,29,27,0.14)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.68),0_0_24px_rgba(255,255,255,0.32),0_0_64px_rgba(255,253,248,0.18),0_28px_64px_rgba(0,0,0,0.82)] transition-[box-shadow,border-color] duration-300"
          >
            {/* Layer 0: Pristine full-resolution artwork (fit:'contain', high quality) */}
            <canvas
              ref={artCanvasRef}
              width={puzzle.width}
              height={puzzle.height}
              className="relative w-full h-full block pointer-events-none"
            />
            {/* Layer 1: Opaque warm-paper reveal mask */}
            <canvas
              ref={maskCanvasRef}
              width={puzzle.width}
              height={puzzle.height}
              className={`absolute inset-0 w-full h-full block pointer-events-none transition-opacity duration-150 ${
                peekingArt ? 'opacity-0' : 'opacity-100'
              }`}
            />
            {/* Layer 2: Dynamic frontier outlines + active-swatch hatch */}
            <canvas
              ref={overlayCanvasRef}
              width={puzzle.width}
              height={puzzle.height}
              className={`absolute inset-0 w-full h-full block pointer-events-none transition-opacity duration-150 ${
                peekingArt ? 'opacity-0' : 'opacity-100'
              }`}
            />
            {/* Layer 3: Progressive numbers, reveal blooms & celebratory sparkles */}
            <canvas
              ref={labelsCanvasRef}
              width={puzzle.width}
              height={puzzle.height}
              className={`absolute inset-0 w-full h-full block pointer-events-none transition-opacity duration-150 ${
                peekingArt ? 'opacity-0' : 'opacity-100'
              }`}
            />
          </div>
        )}

        {/* Quick Fit Button when Zoomed */}
        {zoom > 1.08 && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="absolute top-3 right-3 z-20 min-h-[44px] px-3.5 rounded-full bg-[#FAF9F7]/95 dark:bg-[#22201E]/95 border border-[#DFDBD2] dark:border-[#34302C] shadow-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fit
          </button>
        )}

        {/* Floating Toast Feedback */}
        {toast && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-[#1F1D1B]/92 dark:bg-[#F3F0EA]/95 text-white dark:text-[#181715] text-xs font-semibold shadow-lg pointer-events-none">
            {toast}
          </div>
        )}
      </main>

      {/* Bottom Curated Palette Swatch Bar (Safe-Area Aware) */}
      {puzzle && (
        <footer className="pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2.5 px-3 bg-[#FAF9F7]/96 dark:bg-[#181715]/96 border-t border-[#DFDBD2] dark:border-[#2C2926] shrink-0 z-20">
          <div className="flex items-center gap-2.5 overflow-x-auto studio-scroll py-1 px-1">
            <button
              type="button"
              onClick={() => setAutoAdvance((v) => !v)}
              aria-label="Auto-advance to next incomplete color"
              aria-pressed={autoAdvance}
              title="Auto-Advance to next color when a swatch finishes"
              className={`shrink-0 min-h-[44px] px-2.5 rounded-2xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                autoAdvance
                  ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/12 dark:bg-[#74C6A3]/18 text-[#1E4D3B] dark:text-[#74C6A3]'
                  : 'border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#6B655D] dark:text-[#A39C92]'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Auto</span>
            </button>
            {puzzle.palette.map((sw) => {
              const stat = paletteStats.get(sw.num) || { filled: 0, total: 0, done: false };
              const isSelected = selectedColorNum === sw.num && !isComplete;
              const lightBg = isColorLight(sw.hex);
              const pct = stat.total > 0 ? Math.round((stat.filled / stat.total) * 100) : 0;

              return (
                <button
                  key={sw.num}
                  type="button"
                  onClick={() => setSelectedColorNum(sw.num)}
                  title={`${sw.name} (${stat.filled}/${stat.total})`}
                  className={`relative shrink-0 min-w-[48px] min-h-[48px] rounded-2xl flex flex-col items-center justify-center transition-transform cursor-pointer ${
                    isSelected
                      ? 'scale-105 ring-2 ring-[#1E4D3B] dark:ring-[#74C6A3] ring-offset-2 ring-offset-[#FAF9F7] dark:ring-offset-[#181715]'
                      : 'opacity-90 hover:opacity-100'
                  } ${stat.done ? 'opacity-55' : ''}`}
                  style={{ backgroundColor: sw.hex }}
                >
                  <span
                    className="text-sm font-bold leading-none inline-flex items-center gap-0.5"
                    style={{ color: getAccessibleTextColor(sw.hex) }}
                  >
                    {stat.done ? (
                      <Check className="w-4 h-4 stroke-[2.75]" />
                    ) : (
                      <>
                        {a11yPrefs.cvdAids && (
                          <span className="text-[10px] opacity-90">{getCvdSymbol(sw.num)}</span>
                        )}
                        {sw.num}
                      </>
                    )}
                  </span>
                  {!stat.done && stat.total > 0 && (
                    <span
                      className={`mt-0.5 text-[9px] font-semibold tabular-nums ${
                        lightBg ? 'text-[#1F1D1B]/75' : 'text-white/85'
                      }`}
                    >
                      {pct}%
                    </span>
                  )}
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
            className="w-full max-w-sm rounded-3xl bg-[#FAF9F7] dark:bg-[#1E1C1A] border border-[#DFDBD2] dark:border-[#322F2B] p-5 shadow-2xl space-y-4"
          >
            <h2 className="font-display text-lg font-semibold">Reset this page?</h2>
            <p className="text-sm text-[#6B655D] dark:text-[#A39C92]">
              This clears your filled regions on <strong>{page.title}</strong> so you can color it fresh.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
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

      {/* 100% Completion Keepsake Modal */}
      {showCompletionModal && puzzle && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            if (replayRafRef.current !== null) cancelAnimationFrame(replayRafRef.current);
            setReplayingReveal(false);
            setShowCompletionModal(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#FAF9F7] dark:bg-[#1E1C1A] border border-[#DFDBD2] dark:border-[#322F2B] p-5 shadow-2xl space-y-4 text-center"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1E4D3B]/12 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Masterpiece Complete
            </div>
            <h2 className="font-display text-xl font-semibold">{page.title}</h2>
            <div className="mx-auto w-56 aspect-[3/4] rounded-2xl overflow-hidden border border-[#DFDBD2] dark:border-[#322F2B] shadow-md bg-white">
              {replayingReveal ? (
                <canvas
                  ref={replayCanvasRef}
                  width={360}
                  height={480}
                  className="w-full h-full block"
                />
              ) : (
                <img
                  src={page.artImageUrl}
                  alt={page.title}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleSavePng}
                className="min-h-[44px] px-4 rounded-xl bg-[#1E4D3B] hover:bg-[#173D2E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Save PNG
              </button>
              {!a11yPrefs.calmMotion && (
                <button
                  type="button"
                  onClick={() => {
                    if (replayRafRef.current !== null) cancelAnimationFrame(replayRafRef.current);
                    setReplayingReveal(true);
                    requestAnimationFrame(() => {
                      const rc = replayCanvasRef.current;
                      const srcArt = artCanvasRef.current;
                      if (!rc || !srcArt) return;
                      const rCtx = rc.getContext('2d');
                      if (!rCtx) return;
                      const start = performance.now();
                      const dur = 2400;
                      const step = (now: number) => {
                        const t = Math.min(1, (now - start) / dur);
                        rCtx.clearRect(0, 0, rc.width, rc.height);
                        rCtx.fillStyle = '#FAF9F7';
                        rCtx.fillRect(0, 0, rc.width, rc.height);
                        const hSlice = Math.round(rc.height * t);
                        if (hSlice > 0) {
                          rCtx.drawImage(
                            srcArt,
                            0,
                            0,
                            srcArt.width,
                            Math.round(srcArt.height * t),
                            0,
                            0,
                            rc.width,
                            hSlice
                          );
                        }
                        if (t < 1) {
                          replayRafRef.current = requestAnimationFrame(step);
                        } else {
                          setReplayingReveal(false);
                        }
                      };
                      replayRafRef.current = requestAnimationFrame(step);
                    });
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#252320] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  Replay Reveal
                </button>
              )}
              <button
                type="button"
                onClick={handleExit}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] text-xs font-semibold cursor-pointer"
              >
                Back to Gallery
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
