import { materialStyles } from '../lib/materialStroke';
import { drawPaper, paperOrDefault, paperBackground, papers } from '../lib/paper';
import { capturePaint, restoreFrame, type PaintFrame, type PaintRows } from '../lib/paintHistory';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  CloudRain,
  Download,
  Eye,
  Film,
  Flame,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  PenTool,
  Play,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  CheckCircle2,
  CloudSnow,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  VolumeX,
  Wind,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BrushSettings,
  BrushType,
  FxStroke,
  SavedProject,
  StudioSession,
} from '../types';
import { BRUSH_PRESETS, COLOR_PALETTES } from '../data/palettes';
import {
  findStockPageById,
  getStockPagePreviewUrl,
} from '../data/stockPages';
import {
  createBrushEngineState,
  floodFillRegion,
  renderBrushSegment,
  renderBufferedBrushSegment,
  resetBrushStrokeState,
  sampleCanvasColor,
  type StrokePoint,
} from '../lib/brushEngine';
import {
  buildLineArtBarrierMask,
  selectRegion,
  bridgeHairlines,
  type ColorLockRegion,
  getPooledStrokeBuffer,
  getStrokeCompositeOp,
  shouldBufferStroke,
  type LineArtBarrierCache,
} from '../lib/brushStrokeBuffer';
import {
  appendFxStrokeSegment,
  cloneFxStrokes,
  createFxRecorderState,
  createFxStroke,
  eraseFxStrokesAtSegment,
  isAnimatedFxBrush,
  parseFxStrokes,
  renderAnimatedFxLayer,
  serializeFxStrokes,
  type FxRecorderState,
} from '../lib/animatedFx';
import {
  loadFavoriteBrushes,
  resetFavoriteBrushes,
  toggleFavoriteBrush,
} from '../lib/brushFavorites';
import {
  exportAnimatedLoopVideo,
  exportTimelapseVideo,
  getSupportedVideoMimeType,
} from '../lib/videoExporter';
import { renderRasterLineArtToOverlay } from '../lib/lineArtConverter';
import {
  generateSafeProjectId,
  loadLocalProjectHistory,
  commitStudioProject,
  uploadCommittedProject,
  type SaveProjectInput,
} from '../lib/storage';
import {
  createEmptyHistoryStack,
  extractPersistedHistoryWindow,
  hydrateHistoryStack,
  MAX_IN_MEMORY_HISTORY,
  MAX_PERSISTED_REDO,
  MAX_PERSISTED_UNDO,
  pushToHistoryStack,
  stepRedoInStack,
  stepUndoInStack,
  type HistoryStackState,
} from '../lib/historyStack';
import {
  clampPanToViewport,
  computeFocalZoomPan,
  mapClientPointToRotatedCanvas,
  MAX_STUDIO_ZOOM,
  MIN_STUDIO_ZOOM,
  normalizeAngleDeg,
  shortestAngleDeltaDeg,
  snapAngleNearCardinals,
} from '../lib/canvasTransform';
import { buildAutoShadeStrip } from '../lib/colorHarmonies';
import { BRUSH_ICONS } from './brushIcons';
import { BrushLibraryDrawer } from './BrushLibraryDrawer';
import { ShortcutsModal, useShortcutsModalHotkey } from './ShortcutsModal';
import { StudioOverflowMenu, type StudioOverflowItem } from './StudioOverflowMenu';
import { getScratchBadgeProps, isScratchSession } from '../lib/scratchMode';
import { describeHexColor, useAccessibilityPrefs } from '../lib/accessibility';
import { AMBIENT_SOUNDSCAPES, useAmbientAudio } from '../lib/ambientAudio';
import { MiniNavigator } from './MiniNavigator';
import { FinishKeepsakeModal } from './FinishKeepsakeModal';
import { HexField, PinnedColors } from './StudioColors';
import { GuideControls, PerspectiveGrid, projectPoint, type Guide } from './PerspectiveGrid';
import { fadeCompanion, applyMagicRegionFill, type MagicFillMode } from '../lib/magicFills';
import {
  AMBIENT_MOODS,
  renderAmbientOverlayFrame,
  type AmbientMoodId,
} from '../lib/ambientOverlays';
import {
  KEEPSAKE_PRESETS,
  LINE_TINT_OPTIONS,
  renderKeepsakeComposite,
  shareOrDownloadBlob,
  type KeepsakePresetId,
  type LineTintId,
} from '../lib/keepsakeFinish';

interface ColoringStudioProps {
  session: StudioSession;
  user: User | null;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  leaveStudio?: React.MutableRefObject<null | (() => Promise<boolean>)>;
  onExit: () => void;
  onCloudSettled: () => Promise<void>;
  onProjectSaved: (project: SavedProject) => void;
}

interface HistoryEntry {
  imageData: PaintFrame;
  dataUrl?: string;
  fxStrokes: FxStroke[];
}

const fillModes = [
  { id: 'solid', label: 'Solid' },
  { id: 'pillow', label: 'Pillow 3D' },
  { id: 'fade', label: 'Fade (Drag)' },
  { id: 'metallic', label: 'Metallic' },
  { id: 'glitter', label: 'Glitter' },
] as const;
const CANVAS_W = 900;
const CANVAS_H = 1200;
const CLOUD_AUTOSAVE_DEBOUNCE_MS = 1800;
const TITLE_AUTOSAVE_DEBOUNCE_MS = 650;
const CORE_TOOL_IDS: BrushType[] = ['blender', 'fill', 'eraser', 'eyedropper'];

function isColorVeryDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 55;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// WebKit drawImage rounds translucent PNG pigment differently on each reopen.
// Decode native-size RGBA checkpoints directly, retaining legacy scaled imports.
async function restorePaint(ctx: CanvasRenderingContext2D, url: string) {
  const prefix = 'data:image/png;base64,';
  if (url.startsWith(prefix)) {
    if (url.length > 16 * 1024 * 1024) throw new Error('Paint exceeds checkpoint size');
    const bytes = Uint8Array.from(atob(url.slice(prefix.length)), c => c.charCodeAt(0));
    const header = new DataView(bytes.buffer);
    if (header.getUint32(16) === CANVAS_W && header.getUint32(20) === CANVAS_H &&
        bytes[24] === 8 && bytes[25] === 6) {
      const { decode } = await import('fast-png');
      const png = decode(bytes, { checkCrc: true });
      ctx.putImageData(new ImageData(new Uint8ClampedArray(png.data), CANVAS_W, CANVAS_H), 0, 0);
      return;
    }
  }
  const image = await loadHtmlImage(url);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.drawImage(image, 0, 0, CANVAS_W, CANVAS_H);
}

function clampZoom(z: number): number {
  return Math.max(MIN_STUDIO_ZOOM, Math.min(MAX_STUDIO_ZOOM, Math.round(z * 100) / 100));
}

