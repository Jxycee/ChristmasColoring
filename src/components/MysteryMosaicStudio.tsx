import { FocusSwitch, FinishRibbon } from './ReadingTools';
import { puzzlePercent } from '../lib/puzzlePercent';
import { ComfortButton } from './ComfortButton';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Circle,
  Crosshair,
  Diamond,
  Download,
  Droplets,
  EyeOff,
  FastForward,
  Film,
  Grid3x3,
  Lightbulb,
  Maximize2,
  Moon,
  Paintbrush,
  RotateCcw,
  Sparkles,
  Square,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  buildMosaicColorLookup,
  buildMysteryMosaicGrid,
  clearMosaicProgress,
  saveMosaicPreview,
  drawConnectedDotCell,
  drawConnectedDotSpandrels,
  drawSoftColorMergeFade,
  formatMosaicCode,
  loadMosaicProgress,
  restoreMosaic,
  mosaicRevision,
  readMosaicSavedMeta,
  renderMosaicProgressThumb,
  saveMosaicProgress,
  type MosaicBackdrop,
  type MosaicCodeStyle,
  type MosaicGridStyle,
  type MysteryMosaicGrid,
  type MysteryMosaicItem,
} from '../lib/mysteryMosaic';
import { getAccessibleTextColor, useAccessibilityPrefs, getCvdSymbol } from '../lib/accessibility';
import { CbnTimelapseModal, type TimelapseSource } from './CbnTimelapseModal';
import { StudioOverflowMenu, type StudioOverflowItem } from './StudioOverflowMenu';

interface MysteryMosaicStudioProps {
  item: MysteryMosaicItem;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onExit: () => void;
}

interface PopAnim {
  cellIndex: number;
  startMs: number;
  durationMs: number;
}

interface SeamWeldAnim {
  // Normalized board coordinates (0..1 across drawW / drawH) so both square and diagonal diamond seams track zoom identically
  nx1: number;
  ny1: number;
  nx2: number;
  ny2: number;
  sameColor: boolean;
  startMs: number;
  durationMs: number;
}

interface PatchSheenAnim {
  col: number;
  row: number;
  size: number;
  startMs: number;
  durationMs: number;
}

interface KeystoneBurstAnim {
  col: number;
  row: number;
  color: string;
  kind: 'keystone' | 'swatch';
  startMs: number;
  durationMs: number;
}

interface ConnectSpark {
  col: number;
  row: number;
  vx: number; // grid cells per second
  vy: number;
  color: string;
  size: number;
  startMs: number;
  durationMs: number;
}

interface HintBeacon {
  col: number;
  row: number;
  startMs: number;
  durationMs: number;
}

const MAX_ZOOM = 10.0;
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

let mosaicAudioCtx: AudioContext | null = null;
function getMosaicAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!mosaicAudioCtx) mosaicAudioCtx = new Ctor();
  if (mosaicAudioCtx.state === 'suspended') {
    void mosaicAudioCtx.resume().catch(() => {});
  }
  return mosaicAudioCtx;
}

function playTilePop(streak: number): void {
  const ctx = getMosaicAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freq = PENTATONIC_HZ[streak % PENTATONIC_HZ.length];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.075, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.11);
}

function playKeystoneLock(): void {
  const ctx = getMosaicAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  [1046.5, 1567.98].forEach((freq, idx) => {
    const start = now + idx * 0.032;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.065, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}

function playRevealChord(): void {
  const ctx = getMosaicAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
    const start = now + idx * 0.06;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.44);
  });
}

export const MysteryMosaicStudio: React.FC<MysteryMosaicStudioProps> = ({
  item,
  isDarkMode,
  onToggleDarkMode,
  onExit,
}) => {
  const savedMeta = useMemo(() => readMosaicSavedMeta(item.id), [item.id]);

  const [grid, setGrid] = useState<MysteryMosaicGrid | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [gridStyle, setGridStyle] = useState<MosaicGridStyle>(
    savedMeta?.gridStyle ?? item.defaultGridStyle
  );
  const [backdrop, setBackdrop] = useState<MosaicBackdrop>(savedMeta?.backdrop ?? 'black');
  const { prefs } = useAccessibilityPrefs();
  const [codeStyle, setCodeStyle] = useState<MosaicCodeStyle>('numbers');
  const [fillTool, setFillTool] = useState<'brush' | 'cluster'>('brush');

  const [filledSet, setFilledSet] = useState<Set<number>>(() => loadMosaicProgress(item.id).filled);
  const filledSetRef = useRef<Set<number>>(filledSet);
  const fillOrderRef = useRef<number[]>(loadMosaicProgress(item.id).order);
  useEffect(() => {
    filledSetRef.current = filledSet;
  }, [filledSet]);

  const [undoHistory, setUndoHistory] = useState<number[][]>([]);
  const [selectedColor, setSelectedColor] = useState<number>(1);
  const selectedColorRef = useRef<number>(1);
  useEffect(() => {
    selectedColorRef.current = selectedColor;
  }, [selectedColor, prefs.calmMotion]);

  const [hideDone, setHideDone] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const autoAdvanceRef = useRef(autoAdvance);
  useEffect(() => {
    autoAdvanceRef.current = autoAdvance;
  }, [autoAdvance]);

  const [soundOn, setSoundOn] = useState(true);
  const soundOnRef = useRef(soundOn);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const [softBlend, setSoftBlend] = useState(false);
  const colorLookup = useMemo(() => (grid ? buildMosaicColorLookup(grid.palette) : null), [grid]);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string, ms = 1600) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const [confirmReset, setConfirmReset] = useState(false);
  const [showRevealModal, setShowRevealModal] = useState(false);
  const [revealViewMode, setRevealViewMode] = useState<'mosaic' | 'original'>('mosaic');
  const [showTimelapse, setShowTimelapse] = useState(false);

  // Camera state (up to 10x focal zoom!)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  useEffect(() => {
    zoomRef.current = zoom;
    panRef.current = pan;
  }, [zoom, pan]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const swatchBtnRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const [viewportTick, setViewportTick] = useState(0);

  const popsRef = useRef<PopAnim[]>([]);
  const seamWeldsRef = useRef<SeamWeldAnim[]>([]);
  const patchSheensRef = useRef<PatchSheenAnim[]>([]);
  const keystoneBurstsRef = useRef<KeystoneBurstAnim[]>([]);
  const connectSparksRef = useRef<ConnectSpark[]>([]);
  const hintRef = useRef<HintBeacon | null>(null);
  const animRafRef = useRef<number | null>(null);
  const cameraRafRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const streakRef = useRef<{ count: number; lastMs: number }>({ count: 0, lastMs: 0 });
  const saveTimerRef = useRef<number | null>(null);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    mode: 'paint' | 'panOrTap' | 'pinch';
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
    pinchStartDist: number;
    pinchStartZoom: number;
    pinchFocalRelX: number;
    pinchFocalRelY: number;
    lastCell: { col: number; row: number } | null;
    batchIds: number[];
  } | null>(null);

  // Only the derived preview may lag a completed gesture.
  const scheduleSave = useCallback(
    (targetGrid: MysteryMosaicGrid, nextGridStyle: MosaicGridStyle, nextBackdrop: MosaicBackdrop, immediate = false) => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveMosaicProgress(item.id, fillOrderRef.current, targetGrid.totalCells,
        nextGridStyle, nextBackdrop, undefined, mosaicRevision(item));
      const preview = () => {
        saveTimerRef.current = null;
        const thumb = renderMosaicProgressThumb(targetGrid, filledSetRef.current, nextGridStyle, nextBackdrop);
        if (thumb) saveMosaicPreview(item.id, thumb);
      };
      if (immediate) preview();
      else saveTimerRef.current = window.setTimeout(preview, 320);
    },
    [item]
  );

  // Build deterministic mosaic grid on mount
  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setLoadError(null);
    buildMysteryMosaicGrid(item, ac.signal)
      .then((built) => {
        if (ac.signal.aborted) return;
        const {order: validOrder, filled: validSet} = restoreMosaic(item);
        fillOrderRef.current = validOrder;
        filledSetRef.current = validSet;
        setFilledSet(validSet);

        const firstOpen =
          built.palette.find((sw) =>
            (built.cellsByColor.get(sw.num) || []).some((c) => !validSet.has(c))
          )?.num ?? built.palette[0]?.num ?? 1;
        selectedColorRef.current = firstOpen;
        setSelectedColor(firstOpen);
        setGrid(built);
        setLoading(false);
      })
      .catch((err) => {
        if (ac.signal.aborted) return;
        setLoadError(err instanceof Error ? err.message : 'Could not build mystery mosaic.');
        setLoading(false);
      });
    return () => {
      ac.abort();
      if (cameraRafRef.current !== null) cancelAnimationFrame(cameraRafRef.current);
      if (animRafRef.current !== null) cancelAnimationFrame(animRafRef.current);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, [item]);

  // Opening an existing puzzle must not create a new sync revision.
  const lastStyle = useRef({gridStyle, backdrop});
  useEffect(() => {
    if (lastStyle.current.gridStyle === gridStyle && lastStyle.current.backdrop === backdrop) return;
    lastStyle.current = {gridStyle, backdrop};
    if (!grid || filledSetRef.current.size === 0) return;
    scheduleSave(grid, gridStyle, backdrop, false);
  }, [grid, gridStyle, backdrop, scheduleSave]);

  // ResizeObserver for crisp retina canvas
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => setViewportTick((t) => t + 1));
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  // Scroll selected swatch into view smoothly
  useEffect(() => {
    const btn = swatchBtnRefs.current.get(selectedColor);
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: prefs.calmMotion ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedColor, prefs.calmMotion]);

  // Compute fitted board geometry in CSS pixels inside viewport
  const getBoardMetrics = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || !grid) return null;
    const rect = vp.getBoundingClientRect();
    const padX = rect.width < 640 ? 18 : 34;
    const padY = rect.height < 640 ? 18 : 30;
    const availW = Math.max(120, rect.width - padX * 2);
    const availH = Math.max(160, rect.height - padY * 2);
    const aspect = grid.cols / grid.rows;
    let baseW = availW;
    let baseH = baseW / aspect;
    if (baseH > availH) {
      baseH = availH;
      baseW = baseH * aspect;
    }
    const z = zoomRef.current;
    const p = panRef.current;
    const drawW = baseW * z;
    const drawH = baseH * z;
    const left = (rect.width - drawW) * 0.5 + p.x;
    const top = (rect.height - drawH) * 0.5 + p.y;
    const cellSize = drawW / grid.cols;
    return { vpW: rect.width, vpH: rect.height, baseW, baseH, drawW, drawH, left, top, cellSize, rect };
  }, [grid]);

  const clampPan = useCallback(
    (rawX: number, rawY: number, z: number): { x: number; y: number } => {
      if (z <= 1.01) return { x: 0, y: 0 };
      const m = getBoardMetrics();
      const bw = m ? m.baseW : 420;
      const bh = m ? m.baseH : 560;
      const maxX = Math.max(40, bw * (z - 1) * 0.5 + bw * 0.2);
      const maxY = Math.max(40, bh * (z - 1) * 0.5 + bh * 0.2);
      return { x: clamp(rawX, -maxX, maxX), y: clamp(rawY, -maxY, maxY) };
    },
    [getBoardMetrics]
  );

  const cancelCameraAnim = useCallback(() => {
    if (cameraRafRef.current !== null) {
      cancelAnimationFrame(cameraRafRef.current);
      cameraRafRef.current = null;
    }
  }, []);

  const animateCameraTo = useCallback(
    (targetZ: number, targetPanX: number, targetPanY: number, durationMs = 300) => {
      cancelCameraAnim();
      const cz = clamp(targetZ, 1, MAX_ZOOM);
      const cp = clampPan(targetPanX, targetPanY, cz);
      if (prefs.calmMotion || durationMs <= 0) {
        zoomRef.current = cz;
        panRef.current = cp;
        setZoom(cz);
        setPan(cp);
        return;
      }
      const startZ = zoomRef.current;
      const startX = panRef.current.x;
      const startY = panRef.current.y;
      const startMs = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startMs) / durationMs);
        const ease = 1 - Math.pow(1 - t, 3);
        const nextZ = startZ + (cz - startZ) * ease;
        const nextP = { x: startX + (cp.x - startX) * ease, y: startY + (cp.y - startY) * ease };
        zoomRef.current = nextZ;
        panRef.current = nextP;
        setZoom(nextZ);
        setPan(nextP);
        if (t < 1) {
          cameraRafRef.current = requestAnimationFrame(step);
        } else {
          cameraRafRef.current = null;
        }
      };
      cameraRafRef.current = requestAnimationFrame(step);
    },
    [cancelCameraAnim, clampPan, prefs.calmMotion]
  );

  const totalCells = grid?.totalCells ?? 0;
  const filledCount = filledSet.size;
  const [focused,setFocused] = useState(false);
  const progressPct = puzzlePercent(filledCount, totalCells);
  const isComplete = totalCells > 0 && filledCount >= totalCells;

  const paletteStats = useMemo(() => {
    const map = new Map<number, { filled: number; total: number; done: boolean }>();
    if (!grid) return map;
    for (const sw of grid.palette) {
      const cells = grid.cellsByColor.get(sw.num) || [];
      let f = 0;
      for (const idx of cells) if (filledSet.has(idx)) f++;
      map.set(sw.num, { filled: f, total: cells.length, done: cells.length > 0 && f >= cells.length });
    }
    return map;
  }, [grid, filledSet]);

  const activeSwatch = useMemo(
    () => grid?.palette.find((s) => s.num === selectedColor) ?? null,
    [grid, selectedColor]
  );
  const activeStat = paletteStats.get(selectedColor) || { filled: 0, total: 0, done: false };
  const activeRemaining = Math.max(0, activeStat.total - activeStat.filled);

  const completedColorCount = useMemo(() => {
    let c = 0;
    for (const s of paletteStats.values()) if (s.done) c++;
    return c;
  }, [paletteStats]);

  const paletteStrip = useRef<HTMLDivElement>(null);
  const visiblePalette = useMemo(() => {
    if (!grid) return [];
    if (!hideDone) return grid.palette;
    const open = grid.palette.filter((sw) => !(paletteStats.get(sw.num)?.done ?? false));
    return open.length > 0 ? open : grid.palette;
  }, [grid, hideDone, paletteStats]);

  // ─── SILKY 60FPS RETINA MOSAIC RENDERER (ONLY DRAWS VISIBLE VIEWPORT CELLS) ───
  const drawMosaic = useCallback(() => {
    const canvas = canvasRef.current;
    const m = getBoardMetrics();
    if (!canvas || !grid || !m) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = Math.max(1, Math.round(m.vpW * dpr));
    const ch = Math.max(1, Math.round(m.vpH * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, m.vpW, m.vpH);

    const isBlackBg = backdrop === 'black';
    const boardPad = Math.max(6, Math.min(14, m.cellSize * 0.65));

    // Floating framed mystery board with luminous Dark Mode facade border
    ctx.save();
    ctx.shadowColor = isDarkMode
      ? 'rgba(255, 255, 255, 0.24)'
      : 'rgba(20, 18, 16, 0.22)';
    ctx.shadowBlur = isDarkMode ? 28 : 26;
    ctx.shadowOffsetY = isDarkMode ? 0 : 10;
    ctx.fillStyle = isBlackBg ? '#09090C' : '#FAF7F0';
    ctx.beginPath();
    ctx.roundRect(
      m.left - boardPad,
      m.top - boardPad,
      m.drawW + boardPad * 2,
      m.drawH + boardPad * 2,
      14
    );
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = isDarkMode
      ? 'rgba(255, 255, 255, 0.58)'
      : isBlackBg
      ? 'rgba(30, 28, 25, 0.45)'
      : 'rgba(205, 198, 186, 0.95)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(
      m.left - boardPad,
      m.top - boardPad,
      m.drawW + boardPad * 2,
      m.drawH + boardPad * 2,
      14
    );
    ctx.stroke();

    const isDiamonds = gridStyle === 'diamonds';
    const cs = m.cellSize;
    const dDx = m.drawW / Math.max(1, grid.cols - 0.5);
    const dDy = m.drawH / Math.max(1, grid.rows - 1);

    // Helper: center of cell (c, r) in viewport canvas coordinates
    const cellCenterPx = (c: number, r: number): [number, number] => {
      if (isDiamonds) {
        return [m.left + (c + ((r & 1) === 1 ? 0.5 : 0)) * dDx, m.top + r * dDy];
      }
      return [m.left + (c + 0.5) * cs, m.top + (r + 0.5) * cs];
    };

    // Visible cell range (massive perf win at high zoom!)
    const col0 = Math.max(
      0,
      Math.floor((-m.left) / (isDiamonds ? dDx : cs)) - 2
    );
    const col1 = Math.min(
      grid.cols - 1,
      Math.ceil((m.vpW - m.left) / (isDiamonds ? dDx : cs)) + 2
    );
    const row0 = Math.max(
      0,
      Math.floor((-m.top) / (isDiamonds ? dDy : cs)) - 2
    );
    const row1 = Math.min(
      grid.rows - 1,
      Math.ceil((m.vpH - m.top) / (isDiamonds ? dDy : cs)) + 2
    );

    const now = performance.now();
    const popMap = new Map<number, number>();
    const alivePops: PopAnim[] = [];
    for (const p of popsRef.current) {
      const t = (now - p.startMs) / p.durationMs;
      if (t < 1) {
        alivePops.push(p);
        popMap.set(p.cellIndex, t);
      }
    }
    popsRef.current = alivePops;

    const paletteHex = new Map(grid.palette.map((sw) => [sw.num, sw.hex]));
    const curFilled = filledSetRef.current;
    const activeNum = selectedColorRef.current;
    const showCodes = cs >= 12.5;
    const showSubtleCodes = cs >= 15.5;
    const isCellVisibleFilled = (cellIdx: number): boolean => {
      if (!curFilled.has(cellIdx)) return false;
      const pt = popMap.get(cellIdx);
      return pt === undefined || pt >= 0;
    };

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Clip Diamonds cleanly to the framed board rectangle so edge half-diamonds trim razor-flush
    ctx.save();
    if (isDiamonds) {
      ctx.beginPath();
      ctx.roundRect(m.left, m.top, m.drawW, m.drawH, 4);
      ctx.clip();
    }

    // Pass 1 for Connected Rounded Dots: tuck seamless neighbor corner spandrels behind rounded outer arcs
    if (gridStyle === 'dots' && colorLookup) {
      drawConnectedDotSpandrels(
        ctx,
        grid,
        (cellIdx) => {
          if (!curFilled.has(cellIdx)) return false;
          const pt = popMap.get(cellIdx);
          return pt === undefined || pt >= 0.72;
        },
        colorLookup,
        m.left,
        m.top,
        cs,
        cs,
        row0,
        row1,
        col0,
        col1
      );
    }

    const drawUnfilledTileShape = (cx: number, cy: number, size: number) => {
      if (gridStyle === 'dots') {
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
      } else if (isDiamonds) {
        const hw = dDx * 0.465;
        const hh = dDy * 0.93;
        ctx.beginPath();
        ctx.moveTo(cx, cy - hh);
        ctx.lineTo(cx + hw, cy);
        ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx - hw, cy);
        ctx.closePath();
      } else {
        const gap = Math.max(0.4, Math.min(0.95, size * 0.04));
        const s = Math.max(1, size - gap * 2);
        const r = Math.min(2.2, s * 0.12);
        ctx.beginPath();
        ctx.roundRect(cx - s * 0.5, cy - s * 0.5, s, s, r);
      }
    };

    for (let r = row0; r <= row1; r++) {
      const rowOff = r * grid.cols;
      const cellTop = m.top + r * cs;
      for (let c = col0; c <= col1; c++) {
        const idx = rowOff + c;
        const cellLeft = m.left + c * cs;
        const [cx, cy] = cellCenterPx(c, r);
        const cNum = grid.cells[idx];
        const popT = popMap.get(idx);
        const awaitingWave = popT !== undefined && popT < 0;
        const isFilled = curFilled.has(idx) && !awaitingWave;

        if (isFilled) {
          // Subtle elastic snap (easeOutBack) so tiles visibly lock into adjacent boxes
          let scale = 1;
          if (popT !== undefined && popT >= 0) {
            const c1 = 1.70158;
            const c3 = c1 + 1;
            const eased = 1 + c3 * Math.pow(popT - 1, 3) + c1 * Math.pow(popT - 1, 2);
            scale = 0.56 + 0.44 * eased;
          }
          const hex = paletteHex.get(cNum) || '#FFFFFF';

          ctx.fillStyle = hex;

          if (gridStyle === 'dots') {
            // Connected Rounded Dots: isolated tiles stay circular beads while touching tiles
            // flow into smooth organic rounded-corner shapes with zero black triangle gaps!
            drawConnectedDotCell(
              ctx,
              grid,
              isCellVisibleFilled,
              c,
              r,
              idx,
              cellLeft,
              cellTop,
              cs,
              cs,
              hex,
              scale
            );
          } else if (isDiamonds) {
            // True 100%-coverage interlocking tessellated diamonds (ZERO 50% black checkerboard holes!)
            const hw = dDx * 0.508 * scale;
            const hh = dDy * 1.014 * scale;
            ctx.beginPath();
            ctx.moveTo(cx, cy - hh);
            ctx.lineTo(cx + hw, cy);
            ctx.lineTo(cx, cy + hh);
            ctx.lineTo(cx - hw, cy);
            ctx.closePath();
            ctx.fill();

            // Subtle stained-glass / crystal diamond bevel facet
            ctx.fillStyle = 'rgba(255, 255, 255, 0.085)';
            ctx.beginPath();
            ctx.moveTo(cx, cy - hh);
            ctx.lineTo(cx + hw, cy);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx - hw, cy);
            ctx.closePath();
            ctx.fill();

            // Whisper-thin gem facet line so the diamond mosaic texture reads clearly without darkening
            if (cs >= 8.5) {
              ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
              ctx.lineWidth = Math.max(0.45, Math.min(0.85, cs * 0.032));
              ctx.beginPath();
              ctx.moveTo(cx, cy - hh * 0.985);
              ctx.lineTo(cx + hw * 0.985, cy);
              ctx.lineTo(cx, cy + hh * 0.985);
              ctx.lineTo(cx - hw * 0.985, cy);
              ctx.closePath();
              ctx.stroke();
            }
          } else {
            // Smart Neighbor-Connected Squares:
            // Any edge touching another filled square welds 100% seamlessly (zero black waffle grid!),
            // while exposed edges facing unfilled cells stay subtly framed so unfinished frontiers stay crisp.
            if (popT !== undefined) {
              const s = cs * scale;
              ctx.fillRect(cx - s * 0.5, cy - s * 0.5, s, s);
            } else {
              const hasTop = r > 0 && curFilled.has(idx - grid.cols);
              const hasBottom = r + 1 < grid.rows && curFilled.has(idx + grid.cols);
              const hasLeft = c > 0 && curFilled.has(idx - 1);
              const hasRight = c + 1 < grid.cols && curFilled.has(idx + 1);

              const edgeInset = isComplete ? 0 : Math.min(0.65, cs * 0.032);
              const bleed = 0.35; // eliminates subpixel hairline seams between connected tiles
              const x0 = cellLeft + (hasLeft ? -bleed : edgeInset);
              const y0 = cellTop + (hasTop ? -bleed : edgeInset);
              const x1 = cellLeft + cs + (hasRight ? bleed : -edgeInset);
              const y1 = cellTop + cs + (hasBottom ? bleed : -edgeInset);
              const w = Math.max(0.5, x1 - x0);
              const h = Math.max(0.5, y1 - y0);

              if (isComplete || (hasTop && hasBottom && hasLeft && hasRight)) {
                ctx.fillRect(x0, y0, w, h);
              } else {
                const cr = Math.min(2.0, cs * 0.11);
                const rTL = !hasTop && !hasLeft ? cr : 0;
                const rTR = !hasTop && !hasRight ? cr : 0;
                const rBR = !hasBottom && !hasRight ? cr : 0;
                const rBL = !hasBottom && !hasLeft ? cr : 0;
                if (rTL === 0 && rTR === 0 && rBR === 0 && rBL === 0) {
                  ctx.fillRect(x0, y0, w, h);
                } else {
                  ctx.beginPath();
                  ctx.roundRect(x0, y0, w, h, [rTL, rTR, rBR, rBL]);
                  ctx.fill();
                }
              }
            }
          }
          continue;
        }

        // Uncolored Mystery Cell
        const isActive = !isComplete && cNum === activeNum;

        if (isActive) {
          // Unmistakable luminous target tile on Black or Paper backdrop
          ctx.fillStyle = isBlackBg ? 'rgba(226, 234, 244, 0.34)' : 'rgba(182, 198, 214, 0.52)';
          drawUnfilledTileShape(cx, cy, cs);
          ctx.fill();

          ctx.strokeStyle = isBlackBg ? 'rgba(240, 246, 255, 0.78)' : 'rgba(58, 79, 92, 0.75)';
          ctx.lineWidth = Math.max(0.8, Math.min(1.5, cs * 0.055));
          ctx.stroke();

          if (showCodes) {
            const label = formatMosaicCode(cNum, codeStyle);
            const fSize = clamp(cs * (label.length > 1 ? 0.44 : 0.52), 7.5, 16);
            ctx.font = `700 ${fSize.toFixed(1)}px ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif`;
            ctx.fillStyle = isBlackBg ? '#FFFFFF' : '#182633';
            ctx.fillText(label, cx, cy + 0.5);
          }
        } else {
          // Quiet mysterious uncolored grid cell
          ctx.fillStyle = isBlackBg ? 'rgba(255, 255, 255, 0.055)' : 'rgba(255, 255, 255, 0.94)';
          drawUnfilledTileShape(cx, cy, cs);
          ctx.fill();

          ctx.strokeStyle = isBlackBg ? 'rgba(255, 255, 255, 0.14)' : 'rgba(142, 136, 128, 0.38)';
          ctx.lineWidth = Math.max(0.5, Math.min(1.0, cs * 0.038));
          ctx.stroke();

          if (showSubtleCodes) {
            const label = formatMosaicCode(cNum, codeStyle);
            const fSize = clamp(cs * (label.length > 1 ? 0.4 : 0.46), 7, 14);
            ctx.font = `500 ${fSize.toFixed(1)}px ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif`;
            ctx.fillStyle = isBlackBg ? 'rgba(255, 255, 255, 0.42)' : 'rgba(116, 110, 102, 0.72)';
            ctx.fillText(label, cx, cy + 0.5);
          }
        }
      }
    }

    // Perceptual Soft Color Merge Fade across harmonious filled seams (blooms softly on snap-in!)
    if (softBlend && colorLookup) {
      drawSoftColorMergeFade(
        ctx,
        grid,
        isCellVisibleFilled,
        colorLookup,
        gridStyle,
        m.left,
        m.top,
        m.drawW,
        m.drawH,
        cs,
        cs,
        row0,
        row1,
        col0,
        col1,
        (cellIdx) => {
          const pt = popMap.get(cellIdx);
          if (pt === undefined) return 1;
          if (pt < 0.35) return 0;
          return Math.min(1, (pt - 0.35) / 0.65);
        }
      );
    }

    // ─── EVENT-DRIVEN CONNECTION ANIMATIONS ─────────────────────────────────

    // 1. 2x2 Fused Patch Glass-Sweep Sheen
    const aliveSheens: PatchSheenAnim[] = [];
    for (const sh of patchSheensRef.current) {
      const t = (now - sh.startMs) / sh.durationMs;
      if (t >= 1) continue;
      aliveSheens.push(sh);
      if (t < 0) continue;

      const px = m.left + sh.col * cs;
      const py = m.top + sh.row * cs;
      const pw = sh.size * cs;
      const ph = sh.size * cs;
      if (px + pw < 0 || px > m.vpW || py + ph < 0 || py > m.vpH) continue;

      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
      ctx.clip();

      const diag = pw + ph;
      const sweepPos = -pw * 0.4 + (diag + pw * 0.8) * t;
      const bandW = Math.max(8, pw * 0.36);
      const alpha = Math.sin(t * Math.PI) * 0.34;
      const grad = ctx.createLinearGradient(
        px + sweepPos - bandW,
        py,
        px + sweepPos + bandW,
        py + ph
      );
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, `rgba(255,255,255,${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, pw, ph);
      ctx.restore();
    }
    patchSheensRef.current = aliveSheens;

    // 2. Liquid Seam-Weld Shimmer along freshly connected box/diamond borders
    const aliveWelds: SeamWeldAnim[] = [];
    for (const w of seamWeldsRef.current) {
      const t = (now - w.startMs) / w.durationMs;
      if (t >= 1) continue;
      aliveWelds.push(w);
      if (t < 0) continue;

      const sx1 = m.left + w.nx1 * m.drawW;
      const sy1 = m.top + w.ny1 * m.drawH;
      const sx2 = m.left + w.nx2 * m.drawW;
      const sy2 = m.top + w.ny2 * m.drawH;
      if (
        Math.max(sx1, sx2) < -10 ||
        Math.min(sx1, sx2) > m.vpW + 10 ||
        Math.max(sy1, sy2) < -10 ||
        Math.min(sy1, sy2) > m.vpH + 10
      ) {
        continue;
      }

      const mx = (sx1 + sx2) * 0.5;
      const my = (sy1 + sy2) * 0.5;
      const expand = 0.28 + 0.72 * (1 - Math.pow(1 - Math.min(1, t * 1.45), 3));
      const lx1 = mx + (sx1 - mx) * expand;
      const ly1 = my + (sy1 - my) * expand;
      const lx2 = mx + (sx2 - mx) * expand;
      const ly2 = my + (sy2 - my) * expand;
      const fade = Math.pow(1 - t, 1.4);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = w.sameColor ? 'rgba(255, 244, 200, 0.55)' : 'rgba(235, 246, 255, 0.5)';
      ctx.globalAlpha = fade * 0.72;
      ctx.lineWidth = Math.max(2.6, Math.min(6.2, cs * 0.26));
      ctx.beginPath();
      ctx.moveTo(lx1, ly1);
      ctx.lineTo(lx2, ly2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = fade * 0.92;
      ctx.lineWidth = Math.max(1.1, Math.min(2.4, cs * 0.1));
      ctx.beginPath();
      ctx.moveTo(lx1, ly1);
      ctx.lineTo(lx2, ly2);
      ctx.stroke();
      ctx.restore();
    }
    seamWeldsRef.current = aliveWelds;

    // Release board clip before outer halo bursts, sparks & hint reticle
    ctx.restore();

    // 3. 4-Way Keystone Lock & Swatch-Complete Geometric Halo Bursts
    const aliveBursts: KeystoneBurstAnim[] = [];
    for (const b of keystoneBurstsRef.current) {
      const t = (now - b.startMs) / b.durationMs;
      if (t >= 1) continue;
      aliveBursts.push(b);
      if (t < 0) continue;

      const [bx, by] = cellCenterPx(b.col, b.row);
      const ease = 1 - Math.pow(1 - t, 3);
      const fade = 1 - t;
      const span = b.kind === 'swatch' ? cs * (0.9 + ease * 2.8) : cs * (0.55 + ease * 1.15);

      ctx.save();
      ctx.strokeStyle = b.kind === 'swatch' ? '#FDE68A' : '#FFFFFF';
      ctx.globalAlpha = fade * (b.kind === 'swatch' ? 0.9 : 0.85);
      ctx.lineWidth = Math.max(1.5, (b.kind === 'swatch' ? 3.2 : 2.4) * (1 - t * 0.45));

      if (gridStyle === 'dots' || b.kind === 'swatch') {
        ctx.beginPath();
        ctx.arc(bx, by, span, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isDiamonds) {
        ctx.beginPath();
        ctx.moveTo(bx, by - span * 1.4);
        ctx.lineTo(bx + span * 0.75, by);
        ctx.lineTo(bx, by + span * 1.4);
        ctx.lineTo(bx - span * 0.75, by);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(bx - span, by - span, span * 2, span * 2, Math.max(2, cs * 0.18));
        ctx.stroke();
      }

      ctx.strokeStyle = b.color;
      ctx.globalAlpha = fade * 0.55;
      ctx.lineWidth = Math.max(1.2, 2 * fade);
      ctx.beginPath();
      ctx.arc(bx, by, span * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    keystoneBurstsRef.current = aliveBursts;

    // 4. Delicate 4-Point Starlight Connection Sparks
    const aliveSparks: ConnectSpark[] = [];
    for (const sp of connectSparksRef.current) {
      const t = (now - sp.startMs) / sp.durationMs;
      if (t >= 1) continue;
      aliveSparks.push(sp);
      if (t < 0) continue;

      const sec = (now - sp.startMs) / 1000;
      const sx = isDiamonds
        ? m.left +
          (sp.col - 0.5 + ((Math.round(sp.row - 0.5) & 1) === 1 ? 0.5 : 0) + sp.vx * sec) * dDx
        : m.left + (sp.col + sp.vx * sec) * cs;
      const sy = isDiamonds
        ? m.top + (sp.row - 0.5 + sp.vy * sec) * dDy
        : m.top + (sp.row + sp.vy * sec) * cs;
      const sz = Math.max(2, sp.size * Math.max(0.75, Math.min(1.6, cs / 14)) * (1 - t * 0.55));

      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.95;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sz);
      ctx.quadraticCurveTo(sx, sy, sx + sz, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy + sz);
      ctx.quadraticCurveTo(sx, sy, sx - sz, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy - sz);
      ctx.fill();
      ctx.restore();
    }
    connectSparksRef.current = aliveSparks;

    // Golden Hint Reticle Beacon
    let hintAlive = false;
    if (hintRef.current) {
      const ht = (now - hintRef.current.startMs) / hintRef.current.durationMs;
      if (ht < 1) {
        hintAlive = true;
        const [hx, hy] = cellCenterPx(hintRef.current.col, hintRef.current.row);
        const pulseA = Math.sin(ht * Math.PI);
        const rad = Math.max(14, cs * 0.72) + Math.sin(ht * Math.PI * 3) * 6;
        ctx.save();
        ctx.strokeStyle = '#F59E0B';
        ctx.globalAlpha = pulseA * 0.95;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hx, hy, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = pulseA * 0.85;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(hx, hy, rad + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        hintRef.current = null;
      }
    }

    if (
      alivePops.length > 0 ||
      aliveWelds.length > 0 ||
      aliveSheens.length > 0 ||
      aliveBursts.length > 0 ||
      aliveSparks.length > 0 ||
      hintAlive
    ) {
      animRafRef.current = requestAnimationFrame(drawMosaic);
    } else {
      animRafRef.current = null;
    }
  }, [getBoardMetrics, grid, backdrop, isDarkMode, gridStyle, codeStyle, isComplete, softBlend, colorLookup]);

  useEffect(() => {
    drawMosaic();
  }, [drawMosaic, filledSet, selectedColor, zoom, pan, viewportTick, gridStyle, backdrop, codeStyle, softBlend]);

  const ensureAnimLoop = useCallback(() => {
    if (animRafRef.current === null) {
      animRafRef.current = requestAnimationFrame(drawMosaic);
    }
  }, [drawMosaic]);

  // Paint one cell (or connected 4-neighbor same-color cluster if Cluster Wand is active)
  const paintCells = useCallback(
    (startCol: number, startRow: number, useCluster: boolean, batchCollector: number[]): boolean => {
      if (!grid || isComplete) return false;
      if (startCol < 0 || startRow < 0 || startCol >= grid.cols || startRow >= grid.rows) return false;
      const startIdx = startRow * grid.cols + startCol;
      if (filledSetRef.current.has(startIdx)) return false;
      const activeNum = selectedColorRef.current;
      if (grid.cells[startIdx] !== activeNum) return false;

      const toFill: Array<{ idx: number; dist: number }> = [];
      if (!useCluster) {
        toFill.push({ idx: startIdx, dist: 0 });
      } else {
        // Flood-fill connected same-color uncolored cluster with BFS ring distance for liquid wave ripple
        const visited = new Set<number>([startIdx]);
        const q: Array<{ idx: number; dist: number }> = [{ idx: startIdx, dist: 0 }];
        while (q.length > 0 && toFill.length < 160) {
          const cur = q.shift()!;
          toFill.push(cur);
          const cc = cur.idx % grid.cols;
          const cr = (cur.idx - cc) / grid.cols;
          const nbs: number[] = [];
          if (gridStyle === 'diamonds') {
            const odd = (cr & 1) === 1;
            const cands: Array<[number, number]> = [
              [odd ? cc : cc - 1, cr - 1],
              [odd ? cc + 1 : cc, cr - 1],
              [odd ? cc + 1 : cc, cr + 1],
              [odd ? cc : cc - 1, cr + 1],
            ];
            for (const [nc, nr] of cands) {
              if (nc >= 0 && nr >= 0 && nc < grid.cols && nr < grid.rows) {
                nbs.push(nr * grid.cols + nc);
              }
            }
          } else {
            if (cc > 0) nbs.push(cur.idx - 1);
            if (cc + 1 < grid.cols) nbs.push(cur.idx + 1);
            if (cr > 0) nbs.push(cur.idx - grid.cols);
            if (cr + 1 < grid.rows) nbs.push(cur.idx + grid.cols);
          }
          for (const ni of nbs) {
            if (!visited.has(ni) && !filledSetRef.current.has(ni) && grid.cells[ni] === activeNum) {
              visited.add(ni);
              q.push({ idx: ni, dist: cur.dist + 1 });
            }
          }
        }
      }

      if (toFill.length === 0) return false;

      const prevSet = filledSetRef.current;
      const nextSet = new Set(prevSet);
      const now = performance.now();
      const swatchHex = grid.palette.find((s) => s.num === activeNum)?.hex || '#74C6A3';

      for (const itemCell of toFill) {
        nextSet.add(itemCell.idx);
        fillOrderRef.current.push(itemCell.idx);
        batchCollector.push(itemCell.idx);
      }

      let triggeredKeystone = false;
      const seenQuads = new Set<number>();

      toFill.forEach(({ idx, dist }) => {
        const delay = useCluster ? Math.min(240, dist * 18) : 0;
        const startAt = now + delay;
        popsRef.current.push({
          cellIndex: idx,
          startMs: startAt,
          durationMs: 220,
        });

        const c = idx % grid.cols;
        const r = (idx - c) / grid.cols;
        const myColor = grid.cells[idx];

        // Emit liquid seam-weld flash along every border connecting to an already-filled neighbor!
        const checkNeighbor = (
          nc: number,
          nr: number,
          nx1: number,
          ny1: number,
          nx2: number,
          ny2: number
        ) => {
          if (nc < 0 || nr < 0 || nc >= grid.cols || nr >= grid.rows) return false;
          const nIdx = nr * grid.cols + nc;
          if (prevSet.has(nIdx)) {
            if (seamWeldsRef.current.length < 120) {
              seamWeldsRef.current.push({
                nx1,
                ny1,
                nx2,
                ny2,
                sameColor: grid.cells[nIdx] === myColor,
                startMs: startAt + 35,
                durationMs: 260,
              });
            }
            return true;
          }
          return nextSet.has(nIdx);
        };

        let connTop = false;
        let connBottom = false;
        let connLeft = false;
        let connRight = false;

        if (gridStyle === 'diamonds') {
          const spanX = Math.max(1, grid.cols - 0.5);
          const spanY = Math.max(1, grid.rows - 1);
          const odd = (r & 1) === 1;
          const cxU = c + (odd ? 0.5 : 0);
          const cyV = r;
          const topX = cxU / spanX;
          const topY = (cyV - 1) / spanY;
          const rightX = (cxU + 0.5) / spanX;
          const rightY = cyV / spanY;
          const botX = cxU / spanX;
          const botY = (cyV + 1) / spanY;
          const leftX = (cxU - 0.5) / spanX;
          const leftY = cyV / spanY;

          // 4 true edge-sharing diamond neighbors (top-left, top-right, bottom-right, bottom-left)
          connTop = checkNeighbor(odd ? c : c - 1, r - 1, leftX, leftY, topX, topY);
          connRight = checkNeighbor(odd ? c + 1 : c, r - 1, topX, topY, rightX, rightY);
          connBottom = checkNeighbor(odd ? c + 1 : c, r + 1, rightX, rightY, botX, botY);
          connLeft = checkNeighbor(odd ? c : c - 1, r + 1, botX, botY, leftX, leftY);
        } else {
          const gc = grid.cols;
          const gr = grid.rows;
          connTop = checkNeighbor(c, r - 1, c / gc, r / gr, (c + 1) / gc, r / gr);
          connBottom = checkNeighbor(c, r + 1, c / gc, (r + 1) / gr, (c + 1) / gc, (r + 1) / gr);
          connLeft = checkNeighbor(c - 1, r, c / gc, r / gr, c / gc, (r + 1) / gr);
          connRight = checkNeighbor(c + 1, r, (c + 1) / gc, r / gr, (c + 1) / gc, (r + 1) / gr);
        }

        // Event: 4-Way Keystone Lock (plugging an enclosed gap surrounded on all 4 sides!)
        if (
          connTop &&
          connBottom &&
          connLeft &&
          connRight &&
          (!useCluster || toFill.length <= 4) &&
          keystoneBurstsRef.current.length < 16
        ) {
          triggeredKeystone = true;
          keystoneBurstsRef.current.push({
            col: c,
            row: r,
            color: swatchHex,
            kind: 'keystone',
            startMs: startAt + 20,
            durationMs: 390,
          });
          // 4 delicate diagonal corner starlights
          const dirs = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ];
          for (const [dx, dy] of dirs) {
            if (connectSparksRef.current.length < 64) {
              connectSparksRef.current.push({
                col: c + 0.5 + dx * 0.35,
                row: r + 0.5 + dy * 0.35,
                vx: dx * 2.4,
                vy: dy * 2.4,
                color: '#FFFBEB',
                size: 5.5,
                startMs: startAt + 25,
                durationMs: 360,
              });
            }
          }
        }

        // Event: Completing a solid 2x2 fused block -> diagonal glass sheen sweep!
        if (patchSheensRef.current.length < 32) {
          const quadOffsets = [
            [-1, -1],
            [0, -1],
            [-1, 0],
            [0, 0],
          ];
          for (const [ox, oy] of quadOffsets) {
            const qc = c + ox;
            const qr = r + oy;
            if (qc < 0 || qr < 0 || qc + 1 >= grid.cols || qr + 1 >= grid.rows) continue;
            const qKey = qr * grid.cols + qc;
            if (seenQuads.has(qKey)) continue;
            const q0 = qr * grid.cols + qc;
            const q1 = q0 + 1;
            const q2 = q0 + grid.cols;
            const q3 = q2 + 1;
            if (
              nextSet.has(q0) &&
              nextSet.has(q1) &&
              nextSet.has(q2) &&
              nextSet.has(q3) &&
              (prevSet.has(q0) || prevSet.has(q1) || prevSet.has(q2) || prevSet.has(q3))
            ) {
              seenQuads.add(qKey);
              patchSheensRef.current.push({
                col: qc,
                row: qr,
                size: 2,
                startMs: startAt + 55,
                durationMs: 320,
              });
              break; // max 1 gleaming 2x2 sweep per tile so it feels refined
            }
          }
        }
      });

      filledSetRef.current = nextSet;
      setFilledSet(nextSet);
      ensureAnimLoop();

      if (now - streakRef.current.lastMs < 650) {
        streakRef.current.count++;
      } else {
        streakRef.current.count = 0;
      }
      streakRef.current.lastMs = now;
      if (soundOnRef.current) {
        if (triggeredKeystone) playKeystoneLock();
        else playTilePop(streakRef.current.count);
      }

      // Check 100% GRAND MYSTERY REVEAL!!
      if (nextSet.size >= grid.totalCells) {
        if (soundOnRef.current) playRevealChord();
        scheduleSave(grid, gridStyle, backdrop, true);
        animateCameraTo(1, 0, 0, 420);
        showToast(`Mystery #${item.mysteryNumber} Revealed: ${item.secretTitle}!`, 3200);
        window.setTimeout(() => setShowRevealModal(true), 520);
        return true;
      }

      // Check if active swatch just finished 100% -> celebratory halo + sparks + auto-advance!
      const colorCells = grid.cellsByColor.get(activeNum) || [];
      if (colorCells.every((idx) => nextSet.has(idx))) {
        if (soundOnRef.current) playRevealChord();
        const lastIdx = toFill[toFill.length - 1].idx;
        const lc = lastIdx % grid.cols;
        const lr = (lastIdx - lc) / grid.cols;
        keystoneBurstsRef.current.push({
          col: lc,
          row: lr,
          color: swatchHex,
          kind: 'swatch',
          startMs: now,
          durationMs: 560,
        });
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          connectSparksRef.current.push({
            col: lc + 0.5,
            row: lr + 0.5,
            vx: Math.cos(ang) * 4.2,
            vy: Math.sin(ang) * 4.2,
            color: k % 2 === 0 ? '#FDE68A' : swatchHex,
            size: 6.5,
            startMs: now,
            durationMs: 520,
          });
        }
        if (autoAdvanceRef.current) {
          const curIdx = grid.palette.findIndex((sw) => sw.num === activeNum);
          const ordered = [
            ...grid.palette.slice(curIdx + 1),
            ...grid.palette.slice(0, Math.max(0, curIdx)),
          ];
          const nextSw = ordered.find((sw) =>
            (grid.cellsByColor.get(sw.num) || []).some((c) => !nextSet.has(c))
          );
          if (nextSw) {
            window.setTimeout(() => {
              selectedColorRef.current = nextSw.num;
              setSelectedColor(nextSw.num);
              showToast(
                `Color ${formatMosaicCode(activeNum, codeStyle)} complete · Next ${formatMosaicCode(nextSw.num, codeStyle)}`,
                1400
              );
            }, 260);
          }
        } else {
          showToast(`Color ${formatMosaicCode(activeNum, codeStyle)} complete!`, 1300);
        }
      }

      return true;
    },
    [
      grid,
      isComplete,
      ensureAnimLoop,
      scheduleSave,
      gridStyle,
      backdrop,
      animateCameraTo,
      showToast,
      item.mysteryNumber,
      item.secretTitle,
      codeStyle,
    ]
  );

  const clientToCell = useCallback(
    (clientX: number, clientY: number): { col: number; row: number } | null => {
      const m = getBoardMetrics();
      if (!m || !grid) return null;
      const lx = clientX - m.rect.left;
      const ly = clientY - m.rect.top;

      if (gridStyle === 'diamonds') {
        if (lx < m.left || lx > m.left + m.drawW || ly < m.top || ly > m.top + m.drawH) {
          return null;
        }
        const dDx = m.drawW / Math.max(1, grid.cols - 0.5);
        const dDy = m.drawH / Math.max(1, grid.rows - 1);
        const u = (lx - m.left) / dDx;
        const v = (ly - m.top) / dDy;
        const baseR = Math.floor(v);
        let bestCol = -1;
        let bestRow = -1;
        let bestDist = Infinity;

        for (let dr = 0; dr <= 1; dr++) {
          const rCand = baseR + dr;
          if (rCand < 0 || rCand >= grid.rows) continue;
          const off = (rCand & 1) === 1 ? 0.5 : 0;
          const baseC = Math.floor(u - off);
          for (let dc = 0; dc <= 1; dc++) {
            const cCand = baseC + dc;
            if (cCand < 0 || cCand >= grid.cols) continue;
            const d = Math.abs(u - (cCand + off)) * 2 + Math.abs(v - rCand);
            if (d < bestDist) {
              bestDist = d;
              bestCol = cCand;
              bestRow = rCand;
            }
          }
        }
        return bestCol >= 0 && bestRow >= 0 ? { col: bestCol, row: bestRow } : null;
      }

      const col = Math.floor((lx - m.left) / m.cellSize);
      const row = Math.floor((ly - m.top) / m.cellSize);
      if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return null;
      return { col, row };
    },
    [getBoardMetrics, grid, gridStyle]
  );

  const paintLineBetweenCells = useCallback(
    (
      from: { col: number; row: number },
      to: { col: number; row: number },
      batchCollector: number[]
    ) => {
      const steps = Math.max(1, Math.max(Math.abs(to.col - from.col), Math.abs(to.row - from.row)));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const c = Math.round(from.col + (to.col - from.col) * t);
        const r = Math.round(from.row + (to.row - from.row) * t);
        paintCells(c, r, false, batchCollector);
      }
    },
    [paintCells]
  );

  // Pointer handlers: Tap/Drag Paint + Clamped Pan + Focal Pinch Zoom + Double-Tap Smart Zoom
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelCameraAnim();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const previous = gestureRef.current;
      if (previous?.mode === 'paint' && previous.batchIds.length && grid) {
        const batch = [...previous.batchIds];
        setUndoHistory(prev => [...prev.slice(-49), batch]);
        scheduleSave(grid, gridStyle, backdrop);
      }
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
        lastCell: null,
        batchIds: [],
      };
      return;
    }

    if (activePointersRef.current.size === 1) {
      const cell = clientToCell(e.clientX, e.clientY);
      const batch: number[] = [];
      let startedPaint = false;
      if (cell && grid && !isComplete) {
        const idx = cell.row * grid.cols + cell.col;
        if (!filledSetRef.current.has(idx) && grid.cells[idx] === selectedColorRef.current) {
          startedPaint = paintCells(cell.col, cell.row, fillTool === 'cluster', batch);
        }
      }

      gestureRef.current = {
        mode: startedPaint ? 'paint' : 'panOrTap',
        startX: e.clientX,
        startY: e.clientY,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        moved: false,
        pinchStartDist: 0,
        pinchStartZoom: zoomRef.current,
        pinchFocalRelX: 0,
        pinchFocalRelY: 0,
        lastCell: cell,
        batchIds: batch,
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

    if (g.mode === 'paint' && activePointersRef.current.size === 1) {
      const curCell = clientToCell(e.clientX, e.clientY);
      if (curCell) {
        paintLineBetweenCells(g.lastCell ?? curCell, curCell, g.batchIds);
        g.lastCell = curCell;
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
    const isLast = activePointersRef.current.size <= 1;
    activePointersRef.current.delete(e.pointerId);

    if (g && g.mode === 'paint' && g.batchIds.length > 0 && grid) {
      const batch = [...g.batchIds];
      g.batchIds = [];
      setUndoHistory((prev) => [...prev.slice(-49), batch]);
      scheduleSave(grid, gridStyle, backdrop, false);
    } else if (e.type === 'pointerup' && isLast && g && g.mode === 'panOrTap' && !g.moved && grid) {
      const now = performance.now();
      const prevTap = lastTapRef.current;
      const cell = clientToCell(e.clientX, e.clientY);
      const hitWrongUnfilled =
        !isComplete &&
        cell !== null &&
        !filledSetRef.current.has(cell.row * grid.cols + cell.col) &&
        grid.cells[cell.row * grid.cols + cell.col] !== selectedColorRef.current;

      if (
        !hitWrongUnfilled &&
        prevTap &&
        now - prevTap.time < 320 &&
        Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 32
      ) {
        lastTapRef.current = null;
        if (zoomRef.current > 1.3) {
          animateCameraTo(1, 0, 0, 260);
        } else {
          const vpRect = viewportRef.current?.getBoundingClientRect();
          const relX = vpRect ? e.clientX - (vpRect.left + vpRect.width * 0.5) : 0;
          const relY = vpRect ? e.clientY - (vpRect.top + vpRect.height * 0.5) : 0;
          const targetZ = 3.2;
          animateCameraTo(targetZ, -relX * (targetZ - 1), -relY * (targetZ - 1), 280);
        }
      } else {
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        if (hitWrongUnfilled && cell) {
          const cNum = grid.cells[cell.row * grid.cols + cell.col];
          showToast(`Tile ${formatMosaicCode(cNum, codeStyle)}`, 950);
        }
      }
    }

    if (activePointersRef.current.size === 0) gestureRef.current = null;
  };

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
    const clamped = clampPan(
      relX - (relX - panRef.current.x) * ratio,
      relY - (relY - panRef.current.y) * ratio,
      nextZ
    );
    zoomRef.current = nextZ;
    panRef.current = clamped;
    setZoom(nextZ);
    setPan(clamped);
  };

  // Actions: Undo, Locate/Hint, Reset, Export PNG
  const handleUndo = useCallback(() => {
    if (!grid || undoHistory.length === 0) return;
    const lastBatch = undoHistory[undoHistory.length - 1];
    const removeSet = new Set(lastBatch);
    const nextSet = new Set(filledSetRef.current);
    for (const id of lastBatch) nextSet.delete(id);
    fillOrderRef.current = fillOrderRef.current.filter((id) => !removeSet.has(id));
    filledSetRef.current = nextSet;
    setFilledSet(nextSet);
    setUndoHistory((prev) => prev.slice(0, -1));
    scheduleSave(grid, gridStyle, backdrop, false);
    showToast(lastBatch.length > 1 ? `Undid ${lastBatch.length} tiles` : 'Undid', 1100);
  }, [grid, undoHistory, scheduleSave, gridStyle, backdrop, showToast]);

  const handleHint = useCallback(() => {
    if (!grid || isComplete) return;
    const openForActive = (grid.cellsByColor.get(selectedColorRef.current) || []).filter(
      (idx) => !filledSetRef.current.has(idx)
    );
    let targetIdx: number | undefined = openForActive[0];
    if (targetIdx === undefined) {
      for (let i = 0; i < grid.totalCells; i++) {
        if (!filledSetRef.current.has(i)) {
          targetIdx = i;
          const cNum = grid.cells[i];
          selectedColorRef.current = cNum;
          setSelectedColor(cNum);
          break;
        }
      }
    }
    if (targetIdx === undefined) return;
    const col = targetIdx % grid.cols;
    const row = (targetIdx - col) / grid.cols;
    const m = getBoardMetrics();
    if (m) {
      const targetZ = clamp(Math.max(zoomRef.current, 3.4), 2.8, MAX_ZOOM);
      const normX = (col + 0.5) / grid.cols - 0.5;
      const normY = (row + 0.5) / grid.rows - 0.5;
      animateCameraTo(targetZ, -normX * m.baseW * targetZ, -normY * m.baseH * targetZ, 340);
    }
    hintRef.current = { col, row, startMs: performance.now(), durationMs: 1700 };
    ensureAnimLoop();
    showToast(`Located ${formatMosaicCode(grid.cells[targetIdx], codeStyle)}`, 1250);
  }, [grid, isComplete, getBoardMetrics, animateCameraTo, ensureAnimLoop, showToast, codeStyle]);

  const handleReset = useCallback(() => {
    if (!grid) return;
    const empty = new Set<number>();
    filledSetRef.current = empty;
    fillOrderRef.current = [];
    setFilledSet(empty);
    setUndoHistory([]);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    clearMosaicProgress(item.id);
    setConfirmReset(false);
    animateCameraTo(1, 0, 0, 240);
    const first = grid.palette[0]?.num ?? 1;
    selectedColorRef.current = first;
    setSelectedColor(first);
    showToast('Mystery reset', 1300);
  }, [grid, item.id, animateCameraTo, showToast]);

  const handleSavePng = useCallback(() => {
    if (!grid) return;
    const outW = 1080;
    const outH = 1440;
    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const isBlack = backdrop === 'black';
    ctx.fillStyle = isBlack ? '#09090C' : '#FAF7F0';
    ctx.fillRect(0, 0, outW, outH);

    const pad = 36;
    const cs = Math.min((outW - pad * 2) / grid.cols, (outH - pad * 2) / grid.rows);
    const drawW = cs * grid.cols;
    const drawH = cs * grid.rows;
    const ox = (outW - drawW) * 0.5;
    const oy = (outH - drawH) * 0.5;
    const exportLookup = colorLookup || buildMosaicColorLookup(grid.palette);
    const dDx = drawW / Math.max(1, grid.cols - 0.5);
    const dDy = drawH / Math.max(1, grid.rows - 1);
    const isFilledExport = (cellIdx: number) => filledSetRef.current.has(cellIdx);

    ctx.save();
    if (gridStyle === 'diamonds') {
      ctx.beginPath();
      ctx.rect(ox, oy, drawW, drawH);
      ctx.clip();
    }

    if (gridStyle === 'dots') {
      drawConnectedDotSpandrels(
        ctx,
        grid,
        isFilledExport,
        exportLookup,
        ox,
        oy,
        cs,
        cs,
        0,
        grid.rows - 1,
        0,
        grid.cols - 1
      );
    }

    for (let i = 0; i < grid.totalCells; i++) {
      if (!filledSetRef.current.has(i)) continue;
      const c = i % grid.cols;
      const r = (i - c) / grid.cols;
      const hex = exportLookup.hexByNum.get(grid.cells[i]) || '#FFFFFF';
      if (gridStyle === 'dots') {
        drawConnectedDotCell(
          ctx,
          grid,
          isFilledExport,
          c,
          r,
          i,
          ox + c * cs,
          oy + r * cs,
          cs,
          cs,
          hex,
          1
        );
      } else if (gridStyle === 'diamonds') {
        ctx.fillStyle = hex;
        const cx = ox + (c + ((r & 1) === 1 ? 0.5 : 0)) * dDx;
        const cy = oy + r * dDy;
        const hw = dDx * 0.508;
        const hh = dDy * 1.014;
        ctx.beginPath();
        ctx.moveTo(cx, cy - hh);
        ctx.lineTo(cx + hw, cy);
        ctx.lineTo(cx, cy + hh);
        ctx.lineTo(cx - hw, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - hh);
        ctx.lineTo(cx + hw, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx - hw, cy);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = hex;
        // Seamless flush squares so exported PNG reads like crisp pixel art
        ctx.fillRect(ox + c * cs - 0.35, oy + r * cs - 0.35, cs + 0.7, cs + 0.7);
      }
    }

    if (softBlend) {
      drawSoftColorMergeFade(
        ctx,
        grid,
        isFilledExport,
        exportLookup,
        gridStyle,
        ox,
        oy,
        drawW,
        drawH,
        cs,
        cs,
        0,
        grid.rows - 1,
        0,
        grid.cols - 1
      );
    }
    ctx.restore();

    const link = document.createElement('a');
    link.download = isComplete
      ? `${item.secretTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-mosaic.png`
      : `mystery-${item.mysteryNumber}-mosaic.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    showToast('PNG download requested', 1600);
  }, [grid, backdrop, gridStyle, isComplete, item.secretTitle, item.mysteryNumber, showToast, softBlend, colorLookup]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleHint();
      } else if (e.key === '0' && !e.metaKey && !e.ctrlKey) {
        animateCameraTo(1, 0, 0, 240);
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && grid) {
        e.preventDefault();
        const pool = hideDone ? visiblePalette : grid.palette;
        if (pool.length === 0) return;
        const idx = pool.findIndex((s) => s.num === selectedColorRef.current);
        const next = pool[(idx + (e.key === 'ArrowRight' ? 1 : -1) + pool.length) % pool.length];
        if (next) setSelectedColor(next.num);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleHint, animateCameraTo, grid, hideDone, visiblePalette]);

  const timelapseSource: TimelapseSource | null = useMemo(() => {
    if (!grid || !showTimelapse) return null;
    return {
      kind: 'mosaic',
      grid,
      fillOrder: [...fillOrderRef.current],
      gridStyle,
      backdrop,
      softBlend,
      title: isComplete ? item.secretTitle : `Mystery #${String(item.mysteryNumber).padStart(2, '0')}`,
      subtitle: item.category,
      isComplete,
    };
  }, [grid, showTimelapse, gridStyle, backdrop, softBlend, isComplete, item]);

  const overflowItems: StudioOverflowItem[] = [
    {
      id: 'softBlend',
      label: softBlend ? 'Soft Color Fade: On' : 'Soft Color Fade: Off',
      keepOpen: true,
      icon: <Droplets className={`w-4 h-4 ${softBlend ? 'text-[#74C6A3]' : ''}`} />,
      onClick: () => setSoftBlend((b) => !b),
    },
    {
      id: 'backdrop',
      label: backdrop === 'black' ? 'Switch to Paper Grid' : 'Switch to Black Background',
      keepOpen: true,
      icon: backdrop === 'black' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />,
      onClick: () => setBackdrop((b) => (b === 'black' ? 'paper' : 'black')),
    },
    {
      id: 'codes',
      label: codeStyle === 'numbers' ? 'Book Codes (1–9, A–P)' : 'Numeric Codes (1–24)',
      keepOpen: true,
      icon: <Grid3x3 className="w-4 h-4" />,
      onClick: () => setCodeStyle((s) => (s === 'numbers' ? 'book' : 'numbers')),
    },
    {
      id: 'chimes',
      label: soundOn ? 'Mute Chimes' : 'Enable Chimes',
      keepOpen: true,
      icon: soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />,
      onClick: () => setSoundOn((s) => !s),
    },
    {
      id: 'theme',
      label: isDarkMode ? 'Light Studio UI' : 'Dark Studio UI',
      keepOpen: true,
      icon: isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />,
      onClick: onToggleDarkMode,
    },
    ...(filledCount > 0
      ? [
          {
            id: 'reset',
            label: 'Reset Mystery',
            danger: true,
            icon: <RotateCcw className="w-4 h-4" />,
            onClick: () => setConfirmReset(true),
          },
        ]
      : []),
  ];

  const RING_R = 22;
  const RING_CIRC = 2 * Math.PI * RING_R;
  const mysteryLabel = `Mystery #${String(item.mysteryNumber).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] flex flex-col bg-[#161514] dark:bg-[#0D0C0B] text-[#F3F0EA] select-none overflow-hidden">
      {/* Zero-Spoiler Mystery Studio Header */}
      <header hidden={focused} className="pt-[env(safe-area-inset-top)] bg-[#1B1A18]/96 backdrop-blur-md border-b border-white/10 shrink-0 z-20">
        <div className="h-14 sm:h-[60px] px-2.5 sm:px-4 flex items-center justify-between gap-2">
          {/* Left: Back + Spoiler-Free Title + Live Progress */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                if (grid && filledSetRef.current.size > 0) {
                  scheduleSave(grid, gridStyle, backdrop, true);
                }
                onExit();
              }}
              aria-label="Back to Mystery Mosaics"
              className="min-w-[42px] min-h-[42px] rounded-xl border border-white/14 bg-white/6 hover:bg-white/14 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <ComfortButton dark={isDarkMode} puzzle />
            <div className="min-w-0 flex-1 max-w-[260px] sm:max-w-[320px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-display text-sm sm:text-base font-semibold truncate">
                  {isComplete ? item.secretTitle : mysteryLabel}
                </h1>
                {!isComplete && (
                  <span className="text-[11px] font-medium text-[#74C6A3] truncate hidden lg:inline">
                    · {item.category}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="hidden lg:block flex-1 max-w-28 h-1.5 rounded-full bg-white/12 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#74C6A3] transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium text-[#A8A196] tabular-nums whitespace-nowrap">
                  {progressPct}%
                  {totalCells > 0 && (
                    <span className="hidden sm:inline">
                      {' '}
                      · {filledCount.toLocaleString()}/{totalCells.toLocaleString()}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Center: Authentic Pixelcolorist Grid Shape Switcher (Squares · Dots · Diamonds) */}
          <div
            role="group"
            aria-label="Mosaic Tile Shape"
            className="hidden md:flex items-center p-1 rounded-xl bg-white/6 border border-white/10 shrink-0"
          >
            {(
              [
                ['squares', 'Squares', Square],
                ['dots', 'Dots', Circle],
                ['diamonds', 'Diamonds', Diamond],
              ] as Array<[MosaicGridStyle, string, typeof Square]>
            ).map(([styleKey, label, Icon]) => (
              <button
                key={styleKey}
                type="button"
                onClick={() => setGridStyle(styleKey)}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  gridStyle === styleKey
                    ? 'bg-[#F3F0EA] text-[#181715]'
                    : 'text-[#B8B1A6] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Right: Undo, Hint, Timelapse, Zoom, Overflow, Save */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoHistory.length === 0}
              aria-label="Undo"
              title="Undo (Cmd/Ctrl+Z)"
              className="min-w-[42px] min-h-[42px] rounded-xl border border-white/14 bg-white/6 hover:bg-white/14 disabled:opacity-30 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleHint}
              disabled={!grid || isComplete}
              aria-label="Find next tile"
              title="Locate next tile (H)"
              className="min-w-[42px] min-h-[42px] px-2.5 sm:px-3 rounded-xl border border-white/14 bg-white/6 hover:bg-white/14 disabled:opacity-30 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Lightbulb className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Hint</span>
            </button>

            <button
              type="button"
              onClick={e => { e.currentTarget.focus(); setShowTimelapse(true); }}
              disabled={!grid || filledCount < 5}
              aria-label="Watch coloring timelapse"
              title="Watch slow coloring timelapse"
              className="min-w-[42px] min-h-[42px] px-2.5 sm:px-3 rounded-xl border border-white/14 bg-white/6 hover:bg-white/14 disabled:opacity-30 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Film className="w-4 h-4 text-[#74C6A3]" />
              <span className="hidden lg:inline">Timelapse</span>
            </button>

            <div className="hidden xl:flex items-center rounded-xl border border-white/14 bg-white/6 overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  animateCameraTo(zoomRef.current * 0.78, panRef.current.x * 0.78, panRef.current.y * 0.78, 180)
                }
                aria-label="Zoom out"
                className="min-w-[34px] min-h-[42px] flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => animateCameraTo(1, 0, 0, 240)}
                aria-label="Reset zoom"
                className="min-h-[42px] px-2 text-xs font-semibold tabular-nums hover:bg-white/10 cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() =>
                  animateCameraTo(zoomRef.current * 1.32, panRef.current.x * 1.32, panRef.current.y * 1.32, 180)
                }
                aria-label="Zoom in"
                className="min-w-[34px] min-h-[42px] flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <StudioOverflowMenu items={overflowItems} isDarkMode={true} align="right" />

            <button
              type="button"
              onClick={handleSavePng}
              aria-label="Download PNG"
              disabled={!grid || filledCount === 0}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#1E4D3B] hover:bg-[#256049] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-35 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export PNG</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Interactive Mystery Grid Viewport */}
      <main
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUpOrCancel}
        onPointerCancel={onPointerUpOrCancel}
        onWheel={onWheel}
        className="relative flex-1 overflow-hidden touch-none bg-[radial-gradient(circle_at_center,#22201E_0%,#0B0B0D_82%)]"
      >
        {loading && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 text-sm text-[#A8A196]">
            <div className="w-8 h-8 rounded-full border-2 border-[#74C6A3] border-t-transparent animate-spin" />
            <span>Weaving mystery grid…</span>
          </div>
        )}

        {loadError && (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="max-w-sm rounded-2xl border border-red-400/40 bg-[#1E1C1A] p-5 text-center space-y-2">
              <p className="font-semibold text-sm">Could not prepare mystery</p>
              <p className="text-xs text-[#A8A196]">{loadError}</p>
            </div>
          </div>
        )}

        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block pointer-events-none"
        />

        {zoom > 1.1 && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => animateCameraTo(1, 0, 0, 260)}
            className="absolute top-3 right-3 z-20 min-h-[40px] px-3.5 rounded-xl bg-[#22201E]/95 border border-white/18 shadow-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Fit ({Math.round(zoom * 100)}%)</span>
          </button>
        )}

        {toast && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#F3F0EA]/95 text-[#181715] text-xs font-semibold shadow-lg pointer-events-none whitespace-nowrap">
            {toast}
          </div>
        )}
      </main>

      {/* Bottom Palette Dock + Brush/Cluster Tool + Shape Switcher on Mobile */}
      {grid && (
        <footer className="pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2 px-3 sm:px-4 bg-[#1B1A18]/96 backdrop-blur-md border-t border-white/10 shrink-0 z-20">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 pb-2 text-xs">
            <FocusSwitch active={focused} toggle={()=>setFocused(v=>!v)}/>
            <div className="flex items-center gap-2 min-w-0">
              {activeSwatch && !isComplete ? (
                <>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                    style={{ backgroundColor: activeSwatch.hex }}
                  />
                  <span className="font-semibold text-[#F3F0EA] truncate">
                    {formatMosaicCode(activeSwatch.num, codeStyle)} · {activeSwatch.name}
                  </span>
                  <span aria-hidden="true" className="text-[#7A746B]">
                    ·
                  </span>
                  <span className="text-[#A8A196] tabular-nums whitespace-nowrap">
                    {activeStat.done
                      ? 'Completed'
                      : `${activeRemaining.toLocaleString()} left`}
                  </span>
                </>
              ) : (
                <span className="font-semibold text-[#74C6A3] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Mystery Solved: {item.secretTitle}</span>
                </span>
              )}
            </div>

            <div className={focused ? "hidden" : "flex items-center gap-1.5 shrink-0"}>
              {/* Mobile Grid Shape Cycle */}
              <button
                type="button"
                onClick={() =>
                  setGridStyle((s) =>
                    s === 'squares' ? 'dots' : s === 'dots' ? 'diamonds' : 'squares'
                  )
                }
                className="md:hidden min-h-[44px] px-2.5 rounded-lg border border-white/15 bg-white/6 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer capitalize"
              >
                {gridStyle === 'squares' ? (
                  <Square className="w-3 h-3" />
                ) : gridStyle === 'dots' ? (
                  <Circle className="w-3 h-3" />
                ) : (
                  <Diamond className="w-3 h-3" />
                )}
                <span>{gridStyle}</span>
              </button>

              {/* Brush vs Cluster Wand Toggle */}
              {!isComplete && (
                <button
                  type="button"
                  onClick={() => setFillTool((t) => (t === 'brush' ? 'cluster' : 'brush'))}
                  title={
                    fillTool === 'brush'
                      ? 'Brush Mode: tap or drag across tiles (click for Cluster Wand)'
                      : 'Cluster Wand: tap to fill connected matching tiles'
                  }
                  className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    fillTool === 'cluster'
                      ? 'border-[#74C6A3] bg-[#74C6A3]/18 text-[#74C6A3]'
                      : 'border-white/15 bg-white/6 text-[#D6D0C6]'
                  }`}
                >
                  {fillTool === 'cluster' ? (
                    <>
                      <Wand2 className="w-3 h-3" />
                      <span>Cluster</span>
                    </>
                  ) : (
                    <>
                      <Paintbrush className="w-3 h-3" />
                      <span>Tile Brush</span>
                    </>
                  )}
                </button>
              )}

              {!isComplete && !activeStat.done && (
                <button
                  type="button"
                  onClick={handleHint}
                  className="min-h-[44px] px-2.5 rounded-lg border border-white/15 bg-white/6 hover:border-[#74C6A3] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3 h-3 text-[#74C6A3]" />
                  <span>Hint</span>
                </button>
              )}

              {completedColorCount > 0 && completedColorCount < grid.palette.length && (
                <button
                  type="button"
                  onClick={() => setHideDone((v) => !v)}
                  aria-pressed={hideDone}
                  className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    hideDone
                      ? 'border-[#74C6A3] bg-[#74C6A3]/18 text-[#74C6A3]'
                      : 'border-white/15 bg-white/6 text-[#A8A196]'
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
                className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  autoAdvance
                    ? 'border-[#74C6A3] bg-[#74C6A3]/18 text-[#74C6A3]'
                    : 'border-white/15 bg-white/6 text-[#A8A196]'
                }`}
              >
                <FastForward className="w-3 h-3" />
                <span title="Move to the next color when this one is finished">Auto-advance</span>
              </button>
            </div>
          </div>

          {/* Sculpted Circular Paint Wells with Live Completion Rings */}
          <div className="max-w-5xl mx-auto flex items-center gap-1">
            <button type="button" aria-label="Previous colors" className="shrink-0 w-11 h-11 rounded-full bg-white/10 text-xl cursor-pointer"
              onClick={()=>paletteStrip.current?.scrollBy({left:-paletteStrip.current.clientWidth*.8})}>‹</button>
          <div ref={paletteStrip} aria-label="Mosaic colors" role="group" className="min-w-0 flex-1 flex items-center gap-2 overflow-x-auto studio-scroll py-1.5 px-1">
            {visiblePalette.map((sw) => {
              const stat = paletteStats.get(sw.num) || { filled: 0, total: 0, done: false };
              const isSelected = selectedColor === sw.num && !isComplete;
              const ratio = stat.total > 0 ? clamp(stat.filled / stat.total, 0, 1) : 0;
              const dashOffset = RING_CIRC * (1 - ratio);
              const codeLabel = formatMosaicCode(sw.num, codeStyle);

              return (
                <button
                  key={sw.num}
                  aria-pressed={isSelected}
                  aria-label={`${codeLabel} ${sw.name}, ${stat.total - stat.filled} tiles left`}
                  ref={(el) => {
                    if (el) swatchBtnRefs.current.set(sw.num, el);
                    else swatchBtnRefs.current.delete(sw.num);
                  }}
                  type="button"
                  onClick={() => {
                    if (isSelected && !stat.done) handleHint();
                    else setSelectedColor(sw.num);
                  }}
                  title={
                    isSelected && !stat.done
                      ? `Tap again to locate next ${codeLabel} tile`
                      : `${codeLabel} · ${sw.name} (${stat.filled}/${stat.total})`
                  }
                  className={`relative shrink-0 w-[52px] h-[52px] rounded-full flex items-center justify-center transition-transform duration-150 cursor-pointer ${
                    isSelected ? '-translate-y-1 scale-105' : 'hover:scale-105'
                  } ${stat.done ? 'opacity-45' : ''}`}
                >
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
                      className={isSelected ? 'text-[#74C6A3]/30' : 'text-white/15'}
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
                      className={stat.done || isSelected ? 'text-[#74C6A3]' : 'text-[#A8A196]'}
                    />
                  </svg>
                  <span
                    className={`w-[38px] h-[38px] rounded-full flex items-center justify-center border ${
                      isSelected
                        ? 'border-white shadow-[0_0_14px_rgba(255,255,255,0.28)]'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  >
                    <span
                      className="text-[13px] font-bold leading-none tabular-nums"
                      style={{ color: getAccessibleTextColor(sw.hex) }}
                    >
                      {stat.done ? <Check className="w-4 h-4 stroke-[2.75]" /> : (
                        <span className="flex flex-col items-center">
                          {prefs.cvdAids && <span aria-hidden="true" className="text-[10px]">{getCvdSymbol(sw.num)}</span>}
                          {codeLabel}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
            <button type="button" aria-label="More colors" className="shrink-0 w-11 h-11 rounded-full bg-white/10 text-xl cursor-pointer"
              onClick={()=>paletteStrip.current?.scrollBy({left:paletteStrip.current.clientWidth*.8})}>›</button>
          </div>
        </footer>
      )}

      {/* Reset Confirmation Modal */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setConfirmReset(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#1E1C1A] border border-white/14 p-5 shadow-2xl space-y-4"
          >
            <h2 className="font-display text-lg font-semibold">Reset {mysteryLabel}?</h2>
            <p className="text-sm text-[#A8A196]">
              This clears all colored tiles so you can solve this mystery from a blank grid again.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[42px] px-4 rounded-xl border border-white/15 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                Reset Mystery
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grand Mystery Revealed Celebration Modal (Unlocks Secret Title + Original Comparison + Slow Timelapse!) */}
      {showRevealModal && grid && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowRevealModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#1A1917] border border-white/16 p-6 shadow-2xl space-y-4 text-center"
          >
            <FinishRibbon/>
            <p className="text-xs font-semibold tracking-wide text-[#74C6A3] inline-flex items-center gap-1.5 justify-center">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{mysteryLabel} Revealed · {item.category}</span>
            </p>
            <h2 className="font-display text-2xl font-semibold text-white">{item.secretTitle}</h2>

            {/* Toggle between completed Mosaic and Unlocked Original Artwork */}
            <div className="inline-flex items-center p-1 rounded-xl bg-white/8 border border-white/10">
              <button
                type="button"
                onClick={() => setRevealViewMode('mosaic')}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  revealViewMode === 'mosaic' ? 'bg-[#F3F0EA] text-[#181715]' : 'text-[#A8A196]'
                }`}
              >
                Your Mosaic
              </button>
              <button
                type="button"
                onClick={() => setRevealViewMode('original')}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  revealViewMode === 'original' ? 'bg-[#F3F0EA] text-[#181715]' : 'text-[#A8A196]'
                }`}
              >
                Original Illustration
              </button>
            </div>

            <div className="mx-auto w-60 aspect-[3/4] rounded-xl overflow-hidden border border-white/25 shadow-[0_0_26px_rgba(255,255,255,0.16)] bg-[#09090C]">
              {revealViewMode === 'original' ? (
                <img
                  src={item.artImageUrl}
                  alt={item.secretTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={renderMosaicProgressThumb(grid, filledSet, gridStyle, backdrop)}
                  alt={`${item.secretTitle} mosaic`}
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowRevealModal(false);
                  setShowTimelapse(true);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#1E4D3B] hover:bg-[#256049] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>Watch Timelapse</span>
              </button>
              <button
                type="button"
                onClick={handleSavePng}
                className="min-h-[44px] px-4 rounded-xl border border-white/18 bg-white/8 hover:bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRevealModal(false)}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#A8A196] hover:text-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Stage Slow Cinematic Timelapse Modal */}
      <CbnTimelapseModal
        isOpen={showTimelapse}
        source={timelapseSource}
        onClose={() => setShowTimelapse(false)}
      />
    </div>
  );
};