export const ColoringStudio: React.FC<ColoringStudioProps> = ({
  session,
  user,
  isDarkMode,
  onToggleDarkMode,
  onExit, leaveStudio,
  onProjectSaved,
  onCloudSettled,
}) => {
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokePreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lineArtCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const barrierCacheRef = useRef<LineArtBarrierCache | null>(null);
  const bridgedRef = useRef<LineArtBarrierCache | null>(null);
  const [bridgeGaps, setBridgeGaps] = useState(false);
  const bufferedActiveRef = useRef<boolean>(false);
  const lastDrawBrushRef = useRef<BrushType>('marker');
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const paperContainerRef = useRef<HTMLDivElement | null>(null);
  const encodeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineStateRef = useRef(createBrushEngineState());

  // Animated Light FX vector layer state
  const fxStrokesRef = useRef<FxStroke[]>([]);
  const activeFxStrokeRef = useRef<FxStroke | null>(null);
  const fxRecorderRef = useRef<FxRecorderState>(createFxRecorderState());
  const fxTimeSecRef = useRef<number>(0.65);
  const [hasAnimatedFx, setHasAnimatedFx] = useState(false);
  const [fxPlaying, setFxPlaying] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return true;
  });

  // Undo / Redo unified (Paint + Animated FX) history stack
  const historyStackRef = useRef<HistoryStackState<HistoryEntry>>(
    createEmptyHistoryStack<HistoryEntry>()
  );
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [minimapVersion, setMinimapVersion] = useState(0);

  // Studio project metadata & autosave synchronization refs
  const projectIdRef = useRef<string | undefined>(session.projectId);
  const createdAtMsRef = useRef<number>(Date.now());
  const titleRef = useRef<string>(session.title);
  const userRef = useRef<User | null>(user);
  const sessionRef = useRef<StudioSession>(session);
  const onProjectSavedRef = useRef(onProjectSaved);
  const hasUserEditedRef = useRef<boolean>(Boolean(session.projectId));
  const localSaveChainRef = useRef<Promise<void>>(Promise.resolve());
  const cloudSyncTimerRef = useRef<number | null>(null);
  const titleAutosaveTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const pendingCloudPayloadRef = useRef<SavedProject | null>(null);

  const [title, setTitle] = useState(session.title);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string>('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [guide, setGuide] = useState<Guide>({visible:false, horizon:45, snap:'off'});
  const guideStart = useRef({x:0, y:0});
  const [fadeEnd, setFadeEnd] = useState<string>();
  const [magicFillMode, setMagicFillMode] = useState<MagicFillMode>('solid');
  const [fadeDragGuide, setFadeDragGuide] = useState<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } | null>(null);
  const fadeDragRef = useRef<{
    region: ColorLockRegion;
    pointerId: number;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } | null>(null);
  const [ambientMood, setAmbientMood] = useState<AmbientMoodId>('none');
  const [showMoodPopover, setShowMoodPopover] = useState(false);
  useEffect(() => {
    if (!showMoodPopover) return;
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setShowMoodPopover(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showMoodPopover]);
  const [showKeepsakeModal, setShowKeepsakeModal] = useState(false);
  const [keepsakePreset, setKeepsakePreset] = useState<KeepsakePresetId>('hearth-cardstock');
  const [keepsakeLineTint, setKeepsakeLineTint] = useState<LineTintId>('ink');
  const [keepsakeSignature, setKeepsakeSignature] = useState('');
  const [timelapseFrames, setTimelapseFrames] = useState<string[]>([]);
  const timelapseFramesRef = useRef<string[]>([]);
  const timelapseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timelapseIdleHandleRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timelapseIdleHandleRef.current !== null) {
        const win = window as Window & { cancelIdleCallback?: (id: number) => void };
        if (typeof win.cancelIdleCallback === 'function') {
          win.cancelIdleCallback(timelapseIdleHandleRef.current);
        } else {
          window.clearTimeout(timelapseIdleHandleRef.current);
        }
        timelapseIdleHandleRef.current = null;
      }
    };
  }, []);
  const [showBrushLibrary, setShowBrushLibrary] = useState(false);

  userRef.current = user;
  sessionRef.current = session;
  onProjectSavedRef.current = onProjectSaved;

  // Favorites Rail & Brush / Color state
  const [favoriteBrushes, setFavoriteBrushes] = useState<BrushType[]>(() =>
    loadFavoriteBrushes()
  );
  const [brush, setBrush] = useState<BrushSettings>(() => {
    let penStyle: BrushSettings['penStyle'] = 'fine';
    let oilStyle: BrushSettings['oilStyle'] = 'classic';
    const styles: NonNullable<BrushSettings['styles']> = {};
    let inkLoad = 50;
    try {
      for (const type of Object.keys(materialStyles) as BrushSettings['type'][]) {
        const index = Number(localStorage.getItem('hh_style_' + type));
        if (materialStyles[type]?.[index]) styles[type] = index;
      }
      const oil = localStorage.getItem('hh_oil_style');
      if (oil === 'impasto' || oil === 'glaze') oilStyle = oil;
      const nib = localStorage.getItem('hh_pen_style');
      if (nib === 'dip' || nib === 'brush') penStyle = nib;
      const value = Number(localStorage.getItem('hh_ink_load') ?? 50);
      if (Number.isInteger(value) && value >= 0 && value <= 100) inkLoad = value;
    } catch {}
    return {
      styles,
      oilStyle,
      penStyle,
      inkLoad,
      type: 'marker',
      size: 28,
      opacity: 0.44,
      flow: 0.72,
      blendStrength: 0.65,
      color: '#9E2A3B',
      pressureSensitivity: true,
    };
  });
  useEffect(() => {
    if (brush.type === 'oil') {
      try { localStorage.setItem('hh_oil_style', brush.oilStyle ?? 'classic'); } catch {}
    }
    if (brush.type !== 'pen') return;
    try {
      localStorage.setItem('hh_pen_style', brush.penStyle ?? 'fine');
      localStorage.setItem('hh_ink_load', String(brush.inkLoad ?? 50));
    } catch {}
  }, [brush.type, brush.penStyle, brush.inkLoad, brush.oilStyle]);
  const [activePaletteId, setActivePaletteId] = useState(COLOR_PALETTES[0].id);
  const [shadeAnchorColor, setShadeAnchorColor] = useState<string>('#9E2A3B');
  const [recentColors, setRecentColors] = useState<string[]>([
    '#9E2A3B',
    '#234E3C',
    '#D9A043',
    '#9C5E36',
    '#EAB6B9',
    '#87A7BE',
  ]);
  const [showPaletteDrawer, setShowPaletteDrawer] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  useEffect(() => {
    let wasWide = window.innerWidth >= 1024;
    const onResize = () => {
      const isWide = window.innerWidth >= 1024;
      if (wasWide && !isWide) setShowPaletteDrawer(false);
      wasWide = isWide;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const brushMemoryRef = useRef<Partial<Record<BrushType, { size: number; opacity: number; flow: number; bloomAmount?: number }>>>({});
  const lastRevision = useRef(session.localRevision ?? '');
  const saveSequence = useRef(0);
  const failedSave = useRef(false);
  const cloudChain = useRef(Promise.resolve());
  const [saveFailed, setSaveFailed] = useState(false);
  const pressureLabelRef = useRef<HTMLParagraphElement | null>(null);
  const autoPencilNotifiedRef = useRef(false);
  const [focusMode, setFocusMode] = useState(false);

  // iPad & Apple Pencil Ergonomics
  const [applePencilOnly, setApplePencilOnly] = useState<boolean>(() => {
    try { return window.localStorage.getItem('hh_pencil_only') === '1'; } catch { return false; }
  });
  useEffect(() => {
    try { window.localStorage.setItem('hh_pencil_only', applePencilOnly ? '1' : '0'); } catch {}
  }, [applePencilOnly]);
  const [paper, setPaper] = useState(() => paperOrDefault(session.paper));
  const paperRef = useRef(paper);
  const surfaceStyle = useMemo(() => paperBackground(paper), [paper]);
  const { prefs: a11yPrefs } = useAccessibilityPrefs();
  const [showShortcuts, setShowShortcuts] = useState(false);
  useShortcutsModalHotkey(showShortcuts, setShowShortcuts);
  const { mode: ambientAudioMode, cycleMode: cycleAmbientAudio } = useAmbientAudio();
  const [showRefPip, setShowRefPip] = useState(false);
  const [refPipOpacity, setRefPipOpacity] = useState<number>(1);
  const [refPipPos, setRefPipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const refPipDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const refPreviewUrl = useMemo(() => {
    if (session.sourceType === 'stock' && session.stockPageId) {
      const stock = findStockPageById(session.stockPageId, session.stockAsset);
      return stock ? getStockPagePreviewUrl(stock) : '';
    }
    return session.customLineArtDataUrl || '';
  }, [session.sourceType, session.stockPageId, session.stockAsset, session.customLineArtDataUrl]);
  const hasLines = session.sourceType !== 'blank';
  const [lockPreference, setLockPreference] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hh_stay_in_lines') === 'true';
    } catch {
      return false;
    }
  });
  const [fxFreehand, setFxFreehand] = useState(false);
  const stayInLines = hasLines && lockPreference && !(fxFreehand && isAnimatedFxBrush(brush.type));
  const toggleLock = useCallback(() => {
    if (!hasLines) return;
    if (isAnimatedFxBrush(brush.type) && lockPreference) {
      setFxFreehand(value => !value);
      return;
    }
    setLockPreference(!lockPreference);
    try {
      localStorage.setItem('hh_stay_in_lines', String(!lockPreference));
    } catch {}
  }, [hasLines, lockPreference, brush.type]);
  const [recentBrushes, setRecentBrushes] = useState<BrushType[]>(() => {
    try {
      const raw = localStorage.getItem('hh_recent_brushes');
      const parsed = raw ? (JSON.parse(raw) as BrushType[]) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
    } catch {
      return [];
    }
  });
  const [hoverRing, setHoverRing] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });
  const [livePressure, setLivePressure] = useState<number>(0);

  // Viewport Zoom (up to 1200%), Pan & Free Two-Finger Rotation state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const rotationRef = useRef(0);
  zoomRef.current = zoom;
  panRef.current = pan;
  rotationRef.current = rotation;

  // Fresh refs for native non-passive touch & gesture listeners
  const applePencilOnlyRef = useRef(applePencilOnly);
  const brushRef = useRef(brush);
  const pageLoadingRef = useRef(pageLoading);
  applePencilOnlyRef.current = applePencilOnly;
  brushRef.current = brush;
  pageLoadingRef.current = pageLoading;

  const drawingPointerIdRef = useRef<number | null>(null);
  const lastStrokePointRef = useRef<StrokePoint | null>(null);
  const strokeStartMetaRef = useRef<{
    pointerType: string;
    startClientX: number;
    startClientY: number;
    maxClientDrag: number;
    startTime: number;
  } | null>(null);
  const recentShortTouchDotsRef = useRef<Array<{ time: number; historyIndex: number }>>([]);

  const isMultiTouchActiveRef = useRef(false);
  const multiTouchCooldownUntilRef = useRef(0);
  const touchGestureRef = useRef<{
    rawStartDist: number;
    zoomAnchorDist: number;
    zoomUnlocked: boolean;
    startZoom: number;
    midX: number;
    midY: number;
    focalRelX: number;
    focalRelY: number;
    startPanX: number;
    startPanY: number;
    angleRad: number;
    startRotation: number;
    rotUnlocked: boolean;
    rotUnlockOffsetDeg: number;
  } | null>(null);
  const singleTouchRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startTime: number;
    moved: boolean;
    isPanning: boolean;
  } | null>(null);
  const lastSingleTapRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const multiTapRef = useRef<{
    maxFingers: number;
    startTime: number;
    moved: boolean;
  } | null>(null);

  // Export Modal State (Still HD Photo + Looping Animated Video)
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>('png');
  const [exportScale, setExportScale] = useState<2 | 3>(2);
  const [exporting, setExporting] = useState(false);

  const videoSupported = useMemo(() => Boolean(getSupportedVideoMimeType()), []);

  const activePreset = useMemo(
    () => BRUSH_PRESETS.find((b) => b.id === brush.type) || BRUSH_PRESETS[0],
    [brush.type]
  );

  const styles = materialStyles[brush.type];
  const activePalette = useMemo(
    () => COLOR_PALETTES.find((p) => p.id === activePaletteId) || COLOR_PALETTES[0],
    [activePaletteId]
  );

  const autoShadeStrip = useMemo(
    () => buildAutoShadeStrip(shadeAnchorColor),
    [shadeAnchorColor]
  );

  // Visible brushes in the Compact Favorites Rail (if active brush isn't pinned or a core tool, show it cleanly at top)
  const railFavoritePresets = useMemo(() => {
    const pinned = favoriteBrushes
      .map((id) => BRUSH_PRESETS.find((b) => b.id === id))
      .filter((b): b is (typeof BRUSH_PRESETS)[number] => Boolean(b));
    const isCoreTool = CORE_TOOL_IDS.includes(brush.type);
    const alreadyInPinned = pinned.some((p) => p.id === brush.type);
    if (!isCoreTool && !alreadyInPinned) {
      return [activePreset, ...pinned];
    }
    return pinned;
  }, [activePreset, brush.type, favoriteBrushes]);

  const coreToolPresets = useMemo(
    () =>
      CORE_TOOL_IDS.map((id) => BRUSH_PRESETS.find((b) => b.id === id)).filter(
        (b): b is (typeof BRUSH_PRESETS)[number] => Boolean(b)
      ),
    []
  );

  const ambientMoodRef = useRef<AmbientMoodId>('none');
  ambientMoodRef.current = ambientMood;

  // Render the dedicated Animated FX + 60fps Ambient Overlay canvas at a specific time
  const drawFxCanvasNow = useCallback((timeSec: number) => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    const committed = fxStrokesRef.current;
    const live = activeFxStrokeRef.current;
    const mood = ambientMoodRef.current;
    if (committed.length === 0 && !live && mood === 'none') return;
    if (committed.length > 0) {
      renderAnimatedFxLayer(ctx, committed, timeSec, 1);
    }
    if (live && live.nodes.length > 0) {
      renderAnimatedFxLayer(ctx, [live], timeSec, 1);
    }
    if (mood !== 'none') {
      renderAmbientOverlayFrame(ctx, mood, CANVAS_W, CANVAS_H, timeSec, 0.9);
    }
  }, []);

  // Continuous 60fps Animated Light FX + Ambient loop (pauses when idle, hidden, or Brush Studio open)
  useEffect(() => {
    const needsLoop = hasAnimatedFx || ambientMood !== 'none';
    if (!needsLoop || !fxPlaying || showBrushLibrary) {
      drawFxCanvasNow(fxTimeSecRef.current);
      return;
    }

    let rafId = 0;
    let lastMs = performance.now();

    const tick = (nowMs: number) => {
      if (document.hidden) {
        lastMs = nowMs;
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const elapsed = nowMs - lastMs;
      if (elapsed >= 15.5) {
        const dt = Math.min(0.08, Math.max(0, elapsed / 1000));
        lastMs = nowMs;
        fxTimeSecRef.current += dt;
        drawFxCanvasNow(fxTimeSecRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [ambientMood, drawFxCanvasNow, fxPlaying, hasAnimatedFx, showBrushLibrary]);

  const showSaveFeedback = useCallback((message: string, durationMs = 1800) => {
    setSaveNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSaveNotice('');
      noticeTimerRef.current = null;
    }, durationMs);
  }, []);

  const getEncodeCanvas = useCallback((): HTMLCanvasElement => {
    if (!encodeCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = CANVAS_W;
      c.height = CANVAS_H;
      encodeCanvasRef.current = c;
    }
    return encodeCanvasRef.current;
  }, []);

  const ensureEntryDataUrl = useCallback(
    (entry: HistoryEntry): string => {
      if (entry.dataUrl) return entry.dataUrl;
      const c = getEncodeCanvas();
      const ctx = c.getContext('2d');
      if (!ctx) return '';
      restoreFrame(ctx, entry.imageData);
      const url = c.toDataURL('image/png');
      entry.dataUrl = url;
      return url;
    },
    [getEncodeCanvas]
  );

  const decodeSnapshotToEntry = useCallback(
    async (dataUrl: string, fxJson?: string, previous?: PaintFrame): Promise<HistoryEntry | null> => {
      if (!dataUrl) return null;
      try {
        const c = getEncodeCanvas();
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        await restorePaint(ctx, dataUrl);
        return {
          imageData: capturePaint(ctx, previous),
          dataUrl,
          fxStrokes: parseFxStrokes(fxJson),
        };
      } catch {
        return null;
      }
    },
    [getEncodeCanvas]
  );

  const buildFastThumbnailDataUrl = useCallback((): Promise<string> => {
    if (!thumbCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 420;
      c.height = 560;
      thumbCanvasRef.current = c;
    }
    const out = thumbCanvasRef.current;
    const ctx = out.getContext('2d');
    if (!ctx) throw Error('Thumbnail unavailable');
    drawPaper(ctx, paperRef.current, out.width, out.height);
    if (paintCanvasRef.current) {
      ctx.drawImage(paintCanvasRef.current, 0, 0, out.width, out.height);
    }
    if (fxStrokesRef.current.length > 0) {
      renderAnimatedFxLayer(
        ctx,
        fxStrokesRef.current,
        fxTimeSecRef.current,
        out.width / CANVAS_W
      );
    }
    if (lineArtCanvasRef.current) {
      ctx.drawImage(lineArtCanvasRef.current, 0, 0, out.width, out.height);
    }
    // toBlob snapshots the canvas at invocation, before another save can draw.
    return new Promise<string>((resolve) => {
      out.toBlob(blob => {
        if (!blob) return resolve('');
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      }, 'image/jpeg', 0.8);
    });
  }, []);

  const flushPendingCloudSync = useCallback((): Promise<void> => {
    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    const latestPayload = pendingCloudPayloadRef.current;
    const activeUser = userRef.current;
    if (!latestPayload || !activeUser || !activeUser.emailVerified) return Promise.resolve();
    pendingCloudPayloadRef.current = null;

    cloudChain.current = cloudChain.current.then(async () => {
      if (activeUser.uid !== userRef.current?.uid) return;
      const uploaded=await uploadCommittedProject(latestPayload, activeUser);
      await onCloudSettled();
      if(lastRevision.current===latestPayload.localRevision) {
        showSaveFeedback(uploaded ? 'Saved to Cloud' : 'Saved on device · check gallery for copies');
      }
    }).catch(err => console.warn('Cloud copy pending:', err));
    return cloudChain.current;
  }, [onCloudSettled,showSaveFeedback]);

  const captureProject = useCallback(() => {
    const paintCanvas = paintCanvasRef.current;
    if (!paintCanvas) throw new Error('Painting unavailable');
    if (!projectIdRef.current) {
      projectIdRef.current = generateSafeProjectId();
    }
    hasUserEditedRef.current = true;

    const targetId = projectIdRef.current;
    const currentSession = sessionRef.current;
    const currentTitle = titleRef.current.trim() || 'Untitled Sketch';

    const historyWindow = extractPersistedHistoryWindow(
      historyStackRef.current,
      MAX_PERSISTED_UNDO,
      MAX_PERSISTED_REDO
    );

    const paintLayerDataUrl = historyWindow.currentEntry?.dataUrl
      ? historyWindow.currentEntry.dataUrl
      : paintCanvas.toDataURL('image/png');
    if (!paintLayerDataUrl || paintLayerDataUrl === 'data:,') throw new Error('Paint encoding failed');
    if (historyWindow.currentEntry && !historyWindow.currentEntry.dataUrl) {
      historyWindow.currentEntry.dataUrl = paintLayerDataUrl;
    }

    const undoSnapshots: string[] = [];
    const undoFxSnapshots: string[] = [];
    for (const entry of historyWindow.undoEntries) {
      const url = ensureEntryDataUrl(entry);
      if (!url || url === 'data:,') throw new Error('History encoding failed');
      undoSnapshots.push(url);
      undoFxSnapshots.push(serializeFxStrokes(entry.fxStrokes));
    }

    const redoSnapshots: string[] = [];
    const redoFxSnapshots: string[] = [];
    for (const entry of historyWindow.redoEntries) {
      const url = ensureEntryDataUrl(entry);
      if (!url || url === 'data:,') throw new Error('History encoding failed');
      redoSnapshots.push(url);
      redoFxSnapshots.push(serializeFxStrokes(entry.fxStrokes));
    }

    const fxLayerJson = serializeFxStrokes(fxStrokesRef.current);
    const thumbnail = buildFastThumbnailDataUrl();

    const payload: SaveProjectInput = {
      id: targetId,
      title: currentTitle,
      paper: paperRef.current,
      category: currentSession.category,
      sourceType: currentSession.sourceType,
      stockPageId: currentSession.stockPageId,
      stockAsset: currentSession.stockAsset,
      lineStyle: currentSession.lineStyle,
      thumbnailDataUrl: '',
      paintLayerDataUrl,
      customLineArtDataUrl: currentSession.customLineArtDataUrl,
      fxLayerJson,
    };

    return { payload, thumbnail, history: { undoSnapshots, redoSnapshots, undoFxSnapshots, redoFxSnapshots } };
  }, [buildFastThumbnailDataUrl, ensureEntryDataUrl]);

  const persistCurrentState = useCallback(
    ({ syncCloudNow = false, showToast = true, isManual = false } = {}) => {
      if (pageLoadingRef.current) return Promise.resolve();
      if (isScratchSession()) {
        if (isManual) showSaveFeedback('Practice only · not saved');
        return Promise.resolve();
      }
      const sequence = ++saveSequence.current;
      const activeUser = userRef.current;
      const created = createdAtMsRef.current;
      setSaveFailed(false);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      setSaveNotice('Saving…');
      if (isManual) setSaving(true);
      if (cloudSyncTimerRef.current !== null) window.clearTimeout(cloudSyncTimerRef.current);
      pendingCloudPayloadRef.current = null;
      const fail = (error: unknown) => {
        console.error('Local save failed:', error);
        if (sequence === saveSequence.current) {
          failedSave.current = true;
          setSaveNotice('');
          setSaveFailed(true);
        }
      };
      // Capture before yielding so another gesture cannot change this revision.
      try {
        const { payload, thumbnail, history } = captureProject();
        localSaveChainRef.current = localSaveChainRef.current.then(async () => {
          payload.thumbnailDataUrl = await thumbnail;
          payload.id = projectIdRef.current;
          const saved = await commitStudioProject(payload, activeUser, created, history, lastRevision.current);
          lastRevision.current = saved.localRevision!;
          projectIdRef.current = saved.id;
          if (sequence !== saveSequence.current) return;
          failedSave.current = false;
          onProjectSavedRef.current(saved);
          if (saved.recovered) showSaveFeedback('Saved as a device copy');
          else if (activeUser?.emailVerified) showSaveFeedback('Saved to Device · cloud pending');
          else if (showToast) showSaveFeedback(isManual ? 'Saved to Device' : 'Autosaved');
          else setSaveNotice('');
          if (activeUser?.emailVerified && !saved.recovered) {
            pendingCloudPayloadRef.current = saved;
            if (syncCloudNow) void flushPendingCloudSync();
            else cloudSyncTimerRef.current = window.setTimeout(flushPendingCloudSync, CLOUD_AUTOSAVE_DEBOUNCE_MS);
          }
        }).catch(fail).finally(() => {
          if (isManual) setSaving(false);
        });
      } catch (error) {
        fail(error);
        if (isManual) setSaving(false);
      }
      return localSaveChainRef.current;
    }, [captureProject, flushPendingCloudSync, showSaveFeedback]
  );

  const syncHistoryFlags = useCallback(() => {
    const { entries, index } = historyStackRef.current;
    setCanUndo(index > 0);
    setCanRedo(index >= 0 && index < entries.length - 1);
  }, []);

  const pushHistorySnapshot = useCallback(
    (autosave = true, rows?: PaintRows) => {
      const canvas = paintCanvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;

      const {entries, index} = historyStackRef.current;
      const entry: HistoryEntry = {
        imageData: capturePaint(ctx, entries[index]?.imageData, rows),
        fxStrokes: cloneFxStrokes(fxStrokesRef.current),
      };
      historyStackRef.current = pushToHistoryStack(
        historyStackRef.current,
        entry,
        MAX_IN_MEMORY_HISTORY
      );
      syncHistoryFlags();
      setMinimapVersion((v) => v + 1);

      // Fast GPU blit into reused offscreen canvas + idle-deferred JPEG encode (0ms main-thread stall on 120Hz Pencil)
      try {
        if (!timelapseCanvasRef.current) {
          const off = document.createElement('canvas');
          off.width = 360;
          off.height = 480;
          timelapseCanvasRef.current = off;
        }
        const tlC = timelapseCanvasRef.current;
        const tlCtx = tlC.getContext('2d');
        if (tlCtx) {
          drawPaper(tlCtx, paperRef.current, 360, 480);
          tlCtx.drawImage(canvas, 0, 0, 360, 480);
          if (fxCanvasRef.current) tlCtx.drawImage(fxCanvasRef.current, 0, 0, 360, 480);
          if (lineArtCanvasRef.current) tlCtx.drawImage(lineArtCanvasRef.current, 0, 0, 360, 480);

          const win = window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
            cancelIdleCallback?: (id: number) => void;
          };
          if (timelapseIdleHandleRef.current !== null) {
            if (typeof win.cancelIdleCallback === 'function') {
              win.cancelIdleCallback(timelapseIdleHandleRef.current);
            } else {
              window.clearTimeout(timelapseIdleHandleRef.current);
            }
          }
          const encodeFrame = () => {
            timelapseIdleHandleRef.current = null;
            try {
              const dataUrl = tlC.toDataURL('image/jpeg', 0.68);
              const nextFrames = [...timelapseFramesRef.current, dataUrl];
              if (nextFrames.length > 120) {
                const thinned = [nextFrames[0]];
                for (let i = 1; i < nextFrames.length - 1; i += 2) thinned.push(nextFrames[i]);
                thinned.push(nextFrames[nextFrames.length - 1]);
                timelapseFramesRef.current = thinned;
              } else {
                timelapseFramesRef.current = nextFrames;
              }
              setTimelapseFrames(timelapseFramesRef.current);
            } catch {
              // Ignore deferred timelapse encode error
            }
          };
          timelapseIdleHandleRef.current =
            typeof win.requestIdleCallback === 'function'
              ? win.requestIdleCallback(encodeFrame, { timeout: 250 })
              : window.setTimeout(encodeFrame, 0);
        }
      } catch {
        // Ignore timelapse capture error
      }

      if (autosave) void persistCurrentState({ showToast: false });
    },
    [persistCurrentState, syncHistoryFlags]
  );

  const applyHistoryEntry = useCallback(
    (entry: HistoryEntry, previous?: PaintFrame) => {
      const canvas = paintCanvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;
      restoreFrame(ctx, entry.imageData, previous);
      fxStrokesRef.current = cloneFxStrokes(entry.fxStrokes);
      activeFxStrokeRef.current = null;
      setHasAnimatedFx(fxStrokesRef.current.length > 0);
      drawFxCanvasNow(fxTimeSecRef.current);
      setMinimapVersion((v) => v + 1);
    },
    [drawFxCanvasNow]
  );

  const handleUndo = useCallback(() => {
    const nextState = stepUndoInStack(historyStackRef.current);
    if (nextState.index === historyStackRef.current.index) return;
    // During an active stroke the live canvas may differ from its history entry.
    const previous = drawingPointerIdRef.current === null
      ? nextState.entries[historyStackRef.current.index]?.imageData : undefined;
    historyStackRef.current = nextState;
    applyHistoryEntry(nextState.entries[nextState.index], previous);
    syncHistoryFlags();
    showSaveFeedback('Undid', 1100);
    void persistCurrentState({ showToast: false });
  }, [applyHistoryEntry, persistCurrentState, showSaveFeedback, syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    const nextState = stepRedoInStack(historyStackRef.current);
    if (nextState.index === historyStackRef.current.index) return;
    // During an active stroke the live canvas may differ from its history entry.
    const previous = drawingPointerIdRef.current === null
      ? nextState.entries[historyStackRef.current.index]?.imageData : undefined;
    historyStackRef.current = nextState;
    applyHistoryEntry(nextState.entries[nextState.index], previous);
    syncHistoryFlags();
    showSaveFeedback('Redid', 1100);
    void persistCurrentState({ showToast: false });
  }, [applyHistoryEntry, persistCurrentState, showSaveFeedback, syncHistoryFlags]);

  // Keyboard shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, Escape closes drawer/focus)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (e.key === 'Escape') {
        if (showBrushLibrary) setShowBrushLibrary(false);
        else setFocusMode(false);
        return;
      }
      if (isInput || target?.tagName === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'e') {
        e.preventDefault();
        if (brush.type === 'eraser') selectBrushType(lastDrawBrushRef.current);
        else selectBrushType('eraser');
      } else if (hasLines && k === 'l') {
        e.preventDefault();
        toggleLock();
      } else if (k === 'b') {
        e.preventDefault();
        selectBrushType(lastDrawBrushRef.current);
      } else if (e.key === '[') {
        e.preventDefault();
        setBrush((prev) => ({ ...prev, size: Math.max(2, prev.size - 4) }));
      } else if (e.key === ']') {
        e.preventDefault();
        setBrush((prev) => ({ ...prev, size: Math.min(120, prev.size + 4) }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, showBrushLibrary, brush.type, hasLines, toggleLock]);

  const clampPan = useCallback(
    (rawPan: { x: number; y: number }, targetZoom: number, targetRot: number) => {
      const vp = viewportRef.current;
      const paper = paperContainerRef.current;
      return clampPanToViewport({
        panX: rawPan.x,
        panY: rawPan.y,
        viewportW: vp?.clientWidth || 720,
        viewportH: vp?.clientHeight || 720,
        paperBaseW: paper?.offsetWidth || 540,
        paperBaseH: paper?.offsetHeight || 720,
        zoom: targetZoom,
        rotationDeg: targetRot,
      });
    },
    []
  );

  const handleResetView = useCallback(() => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    rotationRef.current = 0;
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
  }, []);

  const hideHover = useCallback(() => {
    setHoverRing(prev => prev.visible ? { ...prev, visible: false } : prev);
  }, []);

  const cancelActiveStroke = useCallback(() => {
    hideHover();
    const pointer = drawingPointerIdRef.current ?? fadeDragRef.current?.pointerId;
    const hadDrawing = drawingPointerIdRef.current !== null || activeFxStrokeRef.current !== null;
    fadeDragRef.current = null;
    setFadeDragGuide(null);
    if (bufferedActiveRef.current) {
      bufferedActiveRef.current = false;
      getPooledStrokeBuffer().cancelStroke();
      strokePreviewCanvasRef.current?.getContext('2d')?.clearRect(0, 0, CANVAS_W, CANVAS_H);
    }
    drawingPointerIdRef.current = null;
    lastStrokePointRef.current = null;
    strokeStartMetaRef.current = null;
    activeFxStrokeRef.current = null;
    resetBrushStrokeState(engineStateRef.current);
    setLivePressure(0);

    if (pointer != null && viewportRef.current?.hasPointerCapture(pointer)) {
      viewportRef.current.releasePointerCapture(pointer);
    }
    if (hadDrawing) {
      const { entries, index } = historyStackRef.current;
      if (index >= 0 && index < entries.length) {
        applyHistoryEntry(entries[index]);
      } else {
        drawFxCanvasNow(fxTimeSecRef.current);
      }
    }
  }, [applyHistoryEntry, drawFxCanvasNow, hideHover]);

  const rollbackRecentShortTouchDots = useCallback(
    (maxAgeMs: number) => {
      const now = Date.now();
      const recent = recentShortTouchDotsRef.current;
      let rolledBack = false;

      while (recent.length > 0) {
        const last = recent[recent.length - 1];
        if (
          now - last.time <= maxAgeMs &&
          historyStackRef.current.index === last.historyIndex &&
          historyStackRef.current.index > 0
        ) {
          recent.pop();
          const prevIndex = historyStackRef.current.index - 1;
          const trimmedEntries = historyStackRef.current.entries.slice(0, prevIndex + 1);
          historyStackRef.current = {
            entries: trimmedEntries,
            index: prevIndex,
          };
          rolledBack = true;
        } else {
          break;
        }
      }

      if (rolledBack) {
        const current = historyStackRef.current.entries[historyStackRef.current.index];
        if (current) {
          applyHistoryEntry(current);
          syncHistoryFlags();
          void persistCurrentState({ syncCloudNow: false, showToast: false });
        }
      }
    },
    [applyHistoryEntry, persistCurrentState, syncHistoryFlags]
  );

  const handleUndoRef = useRef(handleUndo);
  const handleRedoRef = useRef(handleRedo);
  const handleResetViewRef = useRef(handleResetView);
  const cancelActiveStrokeRef = useRef(cancelActiveStroke);
  const rollbackRecentShortTouchDotsRef = useRef(rollbackRecentShortTouchDots);
  handleUndoRef.current = handleUndo;
  handleRedoRef.current = handleRedo;
  handleResetViewRef.current = handleResetView;
  cancelActiveStrokeRef.current = cancelActiveStroke;
  rollbackRecentShortTouchDotsRef.current = rollbackRecentShortTouchDots;

  // Standard trackpad & mouse wheel: Pinch/Ctrl+Scroll zooms up to 1200%; regular scroll pans smoothly
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-studio-overlay="true"]')) return;

      e.preventDefault();

      // Trackpad pinch (browser fires wheel with ctrlKey=true) or Ctrl/Cmd + wheel => focal zoom up to 1200%
      if (e.ctrlKey || e.metaKey) {
        if (Math.abs(e.deltaY) < 0.25) return;
        const rect = vp.getBoundingClientRect();
        const focalRelX = e.clientX - (rect.left + rect.width / 2);
        const focalRelY = e.clientY - (rect.top + rect.height / 2);
        const clampedDelta = Math.max(-90, Math.min(90, e.deltaY));
        const factor = Math.exp(-clampedDelta * 0.01);
        const startZoom = zoomRef.current;
        const nextZoom = clampZoom(startZoom * factor);
        if (nextZoom === startZoom) return;

        const rawPan = computeFocalZoomPan({
          startZoom,
          nextZoom,
          startPanX: panRef.current.x,
          startPanY: panRef.current.y,
          startRotDeg: rotationRef.current,
          nextRotDeg: rotationRef.current,
          focalRelX,
          focalRelY,
        });
        const nextPan = clampPan(rawPan, nextZoom, rotationRef.current);
        zoomRef.current = nextZoom;
        panRef.current = nextPan;
        setZoom(nextZoom);
        setPan(nextPan);
        return;
      }

      // Standard two-finger trackpad scroll / vertical swipe => smooth panning (never zooms!)
      const nextPan = clampPan(
        {
          x: panRef.current.x - e.deltaX,
          y: panRef.current.y - e.deltaY,
        },
        zoomRef.current,
        rotationRef.current
      );
      panRef.current = nextPan;
      setPan(nextPan);
    };

    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [clampPan]);

  // Native non-passive iPad Touch & Safari Gesture Engine:
  // - Blocks Safari browser-level pinch hijack (unlocking full 65%-1200% studio zoom!)
  // - Smooth 2-finger focal pinch-zoom, pan & free 360° spin (zero-jump deadzones, no mid-drag snapping)
  // - Double-tap anywhere on the board to reset to 100%, centered & unrotated (0°)
  // - 2-finger tap Undo / 3-finger tap Redo & 1-finger pan in Apple Pencil Only mode
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const isOverlayTarget = (target: EventTarget | null): boolean =>
      target instanceof HTMLElement && Boolean(target.closest('[data-studio-overlay="true"]'));

    const isClientInsidePaper = (clientX: number, clientY: number): boolean => {
      const canvas = paintCanvasRef.current;
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect();
      const mapped = mapClientPointToRotatedCanvas({
        clientX,
        clientY,
        rectLeft: rect.left,
        rectTop: rect.top,
        rectWidth: rect.width,
        rectHeight: rect.height,
        offsetWidth: canvas.offsetWidth,
        offsetHeight: canvas.offsetHeight,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        zoom: zoomRef.current,
        rotationDeg: rotationRef.current,
      });
      return mapped.x >= -12 && mapped.x <= CANVAS_W + 12 && mapped.y >= -12 && mapped.y <= CANVAS_H + 12;
    };

    const anchorTwoFingerGesture = (t0: Touch, t1: Touch) => {
      const rawDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const midX = (t0.clientX + t1.clientX) / 2;
      const midY = (t0.clientY + t1.clientY) / 2;
      const vpRect = vp.getBoundingClientRect();
      const angleRad = Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX);
      touchGestureRef.current = {
        rawStartDist: rawDist,
        zoomAnchorDist: Math.max(40, rawDist),
        zoomUnlocked: false,
        startZoom: zoomRef.current,
        midX,
        midY,
        focalRelX: midX - (vpRect.left + vpRect.width / 2),
        focalRelY: midY - (vpRect.top + vpRect.height / 2),
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        angleRad,
        startRotation: rotationRef.current,
        rotUnlocked: false,
        rotUnlockOffsetDeg: 0,
      };
    };

    const onSafariGesture = (e: Event) => {
      if (isOverlayTarget(e.target)) return;
      e.preventDefault();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (pageLoadingRef.current) return;
      if (isOverlayTarget(e.target) && !isMultiTouchActiveRef.current) return;

      if (e.touches.length >= 2) {
        e.preventDefault();
        isMultiTouchActiveRef.current = true;
        singleTouchRef.current = null;
        lastSingleTapRef.current = null;

        // Cancel any in-flight 1st-finger drawing and roll back any accidental dot from the last 140ms
        cancelActiveStrokeRef.current();
        rollbackRecentShortTouchDotsRef.current(140);

        anchorTwoFingerGesture(e.touches[0], e.touches[1]);
        multiTapRef.current = {
          maxFingers: Math.max(multiTapRef.current?.maxFingers || 0, e.touches.length),
          startTime: multiTapRef.current?.startTime || Date.now(),
          moved: multiTapRef.current?.moved || false,
        };
        return;
      }

      if (e.touches.length === 1) {
        // Safari also reports the Pencil as a stylus touch. The pen pointer
        // already owns this stroke, so it must not start a finger pan.
        if ((e.touches[0] as Touch & {touchType?: string}).touchType === 'stylus') {
          singleTouchRef.current = null;
          return;
        }
        if (isMultiTouchActiveRef.current || Date.now() < multiTouchCooldownUntilRef.current) {
          e.preventDefault();
          return;
        }
        const t = e.touches[0];
        singleTouchRef.current = {
          startX: t.clientX,
          startY: t.clientY,
          lastX: t.clientX,
          lastY: t.clientY,
          startTime: Date.now(),
          moved: false,
          isPanning: applePencilOnlyRef.current,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isOverlayTarget(e.target) && !isMultiTouchActiveRef.current) return;

      if (e.touches.length >= 2) {
        e.preventDefault();
        isMultiTouchActiveRef.current = true;
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        if (!touchGestureRef.current) {
          anchorTwoFingerGesture(t0, t1);
        }
        const g = touchGestureRef.current;
        if (!g) return;

        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        const midX = (t0.clientX + t1.clientX) / 2;
        const midY = (t0.clientY + t1.clientY) / 2;
        const currentAngleRad = Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX);
        const rawDeltaDeg = shortestAngleDeltaDeg(g.angleRad, currentAngleRad);

        if (
          Math.abs(dist - g.rawStartDist) > 8 ||
          Math.hypot(midX - g.midX, midY - g.midY) > 10 ||
          Math.abs(rawDeltaDeg) > 4
        ) {
          if (multiTapRef.current) multiTapRef.current.moved = true;
        }

        // Smooth zero-jump pinch zoom from 65% up to 1200%
        if (!g.zoomUnlocked && Math.abs(dist - g.rawStartDist) >= 7) {
          g.zoomUnlocked = true;
          g.zoomAnchorDist = Math.max(40, dist);
        }
        const nextZoom = g.zoomUnlocked
          ? clampZoom(g.startZoom * (Math.max(24, dist) / g.zoomAnchorDist))
          : g.startZoom;

        // Smooth zero-jump free 360° rotation with NO mid-drag cardinal snapping traps
        if (!g.rotUnlocked && Math.abs(rawDeltaDeg) >= 3.5) {
          g.rotUnlocked = true;
          g.rotUnlockOffsetDeg = rawDeltaDeg;
        }
        const nextRot = g.rotUnlocked
          ? normalizeAngleDeg(g.startRotation + (rawDeltaDeg - g.rotUnlockOffsetDeg))
          : g.startRotation;

        const rawPan = computeFocalZoomPan({
          startZoom: g.startZoom,
          nextZoom,
          startPanX: g.startPanX,
          startPanY: g.startPanY,
          startRotDeg: g.startRotation,
          nextRotDeg: nextRot,
          focalRelX: g.focalRelX,
          focalRelY: g.focalRelY,
          deltaMidX: midX - g.midX,
          deltaMidY: midY - g.midY,
        });
        const nextPan = clampPan(rawPan, nextZoom, nextRot);

        zoomRef.current = nextZoom;
        panRef.current = nextPan;
        rotationRef.current = nextRot;
        setZoom(nextZoom);
        setPan(nextPan);
        setRotation(nextRot);
        return;
      }

      if (isMultiTouchActiveRef.current) {
        e.preventDefault();
        return;
      }

      if (e.touches.length === 1 && singleTouchRef.current) {
        const t = e.touches[0];
        const s = singleTouchRef.current;
        if (Math.hypot(t.clientX - s.startX, t.clientY - s.startY) > 10) {
          s.moved = true;
        }
        if (s.isPanning) {
          e.preventDefault();
          const stepX = t.clientX - s.lastX;
          const stepY = t.clientY - s.lastY;
          s.lastX = t.clientX;
          s.lastY = t.clientY;
          const nextPan = clampPan(
            { x: panRef.current.x + stepX, y: panRef.current.y + stepY },
            zoomRef.current,
            rotationRef.current
          );
          panRef.current = nextPan;
          setPan(nextPan);
        }
      }
    };

    const onTouchEndOrCancel = (e: TouchEvent) => {
      if (e.type === 'touchcancel') {
        multiTapRef.current = null;
        singleTouchRef.current = null;
        cancelActiveStrokeRef.current();
      }
      if (isMultiTouchActiveRef.current) {
        if (e.touches.length >= 2) {
          // Re-anchor cleanly when going e.g. 3 fingers -> 2 fingers
          anchorTwoFingerGesture(e.touches[0], e.touches[1]);
          return;
        }
        if (e.touches.length === 1) {
          // One finger remains after 2-finger gesture: hold multi-touch lock until last finger lifts
          touchGestureRef.current = null;
          return;
        }

        // All fingers lifted from multi-touch gesture
        isMultiTouchActiveRef.current = false;
        multiTouchCooldownUntilRef.current = Date.now() + 140;
        touchGestureRef.current = null;

        if (multiTapRef.current) {
          const elapsed = Date.now() - multiTapRef.current.startTime;
          if (!multiTapRef.current.moved && elapsed < 280) {
            if (multiTapRef.current.maxFingers === 2) {
              handleUndoRef.current();
            } else if (multiTapRef.current.maxFingers >= 3) {
              handleRedoRef.current();
            }
          } else {
            // Gentle settle only on release if within 2° of straight 0° / ±90° / 180°
            const settled = snapAngleNearCardinals(rotationRef.current, 2.0);
            if (settled !== rotationRef.current) {
              rotationRef.current = settled;
              setRotation(settled);
            }
          }
          multiTapRef.current = null;
        }
        return;
      }

      // Single-finger tap -> check for Double-Tap to reset to 100%, centered & unrotated (0°)
      if (e.touches.length === 0 && singleTouchRef.current) {
        const s = singleTouchRef.current;
        singleTouchRef.current = null;
        const now = Date.now();
        const isCleanTap = !s.moved && now - s.startTime < 260;

        if (isCleanTap) {
          const prev = lastSingleTapRef.current;
          if (
            prev &&
            now - prev.time < 340 &&
            Math.hypot(s.startX - prev.x, s.startY - prev.y) < 48
          ) {
            const viewTransformed =
              Math.abs(zoomRef.current - 1) > 0.02 ||
              Math.abs(rotationRef.current) >= 1 ||
              Math.hypot(panRef.current.x, panRef.current.y) > 8;
            const inPaper = isClientInsidePaper(s.startX, s.startY);
            const activeType = brushRef.current.type;
            const allowDoubleTapReset =
              applePencilOnlyRef.current ||
              !inPaper ||
              (viewTransformed && activeType !== 'fill' && activeType !== 'eyedropper');

            if (allowDoubleTapReset) {
              lastSingleTapRef.current = null;
              cancelActiveStrokeRef.current();
              rollbackRecentShortTouchDotsRef.current(420);
              handleResetViewRef.current();
              return;
            }
          }
          lastSingleTapRef.current = { x: s.startX, y: s.startY, time: now };
        } else {
          lastSingleTapRef.current = null;
        }
      }
    };

    const onWindowBlur = () => {
      isMultiTouchActiveRef.current = false;
      touchGestureRef.current = null;
      singleTouchRef.current = null;
      multiTapRef.current = null;
      cancelActiveStrokeRef.current();
    };

    vp.addEventListener('gesturestart', onSafariGesture, { passive: false });
    vp.addEventListener('gesturechange', onSafariGesture, { passive: false });
    vp.addEventListener('gestureend', onSafariGesture, { passive: false });
    vp.addEventListener('touchstart', onTouchStart, { passive: false });
    vp.addEventListener('touchmove', onTouchMove, { passive: false });
    vp.addEventListener('touchend', onTouchEndOrCancel, { passive: false });
    vp.addEventListener('touchcancel', onTouchEndOrCancel, { passive: false });
    window.addEventListener('blur', onWindowBlur);

    return () => {
      vp.removeEventListener('gesturestart', onSafariGesture);
      vp.removeEventListener('gesturechange', onSafariGesture);
      vp.removeEventListener('gestureend', onSafariGesture);
      vp.removeEventListener('touchstart', onTouchStart);
      vp.removeEventListener('touchmove', onTouchMove);
      vp.removeEventListener('touchend', onTouchEndOrCancel);
      vp.removeEventListener('touchcancel', onTouchEndOrCancel);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [clampPan]);

  // Flush pending autosave / cloud sync if Safari hides or closes the tab
  useEffect(() => {
    const flushIfPending = () => {
      cancelActiveStrokeRef.current();
      if (titleAutosaveTimerRef.current !== null) {
        window.clearTimeout(titleAutosaveTimerRef.current);
        titleAutosaveTimerRef.current = null;
        if (hasUserEditedRef.current) {
          void persistCurrentState({ syncCloudNow: true, showToast: false });
          return;
        }
      }
      flushPendingCloudSync();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushIfPending();
      }
    };

    window.addEventListener('pagehide', flushIfPending);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushIfPending);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (titleAutosaveTimerRef.current !== null) {
        window.clearTimeout(titleAutosaveTimerRef.current);
        titleAutosaveTimerRef.current = null;
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      flushPendingCloudSync();
    };
  }, [flushPendingCloudSync, persistCurrentState]);

  // Initialize Line Art Layer, Optional Saved Paint + Animated FX Layers, and Persisted History
  useEffect(() => {
    let cancelled = false;

    const initLayers = async () => {
      setLoadFailed(false);
      barrierCacheRef.current = null;
      bridgedRef.current = null;
      setBridgeGaps(false);
      setPageLoading(true);
      projectIdRef.current = session.projectId;
      createdAtMsRef.current = session.createdAtMs ?? Date.now();
      titleRef.current = session.title;
      setTitle(session.title);
      paperRef.current = paperOrDefault(session.paper);
      setPaper(paperRef.current);
      hasUserEditedRef.current = Boolean(session.projectId);
      pendingCloudPayloadRef.current = null;
      activeFxStrokeRef.current = null;

      const paintCanvas = paintCanvasRef.current;
      const lineCanvas = lineArtCanvasRef.current;
      if (!paintCanvas || !lineCanvas) return;

      const pCtx = paintCanvas.getContext('2d');
      const lCtx = lineCanvas.getContext('2d', { willReadFrequently: true });
      if (!pCtx || !lCtx) return;

      pCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      lCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // Load Line Art Layer
      try {
        if (session.sourceType === 'stock' && session.stockPageId) {
          const stock = findStockPageById(session.stockPageId, session.stockAsset);
          if (!stock) throw new Error('Missing stock page');
          const img = await loadHtmlImage(getStockPagePreviewUrl(stock));
          if (!cancelled) renderRasterLineArtToOverlay(img, lineCanvas);
        } else if (session.sourceType === 'custom' && session.customLineArtDataUrl) {
          const img = await loadHtmlImage(session.customLineArtDataUrl);
          if (!cancelled) lCtx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        }
      } catch (err) {
        throw new Error('Line art unavailable', { cause: err });
      }

      if (!cancelled) {
        barrierCacheRef.current = buildLineArtBarrierMask(lineCanvas);
      }

      // Restore previous paint layer when continuing a saved project
      if (session.initialPaintLayerDataUrl) {
        await restorePaint(pCtx, session.initialPaintLayerDataUrl);
      }

      if (cancelled) return;

      // Restore saved animated Light FX strokes if present
      const initialFx = parseFxStrokes(session.initialFxLayerJson);
      fxStrokesRef.current = initialFx;
      setHasAnimatedFx(initialFx.length > 0);
      drawFxCanvasNow(fxTimeSecRef.current);

      const currentEntry: HistoryEntry = {
        dataUrl: session.initialPaintLayerDataUrl,
        imageData: capturePaint(pCtx),
        fxStrokes: cloneFxStrokes(initialFx),
      };

      const restoredUndo: HistoryEntry[] = [];
      const restoredRedo: HistoryEntry[] = [];

      // Restore up to 10 undo & 10 redo snapshots from local IndexedDB if available
      if (session.projectId) {
        const persistedHistory = await loadLocalProjectHistory(session.projectId);
        if (!cancelled && persistedHistory) {
          const undoUrls = persistedHistory.undoSnapshots.slice(-MAX_PERSISTED_UNDO);
          const undoFx = (persistedHistory.undoFxSnapshots || []).slice(-MAX_PERSISTED_UNDO);
          for (let i = 0; i < undoUrls.length; i++) {
            const entry = await decodeSnapshotToEntry(undoUrls[i], undoFx[i], (restoredUndo.at(-1) ?? currentEntry).imageData);
            if (cancelled) return;
            if (!entry) throw new Error('Undo image unreadable');
            restoredUndo.push(entry);
          }

          const redoUrls = persistedHistory.redoSnapshots.slice(0, MAX_PERSISTED_REDO);
          const redoFx = (persistedHistory.redoFxSnapshots || []).slice(0, MAX_PERSISTED_REDO);
          for (let i = 0; i < redoUrls.length; i++) {
            const entry = await decodeSnapshotToEntry(redoUrls[i], redoFx[i], (restoredRedo.at(-1) ?? currentEntry).imageData);
            if (cancelled) return;
            if (!entry) throw new Error('Redo image unreadable');
            restoredRedo.push(entry);
          }
        }
      }

      if (!cancelled) {
        historyStackRef.current = hydrateHistoryStack(
          restoredUndo,
          currentEntry,
          restoredRedo,
          MAX_PERSISTED_UNDO,
          MAX_PERSISTED_REDO
        );
        syncHistoryFlags();
        setMinimapVersion((v) => v + 1);
        setPageLoading(false);
      }
    };

    void initLayers().catch(error => {
      console.error('Could not open artwork:', error);
      if (!cancelled) setLoadFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [session, decodeSnapshotToEntry, drawFxCanvasNow, syncHistoryFlags]);

  const selectBrushType = (type: BrushType) => {
    const preset = BRUSH_PRESETS.find((b) => b.id === type);
    if (!preset) return;

    if (type !== 'eraser' && type !== 'fill' && type !== 'eyedropper' && type !== 'blender') {
      lastDrawBrushRef.current = type;
      setRecentBrushes((prev) => {
        const next = [type, ...prev.filter((b) => b !== type)].slice(0, 4);
        try {
          localStorage.setItem('hh_recent_brushes', JSON.stringify(next));
        } catch {}
        return next;
      });
    }

    const currentUpper = brush.color.toUpperCase();
    let suggestedColor: string | null = null;
    if (preset.suggestedColor) {
      if (preset.forceSuggestedOnSelect && brush.type !== type) {
        suggestedColor = preset.suggestedColor;
      } else if (
        currentUpper === '#FFFFFF' ||
        isColorVeryDark(currentUpper) ||
        brush.type === 'gelpen'
      ) {
        suggestedColor = preset.suggestedColor;
      }
    }

    setBrush((prev) => {
      // Remember her custom size/opacity/flow for the brush she is leaving
      brushMemoryRef.current[prev.type] = {
        size: prev.size,
        opacity: prev.opacity,
        flow: prev.flow,
        bloomAmount: prev.bloomAmount,
      };
      const remembered = brushMemoryRef.current[type];
      return {
        ...prev,
        type,
        size: remembered ? remembered.size : preset.defaultSize,
        opacity: remembered ? remembered.opacity : preset.defaultOpacity,
        flow: remembered ? remembered.flow : preset.defaultFlow,
        bloomAmount: remembered?.bloomAmount,
        color: suggestedColor ?? prev.color,
      };
    });

    if (suggestedColor && suggestedColor.toUpperCase() !== '#FFFFFF') {
      setShadeAnchorColor(suggestedColor.toUpperCase());
    }
  };

  const selectColor = (hex: string, options: { keepShadeAnchor?: boolean } = {}) => {
    const upper = hex.toUpperCase();
    if (!options.keepShadeAnchor) {
      setShadeAnchorColor(upper);
    }
    setBrush((prev) => ({
      ...prev,
      color: upper,
      type:
        prev.type === 'eraser' || prev.type === 'eyedropper'
          ? 'marker'
          : prev.type,
    }));
    setRecentColors((prev) => [upper, ...prev.filter((c) => c !== upper)].slice(0, 10));
  };

  const handleToggleFavorite = (type: BrushType) => {
    setFavoriteBrushes((prev) => toggleFavoriteBrush(prev, type));
  };

  const handleResetFavorites = () => {
    setFavoriteBrushes(resetFavoriteBrushes());
  };

  const clientToCanvasPoint = (e: PointerEvent | React.PointerEvent): StrokePoint => {
    const canvas = paintCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const mapped = mapClientPointToRotatedCanvas({
      clientX: e.clientX,
      clientY: e.clientY,
      rectLeft: rect.left,
      rectTop: rect.top,
      rectWidth: rect.width,
      rectHeight: rect.height,
      offsetWidth: canvas.offsetWidth,
      offsetHeight: canvas.offsetHeight,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      zoom: zoomRef.current,
      rotationDeg: rotationRef.current,
    });
    return {
      ...(drawingPointerIdRef.current === e.pointerId
        ? projectPoint(mapped, guideStart.current, guide, canvas.width, canvas.height)
        : {x:mapped.x, y:mapped.y}),
      pressure: e.pressure,
      tiltX: e.tiltX || 0,
      tiltY: e.tiltY || 0,
      pointerType: e.pointerType || 'mouse',
    };
  };

  const passOpacity = brush.type === 'marker' && brush.evenMarker
    ? brush.opacity * brush.flow : brush.opacity;

  const resolveStrokePressure = (pt: StrokePoint): number => {
    if (!brush.pressureSensitivity) return 0.78;
    if (pt.pointerType === 'pen') {
      return Math.max(0.12, Math.min(1, pt.pressure > 0 ? pt.pressure : 0.5));
    }
    return pt.pressure > 0 && pt.pressure !== 0.5 ? pt.pressure : 0.72;
  };

  // Single-Pointer Drawing Handlers (Multi-touch pinch/pan/rotate is cleanly owned by native TouchEvents above)
  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pageLoading) return;
    const vp = viewportRef.current;
    const canvas = paintCanvasRef.current;
    const lineCanvas = lineArtCanvasRef.current;
    if (!vp || !canvas || !lineCanvas) return;

    // Ignore touch pointers while a 2-finger gesture is active or cooling down
    if (
      e.pointerType === 'touch' &&
      (isMultiTouchActiveRef.current || Date.now() < multiTouchCooldownUntilRef.current)
    ) {
      return;
    }

    // Ignore secondary non-primary buttons or additional touch pointers while already drawing
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (drawingPointerIdRef.current !== null && drawingPointerIdRef.current !== e.pointerId) {
      return;
    }

    // Apple Pencil Only (Palm Rejection) mode ignores bare finger touches for drawing
    if (applePencilOnly && e.pointerType === 'touch') {
      return;
    }

    // Only begin drawing if single pointer starts inside the paper bounds
    const pt = clientToCanvasPoint(e);
    const inPaper = pt.x >= -12 && pt.x <= CANVAS_W + 12 && pt.y >= -12 && pt.y <= CANVAS_H + 12;
    if (!inPaper) return;

    try {
      vp.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic or non-capturable pointers
    }

    // Auto-close Brush Library drawer as soon as user starts coloring on the page
    if (showBrushLibrary) {
      setShowBrushLibrary(false);
    }
    if (showMoodPopover) {
      setShowMoodPopover(false);
    }

    setLivePressure(e.pointerType === 'pen' ? e.pressure : 0.72);

    // Eyedropper tool
    if (brush.type === 'eyedropper') {
      const picked = sampleCanvasColor(canvas, pt.x, pt.y);
      selectColor(picked);
      return;
    }

    if (stayInLines && isAnimatedFxBrush(brush.type)) {
      showSaveFeedback('Turn off Lock to use this tool', 1800);
      return;
    }

    const needsRegion = stayInLines || brush.type === 'fill';
    const barriers = bridgeGaps ? bridgedRef.current : barrierCacheRef.current;
    const region = needsRegion ? selectRegion(barriers, pt.x, pt.y) : null;
    if (needsRegion && !region) {
      showSaveFeedback('Start inside an outline', 1300);
      return;
    }
    // Tap-to-Fill Bucket tool (Solid + Magic Fills: Pillow 3D, Drag-Directed Fade, Metallic, Glitter)
    if (brush.type === 'fill' && region) {
      if (magicFillMode === 'fade') {
        fadeDragRef.current = {
          region,
          pointerId: e.pointerId,
          startX: pt.x,
          startY: pt.y,
          endX: pt.x,
          endY: pt.y,
        };
        setFadeDragGuide({ startX: pt.x, startY: pt.y, endX: pt.x, endY: pt.y });
        return;
      }
      let filled = false;
      if (magicFillMode === 'solid') {
        filled = floodFillRegion(canvas, region, pt.x, pt.y, brush.color, 38);
      } else {
        const pCtx = canvas.getContext('2d', { willReadFrequently: true });
        if (pCtx) {
          filled = applyMagicRegionFill({
            paintCtx: pCtx,
            region,
            startX: pt.x,
            startY: pt.y,
            primaryHex: brush.color,
            opacity: brush.opacity,
            mode: magicFillMode,
          });
        }
      }
      if (filled) pushHistorySnapshot();
      return;
    }

    guideStart.current = pt;
    // Begin live Apple Pencil / brush stroke
    drawingPointerIdRef.current = e.pointerId;
    strokeStartMetaRef.current = {
      pointerType: e.pointerType || 'mouse',
      startClientX: e.clientX,
      startClientY: e.clientY,
      maxClientDrag: 0,
      startTime: Date.now(),
    };
    resetBrushStrokeState(engineStateRef.current);
    if (brush.type === 'blender') engineStateRef.current.blendMask = region?.mask;
    lastStrokePointRef.current = pt;

    // Animated Light FX brushes draw onto dedicated vector FX layer L2
    if (isAnimatedFxBrush(brush.type)) {
      const stroke = createFxStroke(brush.type, brush.color, brush.size, brush.opacity);
      const rec = createFxRecorderState();
      const p = resolveStrokePressure(pt);
      appendFxStrokeSegment(stroke, { x: pt.x, y: pt.y, pressure: p }, { x: pt.x, y: pt.y, pressure: p }, rec);
      activeFxStrokeRef.current = stroke;
      fxRecorderRef.current = rec;
      drawFxCanvasNow(fxTimeSecRef.current);
      return;
    }

    // Soft Eraser removes both Paint pixels AND intersecting Animated FX nodes
    // A vector node can span both sides. Locked erasing changes paint only.
    if (brush.type === 'eraser' && !region) {
      const res = eraseFxStrokesAtSegment(
        fxStrokesRef.current,
        pt.x,
        pt.y,
        pt.x,
        pt.y,
        brush.size / 2
      );
      if (res.changed) {
        fxStrokesRef.current = res.nextStrokes;
        setHasAnimatedFx(fxStrokesRef.current.length > 0);
        drawFxCanvasNow(fxTimeSecRef.current);
      }
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      const startPt: StrokePoint = { ...pt, timestamp: e.timeStamp };
      if (shouldBufferStroke(brush.type, stayInLines)) {
        const buf = getPooledStrokeBuffer();
        buf.beginStroke(CANVAS_W, CANVAS_H, region);
        bufferedActiveRef.current = true;
        const {entries,index}=historyStackRef.current;
        renderBufferedBrushSegment(buf, startPt, startPt, brush, engineStateRef.current, ctx, entries[index]?.imageData);
        const pCtx = strokePreviewCanvasRef.current?.getContext('2d');
        if (pCtx) {
          pCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
          buf.renderPreviewTo(pCtx, passOpacity, getStrokeCompositeOp(brush.type));
        }
      } else {
        bufferedActiveRef.current = false;
        renderBrushSegment(ctx, startPt, startPt, brush, engineStateRef.current);
      }
    }
    hideHover();
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'pen' && e.buttons === 0 && drawingPointerIdRef.current === null) {
      const hoverPt = clientToCanvasPoint(e);
      setHoverRing({ x: hoverPt.x, y: hoverPt.y, visible: true });
    }
    if (e.pointerType === 'touch' && isMultiTouchActiveRef.current) return;
    if (fadeDragRef.current && fadeDragRef.current.pointerId === e.pointerId) {
      const pt = clientToCanvasPoint(e);
      fadeDragRef.current.endX = pt.x;
      fadeDragRef.current.endY = pt.y;
      setFadeDragGuide({
        startX: fadeDragRef.current.startX,
        startY: fadeDragRef.current.startY,
        endX: pt.x,
        endY: pt.y,
      });
      return;
    }
    if (drawingPointerIdRef.current !== e.pointerId || !lastStrokePointRef.current) {
      return;
    }

    const canvas = paintCanvasRef.current;
    if (!canvas) return;

    if (strokeStartMetaRef.current) {
      const drag = Math.hypot(
        e.clientX - strokeStartMetaRef.current.startClientX,
        e.clientY - strokeStartMetaRef.current.startClientY
      );
      if (drag > strokeStartMetaRef.current.maxClientDrag) {
        strokeStartMetaRef.current.maxClientDrag = drag;
      }
    }

    const nativeEvt = e.nativeEvent as PointerEvent;
    const coalesced =
      typeof nativeEvt.getCoalescedEvents === 'function'
        ? nativeEvt.getCoalescedEvents()
        : [nativeEvt];
    const eventsToProcess = coalesced.length > 0 ? coalesced : [nativeEvt];

    // Animated Light FX vector stroke
    if (isAnimatedFxBrush(brush.type) && activeFxStrokeRef.current) {
      let fxAdded = false;
      for (const ev of eventsToProcess) {
        const nextPt = clientToCanvasPoint(ev);
        if (ev.pointerType === 'pen') {
          if (pressureLabelRef.current && ev.pressure > 0) {
            pressureLabelRef.current.textContent = `Pressure ${Math.round(ev.pressure * 100)}%`;
          }
          if (!applePencilOnly && !autoPencilNotifiedRef.current) {
            autoPencilNotifiedRef.current = true;
            setApplePencilOnly(true);
            showSaveFeedback('Apple Pencil detected · Palm rejection on', 2400);
          }
        }
        const fromPt = lastStrokePointRef.current;
        const added = appendFxStrokeSegment(
          activeFxStrokeRef.current,
          { x: fromPt.x, y: fromPt.y, pressure: resolveStrokePressure(fromPt) },
          { x: nextPt.x, y: nextPt.y, pressure: resolveStrokePressure(nextPt) },
          fxRecorderRef.current
        );
        if (added) fxAdded = true;
        lastStrokePointRef.current = nextPt;
      }
      if (fxAdded) {
        drawFxCanvasNow(fxTimeSecRef.current);
      }
      return;
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    let fxErasedAny = false;
    const useBuffered = bufferedActiveRef.current;
    const buf = useBuffered ? getPooledStrokeBuffer() : null;
    for (const ev of eventsToProcess) {
      const nextPt: StrokePoint = { ...clientToCanvasPoint(ev), timestamp: ev.timeStamp };
      if (ev.type === 'pointerup' && nextPt.pressure === 0) {
        nextPt.pressure = lastStrokePointRef.current.pressure;
      }
      if (ev.pointerType === 'pen') {
        if (pressureLabelRef.current && ev.pressure > 0) {
          pressureLabelRef.current.textContent = `Pressure ${Math.round(ev.pressure * 100)}%`;
        }
        if (!applePencilOnly && !autoPencilNotifiedRef.current) {
          autoPencilNotifiedRef.current = true;
          setApplePencilOnly(true);
          showSaveFeedback('Apple Pencil detected · Palm rejection on', 2400);
        }
      }
      if (brush.type === 'eraser' && !buf?.colorLockRegion) {
        const res = eraseFxStrokesAtSegment(
          fxStrokesRef.current,
          lastStrokePointRef.current.x,
          lastStrokePointRef.current.y,
          nextPt.x,
          nextPt.y,
          brush.size / 2
        );
        if (res.changed) {
          fxStrokesRef.current = res.nextStrokes;
          fxErasedAny = true;
        }
      }
      if (buf) {
        renderBufferedBrushSegment(
          buf,
          lastStrokePointRef.current,
          nextPt,
          brush,
          engineStateRef.current
        );
      } else {
        renderBrushSegment(
          ctx,
          lastStrokePointRef.current,
          nextPt,
          brush,
          engineStateRef.current
        );
      }
      lastStrokePointRef.current = nextPt;
    }

    if (buf) {
      const pCtx = strokePreviewCanvasRef.current?.getContext('2d');
      if (pCtx) {
        pCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        buf.renderPreviewTo(pCtx, passOpacity, getStrokeCompositeOp(brush.type));
      }
    }

    if (fxErasedAny) {
      setHasAnimatedFx(fxStrokesRef.current.length > 0);
      drawFxCanvasNow(fxTimeSecRef.current);
    }
  };

  const handleViewportPointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.type !== 'pointerup' || isMultiTouchActiveRef.current) {
      if (drawingPointerIdRef.current === e.pointerId || fadeDragRef.current?.pointerId === e.pointerId) {
        cancelActiveStroke();
      } else if (e.pointerType === 'pen') {
        hideHover();
      }
      return;
    }
    // Pointer release may carry the last real movement. Avoid another stamp
    // for a stationary release and never incorporate predicted samples.
    const last = lastStrokePointRef.current;
    if (drawingPointerIdRef.current === e.pointerId && last) {
      const end = clientToCanvasPoint(e);
      if (Math.hypot(end.x - last.x, end.y - last.y) > 0.25) handleViewportPointerMove(e);
    }
    if (fadeDragRef.current && fadeDragRef.current.pointerId === e.pointerId) {
      handleViewportPointerMove(e);
      const drag = fadeDragRef.current;
      fadeDragRef.current = null;
      setFadeDragGuide(null);
      const canvas = paintCanvasRef.current;
      const lineCanvas = lineArtCanvasRef.current;
      const pCtx = canvas?.getContext('2d', { willReadFrequently: true });
      if (pCtx && lineCanvas) {
        const dist = Math.hypot(drag.endX - drag.startX, drag.endY - drag.startY);
        const filled = applyMagicRegionFill({
          paintCtx: pCtx,
          region: drag.region,
          startX: drag.startX,
          startY: drag.startY,
          endX: dist >= 8 ? drag.endX : undefined,
          endY: dist >= 8 ? drag.endY : undefined,
          primaryHex: brush.color,
          opacity: brush.opacity,
          secondaryHex: fadeEnd,
          mode: 'fade',
        });
        if (filled) pushHistorySnapshot();
      }
      return;
    }
    if (drawingPointerIdRef.current !== e.pointerId) return;

    const meta = strokeStartMetaRef.current;
    drawingPointerIdRef.current = null;
    lastStrokePointRef.current = null;
    strokeStartMetaRef.current = null;
    resetBrushStrokeState(engineStateRef.current);
    setLivePressure(0);

    let rows: PaintRows | undefined;
    const previewClearCtx = strokePreviewCanvasRef.current?.getContext('2d');
    if (previewClearCtx) {
      previewClearCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    }

    if (bufferedActiveRef.current) {
      bufferedActiveRef.current = false;
      const paintCtx = paintCanvasRef.current?.getContext('2d', { willReadFrequently: true });
      if (paintCtx) {
        const buffer = getPooledStrokeBuffer();
        rows = buffer.paintRows;
        buffer.commitTo(
          paintCtx,
          passOpacity,
          getStrokeCompositeOp(brush.type)
        );
      } else {
        getPooledStrokeBuffer().cancelStroke();
      }
    }

    if (activeFxStrokeRef.current) {
      if (activeFxStrokeRef.current.nodes.length > 0) {
        fxStrokesRef.current = [...fxStrokesRef.current, activeFxStrokeRef.current];
        setHasAnimatedFx(true);
      }
      activeFxStrokeRef.current = null;
      drawFxCanvasNow(fxTimeSecRef.current);
    }

    pushHistorySnapshot(true, rows);

    // Track very brief stationary taps/clicks so a double-tap/double-click view reset leaves zero stray dots
    if (
      meta &&
      (meta.pointerType === 'touch' || meta.pointerType === 'mouse') &&
      meta.maxClientDrag < 10 &&
      Date.now() - meta.startTime < 240
    ) {
      recentShortTouchDotsRef.current = [
        ...recentShortTouchDotsRef.current.slice(-2),
        { time: Date.now(), historyIndex: historyStackRef.current.index },
      ];
    }
  };

  // Desktop mouse/trackpad double-click to reset view to 100%, centered & 0°
  const handleViewportDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-studio-overlay="true"]')) return;
    const viewTransformed =
      Math.abs(zoomRef.current - 1) > 0.02 ||
      Math.abs(rotationRef.current) >= 1 ||
      Math.hypot(panRef.current.x, panRef.current.y) > 8;
    if (!viewTransformed) return;
    if (brush.type === 'fill' || brush.type === 'eyedropper') return;
    rollbackRecentShortTouchDots(450);
    handleResetView();
  };

  // Helper to composite final still artwork at any target resolution (Paper + Paint + FX + Full-Res Ink)
  const buildCompositedDataUrl = useCallback(
    async (
      outW: number,
      outH: number,
      mime: 'image/png' | 'image/jpeg',
      quality = 0.94
    ): Promise<string> => {
      const paintCanvas = paintCanvasRef.current;
      const lineCanvas = lineArtCanvasRef.current;
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      const ctx = out.getContext('2d');
      if (!ctx) return '';

      drawPaper(ctx, paperRef.current, outW, outH);

      if (paintCanvas) {
        ctx.drawImage(paintCanvas, 0, 0, outW, outH);
      }

      // Render crisp vector Animated Light FX + active Seasonal Atmosphere at full HD output scale
      if (fxStrokesRef.current.length > 0) {
        renderAnimatedFxLayer(
          ctx,
          fxStrokesRef.current,
          fxTimeSecRef.current,
          outW / CANVAS_W
        );
      }
      if (ambientMoodRef.current !== 'none') {
        renderAmbientOverlayFrame(
          ctx,
          ambientMoodRef.current,
          outW,
          outH,
          fxTimeSecRef.current,
          0.9
        );
      }

      // Re-render stock page line art cleanly at full HD output resolution
      if (outW > CANVAS_W && session.sourceType === 'stock' && session.stockPageId) {
        const stock = findStockPageById(session.stockPageId, session.stockAsset);
        if (stock) {
          try {
            const hdLineCanvas = document.createElement('canvas');
            hdLineCanvas.width = outW;
            hdLineCanvas.height = outH;
            const rasterImg = await loadHtmlImage(getStockPagePreviewUrl(stock));
            renderRasterLineArtToOverlay(rasterImg, hdLineCanvas);
            ctx.drawImage(hdLineCanvas, 0, 0, outW, outH);
            return out.toDataURL(mime, quality);
          } catch {
            // Fall through to canvas line layer
          }
        }
      }

      if (lineCanvas) {
        ctx.drawImage(lineCanvas, 0, 0, outW, outH);
      }

      return out.toDataURL(mime, quality);
    },
    [session]
  );

  const handleSaveProject = async () => {
    if (saving) return;
    await persistCurrentState({
      syncCloudNow: true,
      showToast: true,
      isManual: true,
    });
  };

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    titleRef.current = nextTitle;
    if (!hasUserEditedRef.current) return;

    if (titleAutosaveTimerRef.current !== null) {
      window.clearTimeout(titleAutosaveTimerRef.current);
    }
    titleAutosaveTimerRef.current = window.setTimeout(() => {
      titleAutosaveTimerRef.current = null;
      void persistCurrentState({ syncCloudNow: false, showToast: true });
    }, TITLE_AUTOSAVE_DEBOUNCE_MS);
  };

  const flushBeforeExit = async () => {
    if (titleAutosaveTimerRef.current !== null) {
      window.clearTimeout(titleAutosaveTimerRef.current);
      titleAutosaveTimerRef.current = null;
      if (hasUserEditedRef.current) {
        await persistCurrentState({ syncCloudNow: true, showToast: false });
      }
    }
    let pending;
    do {
      pending = localSaveChainRef.current;
      await pending;
    } while (pending !== localSaveChainRef.current);
    if (failedSave.current || titleAutosaveTimerRef.current !== null) return false;
    void flushPendingCloudSync();
    return true;
  };
  React.useLayoutEffect(()=>{
    if(!leaveStudio)return;
    leaveStudio.current=flushBeforeExit;
    return ()=>{leaveStudio.current=null};
  });
  const handleExitStudio = async () => {
    if (await flushBeforeExit()) onExit();
  };

  const handleHighResExport = async () => {
    setExporting(true);
    try {
      const outW = exportScale === 3 ? 3000 : 2400;
      const outH = exportScale === 3 ? 4000 : 3200;
      const mime = exportFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
      const dataUrl = await buildCompositedDataUrl(
        outW,
        outH,
        mime,
        0.96
      );
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${(title.trim() || 'artwork')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-${outW}x${outH}.${exportFormat === 'jpeg' ? 'jpg' : 'png'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setExporting(false);
    }
  };

  const handleAnimatedVideoExport = async () => {
    const paintCanvas = paintCanvasRef.current;
    const lineCanvas = lineArtCanvasRef.current;
    if (!paintCanvas || !lineCanvas) return;

    setExporting(true);
    try {
      // Build crisp 1080x1440 line art for video if stock page
      let videoLineCanvas: HTMLCanvasElement = lineCanvas;
      if (session.sourceType === 'stock' && session.stockPageId) {
        const stock = findStockPageById(session.stockPageId, session.stockAsset);
        if (stock) {
          try {
            const hdLine = document.createElement('canvas');
            hdLine.width = 1080;
            hdLine.height = 1440;
            const rasterImg = await loadHtmlImage(getStockPagePreviewUrl(stock));
            renderRasterLineArtToOverlay(rasterImg, hdLine);
            videoLineCanvas = hdLine;
          } catch {
            videoLineCanvas = lineCanvas;
          }
        }
      }

      const result = await exportAnimatedLoopVideo({
        paintCanvas,
        lineArtCanvas: videoLineCanvas,
        fxStrokes: fxStrokesRef.current,
        paper,
        baseWidth: CANVAS_W,
        baseHeight: CANVAS_H,
        outWidth: 1080,
        outHeight: 1440,
        fps: 30,
      });

      const blobUrl = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${(title.trim() || 'artwork')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-animated-loop.${result.extension}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
    } catch (err) {
    } finally {
      setExporting(false);
    }
  };

  const handleClearPaint = () => {
    const canvas = paintCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    fxStrokesRef.current = [];
    activeFxStrokeRef.current = null;
    setHasAnimatedFx(false);
    drawFxCanvasNow(fxTimeSecRef.current);
    pushHistorySnapshot();
    setShowClearConfirm(false);
  };

  const handleStepZoom = (direction: 1 | -1) => {
    const startZoom = zoomRef.current;
    const factor = direction > 0 ? 1.38 : 1 / 1.38;
    const nextZoom = clampZoom(startZoom * factor);
    const rawPan = computeFocalZoomPan({
      startZoom,
      nextZoom,
      startPanX: panRef.current.x,
      startPanY: panRef.current.y,
      startRotDeg: rotationRef.current,
      nextRotDeg: rotationRef.current,
      focalRelX: 0,
      focalRelY: 0,
    });
    const nextPan = clampPan(rawPan, nextZoom, rotationRef.current);
    zoomRef.current = nextZoom;
    panRef.current = nextPan;
    setZoom(nextZoom);
    setPan(nextPan);
  };

  const handleNudgeRotation = (deltaDeg: number) => {
    const nextRot = snapAngleNearCardinals(normalizeAngleDeg(rotationRef.current + deltaDeg), 2);
    rotationRef.current = nextRot;
    setRotation(nextRot);
  };

  const showMiniNavigator = zoom > 1.65;
  const scratchBadge = getScratchBadgeProps();

  const overflowItems: StudioOverflowItem[] = [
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
    ...(refPreviewUrl
      ? [
          {
            id: 'pip',
            label: showRefPip ? 'Hide Reference PiP' : 'Show Reference PiP',
            active: showRefPip,
            icon: <Eye className="w-4 h-4" />,
            onClick: () => setShowRefPip((v) => !v),
          },
        ]
      : []),
    {
      id: 'shortcuts',
      label: 'Shortcuts & Accessibility (?)',
      icon: <HelpCircle className="w-4 h-4" />,
      onClick: () => setShowShortcuts(true),
    },
    {
      id: 'theme',
      label: isDarkMode ? 'Light Mode' : 'Dark Mode',
      keepOpen: true,
      icon: isDarkMode ? <Sun className="w-4 h-4 text-[#F2C76E]" /> : <Moon className="w-4 h-4" />,
      onClick: onToggleDarkMode,
    },
    {
      id: 'focus',
      label: 'Focus Mode',
      icon: <Maximize2 className="w-4 h-4" />,
      onClick: () => {
        setShowBrushLibrary(false);
        setFocusMode(true);
      },
    },
  ];

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#ECE8E0] dark:bg-[#0F0E0D] overflow-hidden select-none transition-colors">
      {saveFailed && (
        <div role="alert" className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 rounded-xl bg-red-900 text-white px-4 py-2 shadow-lg">
          Save failed · Keep this page open
          <button className="underline min-h-11" onClick={() => void handleSaveProject()}>Retry</button>
        </div>
      )}
      {/* Studio Top Bar (Hidden in Focus Mode) */}
      {!focusMode && (
        <header className="h-14 sm:h-16 bg-[#FAF9F7] dark:bg-[#181715] border-b border-[#DFDBD2] dark:border-[#2C2926] px-2 sm:px-5 flex items-center justify-between gap-1 sm:gap-2 shrink-0 z-40 transition-colors">
          {/* Left: Back + Editable Title */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => void handleExitStudio()}
              aria-label="Back to Home"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <input
              type="text"
              value={title}
              maxLength={120}
              onChange={(e) => handleTitleChange(e.target.value)}
              aria-label="Artwork title"
              className="hidden sm:block min-w-0 flex-1 max-w-[160px] lg:max-w-[210px] min-h-[40px] px-2.5 py-1 rounded-lg bg-transparent hover:bg-white dark:hover:bg-[#242220] focus:bg-white dark:focus:bg-[#242220] border border-transparent focus:border-[#1E4D3B] dark:focus:border-[#74C6A3] font-display text-base sm:text-lg font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate focus:outline-none"
            />
            {scratchBadge.visible && (
              <span
                title={scratchBadge.title}
                className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 shrink-0"
              >
                {scratchBadge.label}
              </span>
            )}
          </div>

          {/* Center: Undo, Redo, Zoom, Rotation & Pencil Mode */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="flex items-center bg-[#EFECE6] dark:bg-[#242220] p-1 rounded-xl">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                title="Undo (2-finger tap or Cmd+Z)"
                aria-label="Undo"
                className="min-w-[40px] min-h-[38px] rounded-lg flex items-center justify-center text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-white dark:hover:bg-[#312E2A] disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                title="Redo (3-finger tap or Cmd+Shift+Z)"
                aria-label="Redo"
                className="min-w-[40px] min-h-[38px] rounded-lg flex items-center justify-center text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-white dark:hover:bg-[#312E2A] disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>

            <div className="hidden lg:flex items-center bg-[#EFECE6] dark:bg-[#242220] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => handleStepZoom(-1)}
                aria-label="Zoom out"
                title="Zoom out"
                className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-white dark:hover:bg-[#312E2A] cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetView}
                title="Reset zoom (up to 1200%), rotation, and center"
                className="min-h-[36px] px-2 text-xs font-medium text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums hover:bg-white dark:hover:bg-[#312E2A] rounded-lg cursor-pointer whitespace-nowrap"
              >
                {Math.round(zoom * 100)}%
                {Math.abs(rotation) >= 1 ? ` · ${Math.round(rotation)}°` : ''}
              </button>
              <button
                type="button"
                onClick={() => handleStepZoom(1)}
                aria-label="Zoom in"
                title="Zoom in up to 1200%"
                className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-white dark:hover:bg-[#312E2A] cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <div className="hidden lg:flex items-center bg-[#EFECE6] dark:bg-[#242220] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => handleNudgeRotation(-15)}
                title="Rotate page left (or twist with two fingers)"
                aria-label="Rotate left"
                className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-white dark:hover:bg-[#312E2A] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNudgeRotation(15)}
                title="Rotate page right (or twist with two fingers)"
                aria-label="Rotate right"
                className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-white dark:hover:bg-[#312E2A] cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>

            {hasAnimatedFx && (
              <button
                type="button"
                onClick={() => setFxPlaying((v) => !v)}
                title={fxPlaying ? 'Pause Light FX animations' : 'Play Light FX animations'}
                aria-label={fxPlaying ? 'Pause Light FX animations' : 'Play Light FX animations'}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  fxPlaying
                    ? 'bg-[#F5EBD6] dark:bg-[#3A2D18] text-[#7A4B0C] dark:text-[#F0C16B] border-[#DFC798] dark:border-[#6B5125] hover:bg-[#EFE1C2] dark:hover:bg-[#47371E]'
                    : 'bg-white dark:bg-[#22201E] text-[#5C574F] dark:text-[#B5AEA4] border-[#DFDBD2] dark:border-[#322F2B] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                }`}
              >
                {fxPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span className="hidden lg:inline">{fxPlaying ? 'Live FX' : 'Paused'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setApplePencilOnly((v) => !v)}
              title="Palm Rejection: Only Apple Pencil draws; fingers only pinch-zoom, rotate, and pan"
              className={`hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                applePencilOnly
                  ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                  : 'bg-white dark:bg-[#22201E] text-[#5C574F] dark:text-[#B5AEA4] border-[#DFDBD2] dark:border-[#322F2B] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">
                {applePencilOnly ? 'Pencil Only' : 'Pencil + Touch'}
              </span>
            </button>
          </div>

          {/* Right: Theme Toggle, Focus Mode, Save, Mood, Finish & Palette Drawer Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {saveNotice && (
              <span role="status" className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 bg-white dark:bg-stone-900 rounded-xl p-2 inline-flex items-center gap-1 text-xs font-medium text-[#1E4D3B] dark:text-[#74C6A3] mr-1 whitespace-nowrap">
                {saveNotice.startsWith('Saved') && <Check className="w-3.5 h-3.5" />}
                {saveNotice}
              </span>
            )}

            <button
              type="button"
              onClick={cycleAmbientAudio}
              title={`Ambient Soundscape: ${AMBIENT_SOUNDSCAPES.find((s) => s.id === ambientAudioMode)?.label || 'Off'} (tap to cycle)`}
              aria-label={`Cozy ambient soundscape: ${AMBIENT_SOUNDSCAPES.find((s) => s.id === ambientAudioMode)?.label || 'Off'}`}
              className={`hidden lg:inline-flex min-h-[42px] px-2.5 rounded-xl border text-xs font-medium items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                ambientAudioMode !== 'off'
                  ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3]'
                  : 'border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#5C574F] dark:text-[#E7DFD2] hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926]'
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

            {refPreviewUrl && (
              <button
                type="button"
                onClick={() => setShowRefPip((v) => !v)}
                title="Toggle Draggable Reference Preview"
                aria-label="Toggle Reference Preview"
                aria-pressed={showRefPip}
                className={`hidden lg:inline-flex min-w-[42px] min-h-[42px] rounded-xl border transition-colors items-center justify-center cursor-pointer shrink-0 ${
                  showRefPip
                    ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3]'
                    : 'border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#5C574F] dark:text-[#E7DFD2] hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926]'
                }`}
              >
                <Eye className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              title="Keyboard Shortcuts & Accessibility (?)"
              aria-label="Keyboard shortcuts and accessibility preferences"
              className="hidden lg:inline-flex min-w-[42px] min-h-[42px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#5C574F] dark:text-[#E7DFD2] hover:text-[#1F1D1B] dark:hover:text-white hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926] transition-colors items-center justify-center cursor-pointer shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-pressed={isDarkMode}
              className="hidden lg:inline-flex min-w-[42px] min-h-[42px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#5C574F] dark:text-[#E7DFD2] hover:text-[#1F1D1B] dark:hover:text-white hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926] transition-colors items-center justify-center cursor-pointer shrink-0"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-[#F2C76E]" /> : <Moon className="w-4 h-4" />}
            </button>

            <StudioOverflowMenu
              items={overflowItems}
              isDarkMode={isDarkMode}
              align="right"
              className="lg:hidden"
            />

            <button
              type="button"
              onClick={() => {
                setShowBrushLibrary(false);
                setFocusMode(true);
              }}
              title="Focus Mode — Hide toolbars for full-screen coloring"
              aria-label="Enter Focus Mode"
              className="hidden md:inline-flex min-w-[42px] min-h-[42px] px-2.5 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926] transition-colors items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-4 h-4" />
              <span className="hidden xl:inline text-xs font-medium">Focus</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveProject()}
              disabled={saving || pageLoading}
              className="min-h-[42px] min-w-[42px] px-2.5 sm:px-3.5 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#1F1D1B] dark:text-[#F3F0EA] text-xs font-semibold hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />
              <span className="hidden sm:inline-block w-14">{saving ? 'Saving…' : 'Save'}</span>
            </button>

            <div className="hidden md:block relative" data-studio-overlay="true">
              <button
                type="button"
                onClick={() => setShowMoodPopover((v) => !v)}
                aria-expanded={showMoodPopover}
                aria-haspopup="menu"
                title="60fps Seasonal Atmosphere"
                className={`relative min-h-[44px] min-w-[44px] px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  ambientMood !== 'none'
                    ? 'border-[#C89132] bg-[#C89132]/15 text-[#7A5311] dark:text-[#F2C76E]'
                    : 'border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#5C574F] dark:text-[#B5AEA4] hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926]'
                }`}
              >
                <CloudSnow className="w-4 h-4" />
                <span className="hidden lg:inline">
                  {ambientMood === 'none'
                    ? 'Mood'
                    : AMBIENT_MOODS.find((m) => m.id === ambientMood)?.label}
                </span>
                {ambientMood !== 'none' && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#C89132]" />
                )}
              </button>

              {showMoodPopover && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    aria-hidden="true"
                    onClick={() => setShowMoodPopover(false)}
                  />
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#DFDBD2] dark:border-[#34302C] bg-[#FAF9F7]/98 dark:bg-[#1E1D1B]/98 backdrop-blur-xl shadow-xl dark:shadow-[0_16px_44px_rgba(0,0,0,0.65)] p-1.5 z-40"
                  >
                  <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7A746B] dark:text-[#9E978C]">
                    Seasonal Atmosphere (60fps)
                  </div>
                  {AMBIENT_MOODS.map((m) => {
                    const active = ambientMood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setAmbientMood(m.id);
                          setShowMoodPopover(false);
                          showSaveFeedback(
                            m.id === 'none' ? 'Atmosphere Off' : `Atmosphere: ${m.label}`,
                            1500
                          );
                        }}
                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1E4D3B] text-white'
                            : 'text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#EFECE5] dark:hover:bg-[#2B2926]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: m.accentHex }}
                          />
                          <span className="truncate">{m.label}</span>
                        </span>
                        {active && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowMoodPopover(false);
                setShowKeepsakeModal(true);
              }}
              title="Finish, Keepsake Polish & Timelapse Replay"
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-[#F2D399]" />
              <span className="hidden sm:inline">Finish</span>
            </button>

            <div className="w-px h-6 bg-[#DFDBD2] dark:bg-[#2F2C28] mx-0.5 hidden sm:block" aria-hidden="true" />

            {a11yPrefs.cvdAids && (
              <span className="hidden md:inline-flex items-center px-2 py-1 rounded-lg text-[11px] font-semibold bg-[#EFECE6] dark:bg-[#252320] text-[#1F1D1B] dark:text-[#F3F0EA] border border-[#DFDBD2] dark:border-[#322F2B] whitespace-nowrap">
                {describeHexColor(brush.color)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowPaletteDrawer((v) => !v)}
              aria-label="Toggle color palettes"
              className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                showPaletteDrawer
                  ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B]/10 dark:bg-[#74C6A3]/15 text-[#1E4D3B] dark:text-[#74C6A3]'
                  : 'border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] text-[#1F1D1B] dark:text-[#F3F0EA]'
              }`}
            >
              <span
                className="w-5 h-5 rounded-full border border-black/15 dark:border-white/25"
                style={{ backgroundColor: brush.color }}
              />
            </button>
          </div>
        </header>
      )}

      {/* Main Workspace Area */}
      <div
        className={`flex-1 flex ${
          a11yPrefs.leftHanded ? 'flex-row-reverse' : 'flex-row'
        } min-h-0 relative overflow-hidden`}
      >
        {/* Left Compact Favorites Rail (Hidden in Focus Mode) */}
        {!focusMode && (
          <aside
            aria-label="Favorites Brush Rail"
            className="w-[76px] sm:w-[88px] bg-[#FAF9F7] dark:bg-[#181715] border-r border-[#DFDBD2] dark:border-[#2C2926] pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] px-2 flex flex-col items-center gap-1.5 [&>*]:shrink-0 overflow-y-auto studio-scroll shrink-0 z-30 transition-colors"
          >
            {/* Primary Brush Library Drawer Trigger */}
            <button
              type="button"
              onClick={() => setShowBrushLibrary((v) => !v)}
              aria-expanded={showBrushLibrary}
              title={`Open full ${BRUSH_PRESETS.length}-brush Studio`}
              className={`w-full min-h-[52px] rounded-xl px-1 py-1.5 flex flex-col items-center justify-center gap-1 border transition-colors cursor-pointer shrink-0 ${
                showBrushLibrary
                  ? 'bg-[#1E4D3B] text-white border-[#1E4D3B] shadow-sm'
                  : 'bg-white dark:bg-[#23211F] text-[#1E4D3B] dark:text-[#74C6A3] border-[#D8D3C8] dark:border-[#35312D] hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26]'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span className="text-[10px] font-semibold leading-tight tracking-tight text-center">
                Brushes
              </span>
            </button>

            {/* Pinned Favorite Brushes */}
            <div className="w-full pt-1.5 mt-0.5 border-t border-[#E6E2DA] dark:border-[#2C2926] flex flex-col items-center gap-1">
              <span className="text-[9px] font-semibold uppercase tracking-[0.1em] leading-none mb-0.5 text-[#8A8378] dark:text-[#8E877D]">
                Favorites
              </span>
              {railFavoritePresets.map((preset) => {
                const Icon = BRUSH_ICONS[preset.id];
                const active = brush.type === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectBrushType(preset.id)}
                    title={`${preset.label} — ${preset.description}`}
                    className={`relative w-full min-h-[48px] rounded-xl px-1 py-1.5 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      active
                        ? preset.isLightFx
                          ? 'bg-[#8F5B14] text-white shadow-sm'
                          : 'bg-[#1E4D3B] text-white shadow-sm'
                        : preset.isLightFx
                        ? 'text-[#6A4A1C] dark:text-[#E5B865] hover:bg-[#F5EBD6]/75 dark:hover:bg-[#3A2D18]/75 hover:text-[#4D330C] dark:hover:text-[#F6D38C]'
                        : 'text-[#5C574F] dark:text-[#B5AEA4] hover:bg-[#EFECE6] dark:hover:bg-[#282623] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px] font-medium leading-tight tracking-tight text-center">
                      {preset.shortLabel}
                    </span>
                    {preset.isAnimatedFx && !active && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#C8943A]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Recents (Last 4 Brushes) */}
            {recentBrushes.length > 0 && (
              <div className="w-full pt-1.5 mt-0.5 border-t border-[#E6E2DA] dark:border-[#2C2926] flex flex-col items-center gap-1">
                <span className="text-[9px] font-semibold uppercase tracking-[0.1em] leading-none mb-0.5 text-[#8A8378] dark:text-[#8E877D]">
                  Recent
                </span>
                <div className="grid grid-cols-2 gap-1 w-full">
                  {recentBrushes.map((bId) => {
                    const preset = BRUSH_PRESETS.find((p) => p.id === bId);
                    if (!preset) return null;
                    const Icon = BRUSH_ICONS[preset.id];
                    const active = brush.type === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => selectBrushType(preset.id)}
                        title={`Recent: ${preset.label}`}
                        aria-label={`Recent brush ${preset.label}`}
                        aria-pressed={active}
                        className={`h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1E4D3B] text-white shadow-sm'
                            : 'text-[#5C574F] dark:text-[#B5AEA4] bg-[#F3F0EA]/80 dark:bg-[#23211E] hover:bg-[#EFECE6] dark:hover:bg-[#282623]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Core Studio Tools */}
            <div className="w-full pt-2 mt-1 border-t border-[#E6E2DA] dark:border-[#2C2926] flex flex-col items-center gap-1">
              <span className="text-[9px] font-semibold uppercase tracking-[0.1em] leading-none mb-0.5 text-[#8A8378] dark:text-[#8E877D]">
                Tools
              </span>
              {hasLines && (
                <button
                  type="button"
                  onClick={toggleLock}
                  title="Color-Lock: Stay Inside the Lines (L)"
                  aria-label="Stay Inside the Lines Color-Lock"
                  aria-pressed={stayInLines}
                  className={`w-full min-h-[44px] rounded-xl px-1 py-1.5 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    stayInLines
                      ? 'bg-[#8F5B14] text-white shadow-sm'
                      : 'text-[#5C574F] dark:text-[#B5AEA4] hover:bg-[#EFECE6] dark:hover:bg-[#282623] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                  }`}
                >
                  <Lock className="w-4 h-4" />
                  <span className="text-[10px] font-medium leading-tight tracking-tight text-center">
                    {stayInLines ? 'Stay in Lines' : 'Freehand'}
                  </span>
                </button>
              )}
              {coreToolPresets.map((preset) => {
                const Icon = BRUSH_ICONS[preset.id];
                const active = brush.type === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      preset.id === 'eraser' && active
                        ? selectBrushType(lastDrawBrushRef.current)
                        : selectBrushType(preset.id)
                    }
                    title={
                      preset.id === 'eraser'
                        ? 'Eraser / Tap again or press E for Last Brush'
                        : `${preset.label} — ${preset.description}`
                    }
                    aria-label={preset.label}
                    aria-pressed={active}
                    className={`w-full min-h-[46px] rounded-xl px-1 py-1.5 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#1E4D3B] text-white shadow-sm'
                        : 'text-[#5C574F] dark:text-[#B5AEA4] hover:bg-[#EFECE6] dark:hover:bg-[#282623] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px] font-medium leading-tight tracking-tight text-center">
                      {preset.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="w-full pt-2 mt-auto border-t border-[#E6E2DA] dark:border-[#2C2926] flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetView}
                title="Reset zoom, rotation, and center page"
                className="w-full min-h-[44px] rounded-xl text-[#5C574F] dark:text-[#B5AEA4] hover:bg-[#EFECE6] dark:hover:bg-[#282623] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] flex flex-col items-center justify-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
                <span className="text-[10px] font-medium leading-none">Fit</span>
              </button>
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                title="Clear all paint strokes"
                className="w-full min-h-[44px] rounded-xl text-[#7A746B] dark:text-[#9E978C] hover:bg-[#B5384B]/10 dark:hover:bg-[#B5384B]/20 hover:text-[#B5384B] dark:hover:text-[#F4909F] flex flex-col items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span className="text-[10px] font-medium leading-none">Clear</span>
              </button>
            </div>
          </aside>
        )}

        {/* Slide-Out 36-Brush Library Drawer */}
        {!focusMode && (
          <BrushLibraryDrawer
            open={showBrushLibrary}
            activeBrushType={brush.type}
            activeColor={brush.color}
            favorites={favoriteBrushes} recent={recentBrushes}
            onSelectBrush={selectBrushType}
            onToggleFavorite={handleToggleFavorite}
            onResetFavorites={handleResetFavorites}
            onClose={() => setShowBrushLibrary(false)}
          />
        )}

        <div className="flex-1 min-w-0 flex flex-col min-h-0">
        {/* Center Drafting Board & 4-Layer Canvas (Full-Area Multi-Touch & Focal Zoom) */}
        <div
          ref={viewportRef}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerLeave={hideHover}
          onPointerUp={handleViewportPointerUpOrCancel}
          onPointerCancel={handleViewportPointerUpOrCancel}
          onLostPointerCapture={handleViewportPointerUpOrCancel}
          onDoubleClick={handleViewportDoubleClick}
          className="flex-1 min-h-0 [container-type:size] relative flex items-center justify-center overflow-hidden p-2 touch-none dark:bg-[radial-gradient(circle_at_center,#191816_0%,#0C0B0A_78%)]"
        >
          {/* Mini Corner Navigator (auto-appears when zoomed in beyond 165%) */}
          <MiniNavigator
            visible={showMiniNavigator && !showBrushLibrary}
            zoom={zoom}
            pan={pan}
            rotation={rotation}
            paintCanvasRef={paintCanvasRef}
            fxCanvasRef={fxCanvasRef}
            lineArtCanvasRef={lineArtCanvasRef}
            viewportRef={viewportRef}
            paperContainerRef={paperContainerRef}
            paper={paper}
            snapshotVersion={minimapVersion}
            onPanTo={(nextPan) => {
              const clamped = clampPan(nextPan, zoomRef.current, rotationRef.current);
              panRef.current = clamped;
              setPan(clamped);
            }}
            onResetView={handleResetView}
          />

          {showRefPip && refPreviewUrl && (
            <div
              style={{
                transform: `translate3d(${refPipPos.x}px, ${refPipPos.y}px, 0)`,
                opacity: refPipOpacity,
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if ((e.target as HTMLElement).closest('button')) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                refPipDragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: refPipPos.x,
                  origY: refPipPos.y,
                };
              }}
              onPointerMove={(e) => {
                e.stopPropagation();
                const d = refPipDragRef.current;
                if (!d) return;
                const vp = viewportRef.current;
                const boundX = Math.max(80, (vp?.clientWidth || 600) - 160);
                const boundY = Math.max(80, (vp?.clientHeight || 600) - 210);
                setRefPipPos({
                  x: Math.max(-boundX, Math.min(boundX, d.origX + (e.clientX - d.startX))),
                  y: Math.max(-boundY, Math.min(boundY, d.origY + (e.clientY - d.startY))),
                });
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                refPipDragRef.current = null;
              }}
              className={`absolute top-3 ${
                a11yPrefs.leftHanded ? 'right-3' : 'left-3'
              } z-30 w-[140px] rounded-2xl border border-[#DFDBD2] dark:border-[#322F2B] bg-[#FAF9F7]/95 dark:bg-[#1E1C1A]/95 shadow-xl overflow-hidden touch-none cursor-grab active:cursor-grabbing select-none`}
            >
              <div className="flex items-center justify-between px-2 py-1 border-b border-[#E6E2DA] dark:border-[#2C2926] text-[10px] font-semibold">
                <span>Reference</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRefPipOpacity((o) => (o === 1 ? 0.6 : 1))}
                    className="px-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    title="Toggle Reference Opacity"
                  >
                    {Math.round(refPipOpacity * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRefPip(false)}
                    aria-label="Close reference preview"
                    className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <img
                src={refPreviewUrl}
                alt="Reference line art"
                draggable={false}
                className="w-full h-[180px] object-contain bg-white p-1 pointer-events-none"
              />
            </div>
          )}

          {/* Discreet Floating Controls when Focus Mode is active */}
          {focusMode && (
            <div
              data-studio-overlay="true"
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-3 right-3 z-30 bg-[#FAF9F7]/94 dark:bg-[#1B1A18]/94 backdrop-blur-md border border-[#DFDBD2] dark:border-[#34302C] rounded-xl shadow-md dark:shadow-[0_10px_28px_rgba(0,0,0,0.6)] p-1.5 flex items-center gap-1"
            >
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                aria-label="Undo"
                title="Undo"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-white dark:hover:bg-[#2C2A26] disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                aria-label="Redo"
                title="Redo"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-white dark:hover:bg-[#2C2A26] disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetView}
                aria-label="Fit and level page"
                title="Reset zoom and rotation"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5C574F] dark:text-[#B5AEA4] hover:bg-white dark:hover:bg-[#2C2A26] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-pressed={isDarkMode}
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5C574F] dark:text-[#E7DFD2] hover:bg-white dark:hover:bg-[#2C2A26] cursor-pointer"
              >
                {isDarkMode ? <Sun className="w-4 h-4 text-[#F2C76E]" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setFocusMode(false)}
                className="min-h-[40px] px-3 rounded-lg bg-[#1E4D3B] text-white text-xs font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Show Tools</span>
              </button>
            </div>
          )}

          {/* Paper Canvas Container with Focal Pinch-Zoom (up to 1200%), Rotation & Floating White-Glow Facade Border in Dark Mode */}
          <div
            ref={paperContainerRef}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom}) rotate(${rotation}deg)`,
              transformOrigin: 'center center',
            }}
            className={`relative aspect-[3/4] ${
              focusMode
                ? 'w-[min(100%,75cqh,720px)] max-h-full'
                : 'w-[min(100%,75cqh,640px)] max-h-full'
            } h-auto shrink-0 rounded-lg overflow-hidden border border-[#DCD6CB] dark:border-white/60 shadow-[0_14px_40px_rgba(31,29,27,0.14)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.68),0_0_24px_rgba(255,255,255,0.32),0_0_64px_rgba(255,253,248,0.18),0_28px_64px_rgba(0,0,0,0.82)] transition-[box-shadow,border-color] duration-300`}
          >
            {/* Keep the selected surface outside the editable pixels. */}
            <div className="absolute inset-0 pointer-events-none" data-paper={paper} style={surfaceStyle} />

            {/* Layer 1: Interactive Paint Canvas (Classic, Metals, Rust, Nature, Cozy, Whimsy, Gel Pen) */}
            <canvas
              ref={paintCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="studio-canvas-surface relative w-full h-full block cursor-crosshair"
            />

            {/* Layer 1.5: Pooled Buffered Stroke Live Preview (Glaze + Color-Lock) */}
            <canvas
              ref={strokePreviewCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Layer 2: 60fps Animated Light FX Layer (Flame, Water Shimmer, Glitter, Sparkles, Glow, Butterflies) */}
            <canvas
              ref={fxCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Layer 3: Crisp Black Ink Line Art Overlay (always protected on top!) */}
            <canvas
              ref={lineArtCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {guide.visible && <PerspectiveGrid guide={guide} width={CANVAS_W} height={CANVAS_H} />}
            {/* Apple Pencil Hover Brush Ring */}
            {hoverRing.visible && brush.type !== 'fill' && brush.type !== 'eyedropper' && (
              <svg
                viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <circle
                  cx={hoverRing.x}
                  cy={hoverRing.y}
                  r={Math.max(2, brush.size / 2)}
                  fill="none"
                  stroke={brush.type === 'eraser' ? '#C05621' : '#1E4D3B'}
                  strokeWidth={Math.max(1.2, 1.5 / Math.max(1, zoom))}
                  strokeDasharray={brush.type === 'eraser' ? '5 4' : undefined}
                  opacity={0.85}
                />
              </svg>
            )}

            {/* Live Drag-Directed Fade Vector Guide */}
            {fadeDragGuide && (
              <svg
                viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <line
                  x1={fadeDragGuide.startX}
                  y1={fadeDragGuide.startY}
                  x2={fadeDragGuide.endX}
                  y2={fadeDragGuide.endY}
                  stroke="#1E4D3B"
                  strokeWidth={3}
                  strokeDasharray="8 6"
                  strokeLinecap="round"
                />
                <circle
                  cx={fadeDragGuide.startX}
                  cy={fadeDragGuide.startY}
                  r={8}
                  fill={brush.color}
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                />
                <circle
                  cx={fadeDragGuide.endX}
                  cy={fadeDragGuide.endY}
                  r={6}
                  fill="#FAF9F7"
                  stroke="#1E4D3B"
                  strokeWidth={2.5}
                />
              </svg>
            )}

            {pageLoading && (
              <div className="absolute inset-0 bg-[#FAF9F7]/90 dark:bg-[#1B1A18]/90 flex items-center justify-center">
                <span className="text-sm font-medium text-[#1E4D3B] dark:text-[#74C6A3]">
                  {loadFailed ? 'Could not open all layers. Go Back and retry. Your original is unchanged.' : 'Preparing your coloring page…'}
                </span>
              </div>
            )}
          </div>
        </div>
          {/* Floating Compact Brush Slider Bar at Bottom of Canvas (Hidden in Focus Mode) */}
          {!focusMode && (
            <div
              data-studio-overlay="true"
              onPointerDown={(e) => e.stopPropagation()}
              className="relative mx-auto shrink-0 mb-[max(0.5rem,env(safe-area-inset-bottom))] z-20 bg-[#FAF9F7]/96 dark:bg-[#1B1A18]/96 border border-[#DFDBD2] dark:border-[#34302C] rounded-2xl shadow-lg dark:shadow-[0_14px_36px_rgba(0,0,0,0.65)] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:gap-4 w-max max-w-[calc(100%-16px)]"
            >
              <button
                type="button"
                onClick={() => setShowBrushLibrary((v) => !v)}
                className="flex items-center gap-2 shrink-0 text-left cursor-pointer group min-h-[40px]"
                title={`Tap to browse all ${BRUSH_PRESETS.length} brushes`}
              >
                <span
                  className={`w-6 h-6 rounded-full border shrink-0 ${
                    activePreset.isLightFx
                      ? 'border-[#C8943A] ring-2 ring-[#F2D399]/70'
                      : 'border-black/15 dark:border-white/25'
                  }`}
                  style={{
                    backgroundColor:
                      brush.type === 'blender'
                        ? '#D6D0C4'
                        : brush.type === 'eraser'
                        ? '#FFFFFF'
                        : brush.color,
                  }}
                />
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] group-hover:text-[#1E4D3B] dark:group-hover:text-[#74C6A3] whitespace-nowrap">
                    {activePreset.label}
                  </p>
                  <p ref={pressureLabelRef} className="text-[10px] text-[#6B655D] dark:text-[#A39C92] whitespace-nowrap tabular-nums">
                    {livePressure > 0
                      ? `Pressure ${Math.round(livePressure * 100)}%`
                      : activePreset.isBlender
                      ? 'Drag slowly across colors'
                      : activePreset.isAnimatedFx
                      ? 'Animated Light FX · Lives over paint'
                      : activePreset.isLightFx
                      ? 'Highlight Gel · Pops over color'
                      : brush.pressureSensitivity
                      ? 'Pressure reactive'
                      : 'Fixed stroke'}
                  </p>
                </div>
              </button>

              {guide.visible && guide.snap !== 'off' && brush.type !== 'fill' && (
                <button type="button" className="text-xs rounded-lg border px-2 min-h-10"
                  onClick={() => setGuide({...guide, snap:'off'})}>
                  Snap {guide.snap} · Turn off
                </button>
              )}
              {/* Magic Fill Mode Selector Bar */}
              {brush.type === 'fill' && !focusMode && (
                <div role="group" aria-label="Fill mode" className="flex items-center max-w-full overflow-x-auto gap-1">
                  <select className="sm:hidden min-h-11 rounded-lg px-3 bg-transparent text-sm" aria-label="Fill effect"
                    value={magicFillMode} onChange={e => setMagicFillMode(e.target.value as MagicFillMode)}>
                    {fillModes.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select>
                  {fillModes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMagicFillMode(m.id)}
                      aria-pressed={magicFillMode === m.id}
                      className={`hidden sm:block shrink-0 min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        magicFillMode === m.id
                          ? 'bg-[#1E4D3B] text-white shadow-xs'
                          : 'text-[#5C574F] dark:text-[#B5AEA4] hover:bg-[#EFECE5] dark:hover:bg-[#2A2825]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}

              {brush.type === 'fill' && magicFillMode === 'fade' && (
                <div role="group" aria-label="Fade colors" className="flex gap-2 items-center text-xs">
                  <label className="flex gap-1 items-center">Start
                    <input className="w-9 h-9 bg-transparent" type="color" value={brush.color}
                      onChange={e => selectColor(e.target.value)} />
                  </label>
                  <label className="flex gap-1 items-center">End
                    <input className="w-9 h-9 bg-transparent" type="color" value={fadeEnd ?? fadeCompanion(brush.color)}
                      onChange={e => setFadeEnd(e.target.value.toUpperCase())} />
                  </label>
                  <HexField label="Fade end hex" color={fadeEnd ?? fadeCompanion(brush.color)} select={setFadeEnd} />
                  <button type="button" aria-pressed={!fadeEnd} className="underline min-h-10"
                    onClick={() => setFadeEnd(undefined)}>Auto</button>
                </div>
              )}
              {styles && (
                <select
                  aria-label={activePreset.label + ' style'}
                  className="shrink-0 rounded-xl border border-[#DFDBD2] bg-transparent px-2 py-2 text-xs font-semibold dark:border-[#34302C] dark:bg-[#1B1A18]"
                  value={brush.styles?.[brush.type] ?? 0}
                  onChange={(e) => {
                    const index = Number(e.currentTarget.value);
                    try { localStorage.setItem('hh_style_' + brush.type, String(index)); } catch {}
                    setBrush((b) => ({ ...b, styles: { ...b.styles, [b.type]: index } }));
                  }}
                >
                  {styles.map((name, index) => <option key={name} value={index}>{name}</option>)}
                </select>
              )}
              {brush.type === 'oil' && (
                <select
                  aria-label="Oil style"
                  className="shrink-0 rounded-xl border border-[#DFDBD2] bg-transparent px-2 py-2 text-xs font-semibold dark:border-[#34302C] dark:bg-[#1B1A18]"
                  value={brush.oilStyle ?? 'classic'}
                  onChange={(e) => {
                    const oilStyle = e.currentTarget.value as BrushSettings['oilStyle'];
                    setBrush((b) => ({ ...b, oilStyle }));
                  }}
                >
                  <option value="classic">Classic Oils</option>
                  <option value="glaze">Glaze</option>
                  <option value="impasto">Impasto</option>
                </select>
              )}
              {brush.type === 'pen' && (
                <>
                  <select
                    aria-label="Pen style"
                    className="shrink-0 rounded-xl border border-[#DFDBD2] bg-transparent px-2 py-2 text-xs font-semibold dark:border-[#34302C] dark:bg-[#1B1A18]"
                    value={brush.penStyle ?? 'fine'}
                    onChange={(e) => {
                      const penStyle = e.currentTarget.value as BrushSettings['penStyle'];
                      setBrush((b) => ({ ...b, penStyle }));
                    }}
                  >
                    <option value="fine">Fineliner</option>
                    <option value="dip">Dip Pen</option>
                    <option value="brush">Brush Pen</option>
                  </select>
                  {brush.penStyle === 'brush' && (
                    <label className="flex items-center gap-2 shrink-0 text-[11px] font-medium">
                      Ink Load
                      <input
                        aria-label="Ink Load"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={brush.inkLoad ?? 50}
                        onChange={(e) => {
                          const inkLoad = e.currentTarget.valueAsNumber;
                          setBrush((b) => ({ ...b, inkLoad }));
                        }}
                        className="w-24 studio-slider"
                      />
                      <span className="w-7 font-semibold tabular-nums">{brush.inkLoad ?? 50}</span>
                    </label>
                  )}
                </>
              )}
              {stayInLines && isAnimatedFxBrush(brush.type) && (
                <button
                  type="button"
                  className="shrink-0 rounded-full border px-3 py-2 text-xs"
                  onClick={toggleLock}
                >
                  Use Freehand for FX
                </button>
              )}
              {(brush.type === 'pencil' || brush.type === 'marker') && (
                <button type="button"
                  className="shrink-0 rounded-full border px-3 py-2 text-xs aria-pressed:bg-[#1E4D3B] aria-pressed:text-white"
                  aria-pressed={!!(brush.type === 'pencil' ? brush.spacedPencil : brush.evenMarker)}
                  onClick={() => setBrush(b => b.type === 'pencil'
                    ? {...b, spacedPencil: !b.spacedPencil}
                    : {...b, evenMarker: !b.evenMarker})}>
                  {brush.type === 'pencil' ? 'Even grain' : 'Even ink'}
                </button>
              )}
              {brush.type !== 'fill' && brush.type !== 'eyedropper' && (
                <>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <label
                      htmlFor="brush-size-slider"
                      className="text-[11px] font-medium text-[#5C574F] dark:text-[#B5AEA4] whitespace-nowrap"
                    >
                      Size
                    </label>
                    <input
                      id="brush-size-slider"
                      type="range"
                      min={activePreset.minSize}
                      max={activePreset.maxSize}
                      value={brush.size}
                      onChange={(e) =>
                        setBrush((b) => ({ ...b, size: Number(e.target.value) }))
                      }
                      className="w-24 sm:w-28 studio-slider"
                    />
                    <span className="text-[11px] font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] w-7 text-right tabular-nums">
                      {brush.size}
                    </span>
                  </div>

                  {(brush.type === 'wetbloom' || brush.type === 'watercolorbloom' || (brush.type === 'watercolor' && !!brush.styles?.watercolor)) && (
                    <label className="flex items-center gap-2.5 shrink-0 text-[11px] font-medium">
                      Bloom
                      <input
                        aria-label="Bloom amount"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={brush.bloomAmount ?? 50}
                        onChange={(e) => {
                          const bloomAmount = e.currentTarget.valueAsNumber;
                          setBrush((b) => ({ ...b, bloomAmount }));
                        }}
                        className="w-24 sm:w-28 studio-slider"
                      />
                      <span className="w-7 text-right font-semibold tabular-nums">{brush.bloomAmount ?? 50}</span>
                    </label>
                  )}
                  {brush.type === 'blender' ? (
                    <div className="flex items-center gap-2.5 shrink-0">
                      <label
                        htmlFor="blend-strength-slider"
                        className="text-[11px] font-medium text-[#5C574F] dark:text-[#B5AEA4] whitespace-nowrap"
                      >
                        Blend
                      </label>
                      <input
                        id="blend-strength-slider"
                        type="range"
                        min={15}
                        max={92}
                        value={Math.round(brush.blendStrength * 100)}
                        onChange={(e) =>
                          setBrush((b) => ({
                            ...b,
                            blendStrength: Number(e.target.value) / 100,
                          }))
                        }
                        className="w-24 sm:w-28 studio-slider"
                      />
                      <span className="text-[11px] font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] w-8 text-right tabular-nums">
                        {Math.round(brush.blendStrength * 100)}%
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 shrink-0">
                      <label
                        htmlFor="brush-opacity-slider"
                        className="text-[11px] font-medium text-[#5C574F] dark:text-[#B5AEA4] whitespace-nowrap"
                      >
                        Opacity
                      </label>
                      <input
                        id="brush-opacity-slider"
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round(brush.opacity * 100)}
                        onChange={(e) =>
                          setBrush((b) => ({
                            ...b,
                            opacity: Number(e.target.value) / 100,
                          }))
                        }
                        className="w-24 sm:w-28 studio-slider"
                      />
                      <span className="text-[11px] font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] w-8 text-right tabular-nums">
                        {Math.round(brush.opacity * 100)}%
                      </span>
                    </div>
                  )}
                </>
              )}

              {/* Quick 5-step Shade Strip when palette drawer is tucked away */}
              {!showPaletteDrawer && activePreset.supportsColor && <HexField color={brush.color} select={selectColor} />}
              {!showPaletteDrawer && activePreset.supportsColor && (
                <div className="flex items-center gap-1.5 pl-3 border-l border-[#E6E2DA] dark:border-[#322F2B] shrink-0">
                  {autoShadeStrip.map((step) => {
                    const isActiveShade =
                      brush.color.toUpperCase() === step.hex.toUpperCase();
                    return (
                      <button
                        key={step.label}
                        type="button"
                        onClick={() => selectColor(step.hex, { keepShadeAnchor: true })}
                        title={`${step.label} (${step.hex})`}
                        aria-label={`Select ${step.label} shade`}
                        className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                          isActiveShade
                            ? 'scale-110 ring-2 ring-[#1E4D3B] dark:ring-[#74C6A3] ring-offset-1 dark:ring-offset-[#1B1A18] border-black/25 dark:border-white/30'
                            : 'border-black/15 dark:border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: step.hex }}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Right Collapsible Color Studio Drawer (Floating Popover on < lg Portrait/Split View, Docked on >= lg) */}
        {!focusMode && showPaletteDrawer && (
          <>
            <div
              className="fixed inset-0 z-20 bg-black/35 lg:hidden"
              onClick={() => setShowPaletteDrawer(false)}
              aria-hidden="true"
            />
            <aside
              aria-label="Color Palettes"
              className="fixed lg:static top-[calc(env(safe-area-inset-top)+4.25rem)] right-3 bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+4.75rem))] lg:inset-auto w-[min(320px,calc(100vw-24px))] lg:w-80 rounded-3xl lg:rounded-none border lg:border-0 lg:border-l border-[#DFDBD2] dark:border-[#2C2926] shadow-2xl lg:shadow-none bg-[#FAF9F7]/98 dark:bg-[#181715]/98 p-4 flex flex-col gap-5 overflow-y-auto studio-scroll shrink-0 z-30 lg:z-10 transition-colors"
            >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                Color Palettes
              </h2>
              <button
                type="button"
                onClick={() => setShowPaletteDrawer(false)}
                aria-label="Hide palettes"
                className="min-w-[44px] min-h-[44px] rounded-xl text-[#5C574F] dark:text-[#A8A196] hover:bg-[#EFECE6] dark:hover:bg-[#282623] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active Color & Custom Spectrum Picker */}
            <div className="bg-white dark:bg-[#22201E] rounded-2xl border border-[#E6E2DA] dark:border-[#322F2B] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-10 h-10 rounded-xl border border-black/15 dark:border-white/20 shrink-0"
                    style={{ backgroundColor: brush.color }}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
                      Active Pigment
                    </p>
                    <p className="text-xs text-[#6B655D] dark:text-[#A39C92] font-mono tabular-nums">
                      <HexField color={brush.color} select={selectColor} />
                    </p>
                  </div>
                </div>
                <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DFDBD2] dark:border-[#383430] text-xs font-medium text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26] flex items-center gap-1.5 cursor-pointer">
                  <span>Custom</span>
                  <input
                    type="color"
                    value={brush.color}
                    onChange={(e) => selectColor(e.target.value)}
                    aria-label="Pick custom color"
                    className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>

              <PinnedColors key={user?.uid ?? 'guest'} storageKey={'hh_pins_v1_' + (user?.uid ?? 'guest')}
                color={brush.color} select={selectColor} />
              {/* Auto Light-to-Dark Shading Strip (5 matching highlight -> shadow tones) */}
              <div className="pt-2.5 border-t border-[#F0ECE4] dark:border-[#302D29]">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-medium text-[#6B655D] dark:text-[#A39C92]">
                    Shading Strip
                  </p>
                  <span className="text-[10px] text-[#8E877D] dark:text-[#8E877D]">
                    Highlight → Shadow
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {autoShadeStrip.map((step) => {
                    const activeShade =
                      brush.color.toUpperCase() === step.hex.toUpperCase();
                    return (
                      <button
                        key={step.label}
                        type="button"
                        onClick={() => selectColor(step.hex, { keepShadeAnchor: true })}
                        title={`${step.label} (${step.hex})`}
                        className="flex flex-col items-center gap-1 group cursor-pointer"
                      >
                        <span
                          className={`w-full h-8 rounded-lg border transition-transform ${
                            activeShade
                              ? 'scale-[1.04] ring-2 ring-[#1E4D3B] dark:ring-[#74C6A3] ring-offset-1 dark:ring-offset-[#22201E] border-black/25 dark:border-white/30'
                              : 'border-black/15 dark:border-white/15 group-hover:scale-[1.04]'
                          }`}
                          style={{ backgroundColor: step.hex }}
                        />
                        <span className="text-[9px] font-medium text-[#6B655D] dark:text-[#A39C92] leading-none">
                          {step.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recent Swatches */}
              <div className="pt-2.5 border-t border-[#F0ECE4] dark:border-[#302D29]">
                <p className="text-[11px] font-medium text-[#6B655D] dark:text-[#A39C92] mb-2">
                  Recent Colors
                </p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {recentColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => selectColor(hex)}
                      aria-label={`Select color ${hex}`}
                      className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                        brush.color === hex
                          ? 'scale-110 ring-2 ring-[#1E4D3B] dark:ring-[#74C6A3] ring-offset-1 dark:ring-offset-[#22201E] border-black/20 dark:border-white/30'
                          : 'border-black/15 dark:border-white/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Curated Palette Selector */}
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {COLOR_PALETTES.map((pal) => {
                  const isCurrent = pal.id === activePaletteId;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => setActivePaletteId(pal.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#1E4D3B] text-white'
                          : 'bg-white dark:bg-[#22201E] border border-[#E6E2DA] dark:border-[#322F2B] text-[#5C574F] dark:text-[#B5AEA4] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
                      }`}
                    >
                      {pal.name}
                    </button>
                  );
                })}
              </div>

              <div className="bg-white dark:bg-[#22201E] rounded-2xl border border-[#E6E2DA] dark:border-[#322F2B] p-3.5">
                <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mb-3 leading-snug">
                  {activePalette.description}
                </p>
                <div className="grid grid-cols-4 gap-2.5">
                  {activePalette.colors.map((swatch) => {
                    const active =
                      brush.color.toUpperCase() === swatch.hex.toUpperCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => selectColor(swatch.hex)}
                        title={swatch.name}
                        className="flex flex-col items-center gap-1 group cursor-pointer"
                      >
                        <span
                          className={`w-11 h-11 rounded-full border transition-transform ${
                            active
                              ? 'scale-105 ring-2 ring-[#1E4D3B] dark:ring-[#74C6A3] ring-offset-2 dark:ring-offset-[#22201E] border-black/20 dark:border-white/30'
                              : 'border-black/15 dark:border-white/15 group-hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="text-[10px] text-[#5C574F] dark:text-[#B5AEA4] truncate max-w-[58px]">
                          {swatch.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Apple Pencil, Canvas & Paper Preferences */}
            <div className="pt-3 border-t border-[#E6E2DA] dark:border-[#2F2C28] space-y-2.5">
              <label className="flex items-center justify-between text-xs text-[#1F1D1B] dark:text-[#F3F0EA] cursor-pointer min-h-[36px]">
                <span>Bridge 1px gaps for Lock and Fill</span>
                <input type="checkbox" checked={bridgeGaps}
                  onChange={e => {
                    const source = barrierCacheRef.current;
                    if (!source) return;
                    bridgedRef.current = e.target.checked ? bridgeHairlines(source) : null;
                    setBridgeGaps(e.target.checked);
                  }}
                  className="w-4 h-4 accent-[#1E4D3B]" />
              </label>

              <label className="flex items-center justify-between text-xs cursor-pointer min-h-[36px]">
                <span>Dark Mode Canvas</span>
                <input
                  type="checkbox"
                  checked={isDarkMode}
                  onChange={onToggleDarkMode}
                  className="w-4 h-4 accent-[#1E4D3B]"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-[#1F1D1B] dark:text-[#F3F0EA] cursor-pointer min-h-[36px]">
                <span>Apple Pencil Pressure</span>
                <input
                  type="checkbox"
                  checked={brush.pressureSensitivity}
                  onChange={(e) =>
                    setBrush((b) => ({ ...b, pressureSensitivity: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#1E4D3B]"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-[#1F1D1B] dark:text-[#F3F0EA] cursor-pointer min-h-[36px]">
                <span>Palm Rejection (Pencil Only)</span>
                <input
                  type="checkbox"
                  checked={applePencilOnly}
                  onChange={(e) => setApplePencilOnly(e.target.checked)}
                  className="w-4 h-4 accent-[#1E4D3B]"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-[#1F1D1B] dark:text-[#F3F0EA] cursor-pointer min-h-[36px]">
                <span>Paper</span>
                <select aria-label="Paper type" value={paper}
                  className="max-w-[72%] rounded-lg border border-[#DFDBD2] px-2 py-2 dark:bg-[#1B1A18]"
                  disabled={pageLoading}
                  onChange={(event) => {
                    const next = paperOrDefault(event.currentTarget.value);
                    paperRef.current = next;
                    setPaper(next);
                    void persistCurrentState({ showToast: false });
                  }}>
                  {Object.entries(papers).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <GuideControls guide={guide} change={setGuide} />
            </div>
          </aside>
          </>
        )}
      </div>

      {/* Clear Paint Confirmation Modal */}
      {showClearConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1F1D1B]/55 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowClearConfirm(false)}
        >
          <div
            className="bg-white dark:bg-[#1E1D1B] rounded-2xl border border-[#E6E2DA] dark:border-[#34302C] max-w-sm w-full p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] mb-2">
              Clear all colors?
            </h3>
            <p className="text-sm text-[#5C574F] dark:text-[#A8A196] mb-6">
              This wipes your painted colors and Light FX while keeping the black line art
              intact. You can still tap Undo right after if you change your mind.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD2] dark:border-[#3A3631] text-sm font-medium text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearPaint}
                className="min-h-[44px] px-4 rounded-xl bg-[#B5384B] text-white text-sm font-semibold hover:bg-[#9E2E3F] cursor-pointer"
              >
                Clear Paint
              </button>
            </div>
          </div>
        </div>
      )}

      <FinishKeepsakeModal
        isOpen={showKeepsakeModal}
        title={title}
        timelapseFrames={timelapseFrames}
        presets={KEEPSAKE_PRESETS}
        lineTints={LINE_TINT_OPTIONS}
        selectedPreset={keepsakePreset}
        selectedLineTint={keepsakeLineTint}
        signatureText={keepsakeSignature}
        hasAnimatedFx={hasAnimatedFx}
        videoSupported={videoSupported}
        onExportHdPhoto={async (format) => {
          const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
          const dataUrl = await buildCompositedDataUrl(2400, 3200, mime, 0.95);
          if (!dataUrl) return;
          const res = await fetch(dataUrl);
          const blob = await res.blob();
          await shareOrDownloadBlob(
            blob,
            `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-hd.${format === 'jpeg' ? 'jpg' : 'png'}`,
            `${title} HD`
          );
        }}
        onExportFxLoopVideo={async (onProgress) => {
          if (!paintCanvasRef.current || !lineArtCanvasRef.current) return;
          const result = await exportAnimatedLoopVideo({
            paintCanvas: paintCanvasRef.current,
            lineArtCanvas: lineArtCanvasRef.current,
            fxStrokes: fxStrokesRef.current,
            paper,
            baseWidth: CANVAS_W,
            baseHeight: CANVAS_H,
            onProgress,
          });
          await shareOrDownloadBlob(
            result.blob,
            `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-loop.${result.extension}`,
            `${title} Animated Loop`
          );
        }}
        onSelectPreset={(id) => setKeepsakePreset(id as KeepsakePresetId)}
        onSelectLineTint={(id) => setKeepsakeLineTint(id as LineTintId)}
        onChangeSignature={setKeepsakeSignature}
        renderPreviewDataUrl={() => {
          if (!paintCanvasRef.current || !lineArtCanvasRef.current) return '';
          const comp = renderKeepsakeComposite({
            paper,
            paintCanvas: paintCanvasRef.current,
            lineArtCanvas: lineArtCanvasRef.current,
            fxCanvas: fxCanvasRef.current,
            preset: keepsakePreset,
            lineTint: keepsakeLineTint,
            signatureText: keepsakeSignature,
            dateText: new Date().toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
          });
          return comp.toDataURL('image/png');
        }}
        onShareOrDownloadPng={async () => {
          if (!paintCanvasRef.current || !lineArtCanvasRef.current) return;
          const comp = renderKeepsakeComposite({
            paper,
            paintCanvas: paintCanvasRef.current,
            lineArtCanvas: lineArtCanvasRef.current,
            fxCanvas: fxCanvasRef.current,
            preset: keepsakePreset,
            lineTint: keepsakeLineTint,
            signatureText: keepsakeSignature,
            dateText: new Date().toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
          });
          const blob = await new Promise<Blob | null>((res) => comp.toBlob(res, 'image/png'));
          if (blob) {
            await shareOrDownloadBlob(
              blob,
              `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-keepsake.png`,
              title
            );
          }
        }}
        onExportTimelapseVideo={async (speedMultiplier) => {
          const result = await exportTimelapseVideo({
            frames: timelapseFramesRef.current,
            width: 720,
            height: 960,
            fps: 30,
            frameDurationMs: Math.max(70, Math.round(240 / speedMultiplier)),
          });
          await shareOrDownloadBlob(
            result.blob,
            `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-timelapse.${result.extension}`,
            `${title} Timelapse`
          );
        }}
        onClose={() => setShowKeepsakeModal(false)}
      />

      <ShortcutsModal
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
        isDarkMode={isDarkMode}
        mode="studio"
      />
    </div>
  );
};
