import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Blend,
  Brush,
  Check,
  Download,
  Droplet,
  Droplets,
  Eraser,
  Flame,
  Gem,
  Highlighter,
  Maximize2,
  Minimize2,
  PaintBucket,
  Paintbrush,
  Palette,
  PenLine,
  PenTool,
  Pencil,
  Pipette,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BrushSettings,
  BrushType,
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
  resetBrushStrokeState,
  sampleCanvasColor,
  type StrokePoint,
} from '../lib/brushEngine';
import { renderRasterLineArtToOverlay } from '../lib/lineArtConverter';
import {
  generateSafeProjectId,
  loadLocalProjectHistory,
  saveLocalProjectHistory,
  saveProjectHybrid,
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
  mapClientPointToRotatedCanvas,
  normalizeAngleDeg,
  shortestAngleDeltaDeg,
  snapAngleNearCardinals,
} from '../lib/canvasTransform';
import { buildAutoShadeStrip } from '../lib/colorHarmonies';

interface ColoringStudioProps {
  session: StudioSession;
  user: User | null;
  onExit: () => void;
  onProjectSaved: (project: SavedProject) => void;
}

interface HistoryEntry {
  imageData: ImageData;
  dataUrl?: string;
}

const CANVAS_W = 900;
const CANVAS_H = 1200;
const CLOUD_AUTOSAVE_DEBOUNCE_MS = 1800;
const TITLE_AUTOSAVE_DEBOUNCE_MS = 650;

const ButterflyIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 6v13" />
    <path d="M12 8C9.2 3.5 3.5 3.5 3 8.5c-.4 3.4 3.5 5 9 3.2" />
    <path d="M12 8c2.8-4.5 8.5-4.5 9 .5.4 3.4-3.5 5-9 3.2" />
    <path d="M12 12c-4.5.6-7.2 3.6-5.2 6.8 1.4 2.2 4.3.7 5.2-2.6" />
    <path d="M12 12c4.5.6 7.2 3.6 5.2 6.8-1.4 2.2-4.3.7-5.2-2.6" />
    <path d="M10.5 5.5 9 3.5" />
    <path d="M13.5 5.5 15 3.5" />
  </svg>
);

const BRUSH_ICONS: Record<BrushType, React.FC<{ className?: string }>> = {
  marker: Highlighter,
  pencil: Pencil,
  pen: PenTool,
  crayon: Paintbrush,
  oil: Brush,
  watercolor: Droplets,
  pastel: Palette,
  gelpen: PenLine,
  glitter: Gem,
  sparkles: Sparkles,
  glow: Sun,
  fire: Flame,
  water: Droplet,
  butterflies: ButterflyIcon,
  blender: Blend,
  fill: PaintBucket,
  eraser: Eraser,
  eyedropper: Pipette,
};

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

export const ColoringStudio: React.FC<ColoringStudioProps> = ({
  session,
  user,
  onExit,
  onProjectSaved,
}) => {
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lineArtCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const encodeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineStateRef = useRef(createBrushEngineState());

  // Undo / Redo ImageData history stack (persists up to 10 undo & 10 redo snapshots)
  const historyStackRef = useRef<HistoryStackState<HistoryEntry>>(
    createEmptyHistoryStack<HistoryEntry>()
  );
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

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
  const pendingCloudPayloadRef = useRef<SaveProjectInput | null>(null);

  const [title, setTitle] = useState(session.title);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string>('');
  const [pageLoading, setPageLoading] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  userRef.current = user;
  sessionRef.current = session;
  onProjectSavedRef.current = onProjectSaved;

  // Brush & Color state
  const [brush, setBrush] = useState<BrushSettings>({
    type: 'marker',
    size: 28,
    opacity: 0.48,
    flow: 0.72,
    blendStrength: 0.65,
    color: '#9E2A3B',
    pressureSensitivity: true,
  });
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
  const [showPaletteDrawer, setShowPaletteDrawer] = useState(true);
  const [focusMode, setFocusMode] = useState(false);

  // iPad & Apple Pencil Ergonomics
  const [applePencilOnly, setApplePencilOnly] = useState(false);
  const [paperTextureOn, setPaperTextureOn] = useState(true);
  const [livePressure, setLivePressure] = useState<number>(0);

  // Viewport Zoom, Pan & Two-Finger Rotation state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const zoomRef = useRef(1);
  const rotationRef = useRef(0);
  zoomRef.current = zoom;
  rotationRef.current = rotation;

  const activePointersRef = useRef<Map<number, { x: number; y: number; type: string }>>(
    new Map()
  );
  const drawingPointerIdRef = useRef<number | null>(null);
  const lastStrokePointRef = useRef<StrokePoint | null>(null);
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    midX: number;
    midY: number;
    panX: number;
    panY: number;
    angleRad: number;
    rotation: number;
    rotationUnlocked: boolean;
  } | null>(null);
  const multiTapRef = useRef<{
    maxFingers: number;
    startTime: number;
    moved: boolean;
  } | null>(null);

  // High-Res Export options
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>('png');
  const [exportScale, setExportScale] = useState<2 | 3>(2);
  const [exporting, setExporting] = useState(false);

  const activePreset = useMemo(
    () => BRUSH_PRESETS.find((b) => b.id === brush.type) || BRUSH_PRESETS[0],
    [brush.type]
  );

  const activePalette = useMemo(
    () => COLOR_PALETTES.find((p) => p.id === activePaletteId) || COLOR_PALETTES[0],
    [activePaletteId]
  );

  const autoShadeStrip = useMemo(
    () => buildAutoShadeStrip(shadeAnchorColor),
    [shadeAnchorColor]
  );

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
      ctx.putImageData(entry.imageData, 0, 0);
      const url = c.toDataURL('image/png');
      entry.dataUrl = url;
      return url;
    },
    [getEncodeCanvas]
  );

  const decodeSnapshotToEntry = useCallback(
    async (dataUrl: string): Promise<HistoryEntry | null> => {
      if (!dataUrl) return null;
      try {
        const img = await loadHtmlImage(dataUrl);
        const c = getEncodeCanvas();
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        return {
          imageData: ctx.getImageData(0, 0, CANVAS_W, CANVAS_H),
          dataUrl,
        };
      } catch {
        return null;
      }
    },
    [getEncodeCanvas]
  );

  const buildFastThumbnailDataUrl = useCallback((): string => {
    if (!thumbCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 420;
      c.height = 560;
      thumbCanvasRef.current = c;
    }
    const out = thumbCanvasRef.current;
    const ctx = out.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, out.width, out.height);
    if (paintCanvasRef.current) {
      ctx.drawImage(paintCanvasRef.current, 0, 0, out.width, out.height);
    }
    if (lineArtCanvasRef.current) {
      ctx.drawImage(lineArtCanvasRef.current, 0, 0, out.width, out.height);
    }
    return out.toDataURL('image/jpeg', 0.78);
  }, []);

  const flushPendingCloudSync = useCallback(() => {
    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    const latestPayload = pendingCloudPayloadRef.current;
    const activeUser = userRef.current;
    if (!latestPayload || !activeUser || !activeUser.emailVerified) return;
    pendingCloudPayloadRef.current = null;

    localSaveChainRef.current = localSaveChainRef.current
      .catch(() => {})
      .then(async () => {
        const synced = await saveProjectHybrid(latestPayload, activeUser, {
          syncCloud: true,
          createdAtMs: createdAtMsRef.current,
        });
        onProjectSavedRef.current(synced);
      })
      .catch((err) => {
        console.warn('Cloud autosave sync skipped:', err);
      });
  }, []);

  const persistCurrentState = useCallback(
    (
      options: { syncCloudNow?: boolean; showToast?: boolean; isManual?: boolean } = {}
    ): Promise<void> => {
      const paintCanvas = paintCanvasRef.current;
      if (!paintCanvas) return Promise.resolve();

      const { syncCloudNow = false, showToast = true, isManual = false } = options;

      // Synchronously assign a stable projectId on first step so rapid strokes never fork records
      if (!projectIdRef.current) {
        projectIdRef.current = generateSafeProjectId();
      }
      hasUserEditedRef.current = true;

      const targetId = projectIdRef.current;
      const currentSession = sessionRef.current;
      const currentTitle = titleRef.current.trim() || 'Untitled Sketch';

      // Extract current state + up to 10 undo + up to 10 redo snapshots synchronously
      const historyWindow = extractPersistedHistoryWindow(
        historyStackRef.current,
        MAX_PERSISTED_UNDO,
        MAX_PERSISTED_REDO
      );

      const paintLayerDataUrl = historyWindow.currentEntry?.dataUrl
        ? historyWindow.currentEntry.dataUrl
        : paintCanvas.toDataURL('image/png');
      if (historyWindow.currentEntry && !historyWindow.currentEntry.dataUrl) {
        historyWindow.currentEntry.dataUrl = paintLayerDataUrl;
      }

      const undoSnapshots = historyWindow.undoEntries
        .map((entry) => ensureEntryDataUrl(entry))
        .filter(Boolean);
      const redoSnapshots = historyWindow.redoEntries
        .map((entry) => ensureEntryDataUrl(entry))
        .filter(Boolean);

      const thumbnailDataUrl = buildFastThumbnailDataUrl();

      const payload: SaveProjectInput = {
        id: targetId,
        title: currentTitle,
        category: currentSession.category,
        sourceType: currentSession.sourceType,
        stockPageId: currentSession.stockPageId,
        lineStyle: currentSession.lineStyle,
        thumbnailDataUrl,
        paintLayerDataUrl,
        customLineArtDataUrl: currentSession.customLineArtDataUrl,
      };

      pendingCloudPayloadRef.current = payload;

      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }

      if (isManual) {
        setSaving(true);
      }

      const task = localSaveChainRef.current
        .catch(() => {})
        .then(async () => {
          const activeUser = userRef.current;
          const saved = await saveProjectHybrid(payload, activeUser, {
            syncCloud: syncCloudNow,
            createdAtMs: createdAtMsRef.current,
          });
          await saveLocalProjectHistory(targetId, undoSnapshots, redoSnapshots);

          if (syncCloudNow && activeUser && activeUser.emailVerified) {
            pendingCloudPayloadRef.current = null;
          }

          onProjectSavedRef.current(saved);

          if (showToast) {
            if (isManual) {
              showSaveFeedback(
                saved.syncedToCloud ? 'Saved to Cloud' : 'Saved to Device',
                2600
              );
            } else {
              showSaveFeedback('Autosaved', 1500);
            }
          }
        })
        .catch((err) => {
          console.error('Save error:', err);
          if (isManual) {
            showSaveFeedback('Save failed', 2600);
          }
        })
        .finally(() => {
          if (isManual) {
            setSaving(false);
          }
        });

      localSaveChainRef.current = task;

      // Debounce cloud writes so rapid coloring strokes stay instant while still syncing to Firestore
      if (!syncCloudNow && userRef.current && userRef.current.emailVerified) {
        cloudSyncTimerRef.current = window.setTimeout(() => {
          cloudSyncTimerRef.current = null;
          flushPendingCloudSync();
        }, CLOUD_AUTOSAVE_DEBOUNCE_MS);
      }

      return task;
    },
    [buildFastThumbnailDataUrl, ensureEntryDataUrl, flushPendingCloudSync, showSaveFeedback]
  );

  const syncHistoryFlags = useCallback(() => {
    const { entries, index } = historyStackRef.current;
    setCanUndo(index > 0);
    setCanRedo(index >= 0 && index < entries.length - 1);
  }, []);

  const pushHistorySnapshot = useCallback(
    (autosave = true) => {
      const canvas = paintCanvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !ctx) return;

      const entry: HistoryEntry = {
        imageData: ctx.getImageData(0, 0, canvas.width, canvas.height),
      };
      historyStackRef.current = pushToHistoryStack(
        historyStackRef.current,
        entry,
        MAX_IN_MEMORY_HISTORY
      );
      syncHistoryFlags();

      if (autosave) {
        void persistCurrentState({ syncCloudNow: false, showToast: true });
      }
    },
    [persistCurrentState, syncHistoryFlags]
  );

  const handleUndo = useCallback(() => {
    const nextState = stepUndoInStack(historyStackRef.current);
    if (nextState.index === historyStackRef.current.index) return;
    const canvas = paintCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    historyStackRef.current = nextState;
    ctx.putImageData(nextState.entries[nextState.index].imageData, 0, 0);
    syncHistoryFlags();
    void persistCurrentState({ syncCloudNow: false, showToast: true });
  }, [persistCurrentState, syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    const nextState = stepRedoInStack(historyStackRef.current);
    if (nextState.index === historyStackRef.current.index) return;
    const canvas = paintCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    historyStackRef.current = nextState;
    ctx.putImageData(nextState.entries[nextState.index].imageData, 0, 0);
    syncHistoryFlags();
    void persistCurrentState({ syncCloudNow: false, showToast: true });
  }, [persistCurrentState, syncHistoryFlags]);

  // Keyboard shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, Escape exits Focus Mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocusMode(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Flush pending autosave / cloud sync if Safari hides or closes the tab
  useEffect(() => {
    const flushIfPending = () => {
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

  // Initialize Line Art Layer, Optional Saved Paint Layer, and Persisted 10-Undo / 10-Redo History
  useEffect(() => {
    let cancelled = false;

    const initLayers = async () => {
      setPageLoading(true);
      projectIdRef.current = session.projectId;
      createdAtMsRef.current = Date.now();
      titleRef.current = session.title;
      setTitle(session.title);
      hasUserEditedRef.current = Boolean(session.projectId);
      pendingCloudPayloadRef.current = null;

      const paintCanvas = paintCanvasRef.current;
      const lineCanvas = lineArtCanvasRef.current;
      if (!paintCanvas || !lineCanvas) return;

      const pCtx = paintCanvas.getContext('2d', { willReadFrequently: true });
      const lCtx = lineCanvas.getContext('2d', { willReadFrequently: true });
      if (!pCtx || !lCtx) return;

      pCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      lCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // Load Line Art Layer
      try {
        if (session.sourceType === 'stock' && session.stockPageId) {
          const stock = findStockPageById(session.stockPageId);
          if (stock) {
            const img = await loadHtmlImage(getStockPagePreviewUrl(stock));
            if (!cancelled) renderRasterLineArtToOverlay(img, lineCanvas);
          }
        } else if (session.sourceType === 'custom' && session.customLineArtDataUrl) {
          const img = await loadHtmlImage(session.customLineArtDataUrl);
          if (!cancelled) lCtx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        }
      } catch (err) {
        console.warn('Could not load line art overlay:', err);
      }

      // Restore previous paint layer when continuing a saved project
      if (session.initialPaintLayerDataUrl) {
        try {
          const savedPaint = await loadHtmlImage(session.initialPaintLayerDataUrl);
          if (!cancelled) {
            pCtx.drawImage(savedPaint, 0, 0, CANVAS_W, CANVAS_H);
          }
        } catch (err) {
          console.warn('Could not restore saved paint layer:', err);
        }
      }

      if (cancelled) return;

      const currentEntry: HistoryEntry = {
        imageData: pCtx.getImageData(0, 0, CANVAS_W, CANVAS_H),
      };

      const restoredUndo: HistoryEntry[] = [];
      const restoredRedo: HistoryEntry[] = [];

      // Restore up to 10 undo & 10 redo snapshots from local IndexedDB if available
      if (session.projectId) {
        const persistedHistory = await loadLocalProjectHistory(session.projectId);
        if (!cancelled && persistedHistory) {
          for (const url of persistedHistory.undoSnapshots.slice(-MAX_PERSISTED_UNDO)) {
            const entry = await decodeSnapshotToEntry(url);
            if (cancelled) return;
            if (entry) restoredUndo.push(entry);
          }
          for (const url of persistedHistory.redoSnapshots.slice(0, MAX_PERSISTED_REDO)) {
            const entry = await decodeSnapshotToEntry(url);
            if (cancelled) return;
            if (entry) restoredRedo.push(entry);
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
        setPageLoading(false);
      }
    };

    void initLayers();
    return () => {
      cancelled = true;
    };
  }, [session, decodeSnapshotToEntry, syncHistoryFlags]);

  const selectBrushType = (type: BrushType) => {
    const preset = BRUSH_PRESETS.find((b) => b.id === type);
    if (!preset) return;

    const currentUpper = brush.color.toUpperCase();
    let suggestedColor: string | null = null;
    if (type === 'gelpen') {
      suggestedColor = '#FFFFFF';
    } else if (type === 'glitter' && (currentUpper === '#FFFFFF' || isColorVeryDark(currentUpper))) {
      suggestedColor = '#F2C94C';
    } else if (type === 'sparkles' && isColorVeryDark(currentUpper)) {
      suggestedColor = '#FFE27A';
    } else if (type === 'glow' && isColorVeryDark(currentUpper)) {
      suggestedColor = '#FFD166';
    } else if (type === 'fire' && brush.type !== 'fire') {
      suggestedColor = '#FF7B29';
    } else if (type === 'water' && brush.type !== 'water') {
      suggestedColor = '#7DD3FC';
    } else if (
      type === 'butterflies' &&
      (currentUpper === '#FFFFFF' || isColorVeryDark(currentUpper))
    ) {
      suggestedColor = '#F48FB1';
    }

    setBrush((prev) => ({
      ...prev,
      type,
      size: preset.defaultSize,
      opacity: preset.defaultOpacity,
      flow: preset.defaultFlow,
      color: suggestedColor ?? prev.color,
    }));

    if (suggestedColor && suggestedColor !== '#FFFFFF') {
      setShadeAnchorColor(suggestedColor);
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
      x: mapped.x,
      y: mapped.y,
      pressure: e.pressure,
      tiltX: e.tiltX || 0,
      tiltY: e.tiltY || 0,
      pointerType: e.pointerType || 'mouse',
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pageLoading) return;
    const canvas = paintCanvasRef.current;
    const lineCanvas = lineArtCanvasRef.current;
    if (!canvas || !lineCanvas) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      type: e.pointerType,
    });

    // Multi-touch pinch zoom / pan / rotate & 2-finger Undo / 3-finger Redo detection
    if (activePointersRef.current.size >= 2) {
      drawingPointerIdRef.current = null;
      lastStrokePointRef.current = null;
      resetBrushStrokeState(engineStateRef.current);

      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const angleRad = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      pinchStartRef.current = {
        dist: Math.max(10, dist),
        zoom: zoomRef.current,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        panX: pan.x,
        panY: pan.y,
        angleRad,
        rotation: rotationRef.current,
        rotationUnlocked: Math.abs(rotationRef.current) > 0.5,
      };
      multiTapRef.current = {
        maxFingers: Math.max(
          multiTapRef.current?.maxFingers || 0,
          activePointersRef.current.size
        ),
        startTime: multiTapRef.current?.startTime || Date.now(),
        moved: false,
      };
      return;
    }

    // Apple Pencil Only (Palm Rejection) mode ignores bare finger touches for drawing
    if (applePencilOnly && e.pointerType === 'touch') {
      return;
    }

    const pt = clientToCanvasPoint(e);
    setLivePressure(e.pointerType === 'pen' ? e.pressure : 0.72);

    // Eyedropper tool
    if (brush.type === 'eyedropper') {
      const picked = sampleCanvasColor(canvas, pt.x, pt.y);
      selectColor(picked);
      return;
    }

    // Tap-to-Fill Bucket tool
    if (brush.type === 'fill') {
      const filled = floodFillRegion(canvas, lineCanvas, pt.x, pt.y, brush.color, 38);
      if (filled) pushHistorySnapshot();
      return;
    }

    // Begin live Apple Pencil / brush stroke
    drawingPointerIdRef.current = e.pointerId;
    resetBrushStrokeState(engineStateRef.current);
    lastStrokePointRef.current = pt;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      renderBrushSegment(ctx, pt, pt, brush, engineStateRef.current);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = paintCanvasRef.current;
    if (!canvas) return;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        type: e.pointerType,
      });
    }

    // Handle 2-finger Pinch Zoom, Pan & Smooth Canvas Rotation
    if (activePointersRef.current.size >= 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const currentAngleRad = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      const rawDeltaDeg = shortestAngleDeltaDeg(
        pinchStartRef.current.angleRad,
        currentAngleRad
      );

      if (
        Math.abs(dist - pinchStartRef.current.dist) > 12 ||
        Math.hypot(midX - pinchStartRef.current.midX, midY - pinchStartRef.current.midY) > 12 ||
        Math.abs(rawDeltaDeg) > 6
      ) {
        if (multiTapRef.current) multiTapRef.current.moved = true;
      }

      if (!pinchStartRef.current.rotationUnlocked && Math.abs(rawDeltaDeg) > 6) {
        pinchStartRef.current.rotationUnlocked = true;
      }

      const nextZoom = Math.max(
        0.65,
        Math.min(4.2, pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist))
      );
      setZoom(nextZoom);
      setPan({
        x: pinchStartRef.current.panX + (midX - pinchStartRef.current.midX),
        y: pinchStartRef.current.panY + (midY - pinchStartRef.current.midY),
      });

      if (pinchStartRef.current.rotationUnlocked) {
        const nextRot = snapAngleNearCardinals(
          pinchStartRef.current.rotation + rawDeltaDeg,
          3.5
        );
        setRotation(nextRot);
      }
      return;
    }

    if (drawingPointerIdRef.current !== e.pointerId || !lastStrokePointRef.current) {
      return;
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Use high-frequency coalesced events for silky 120Hz Apple Pencil ProMotion curves
    const nativeEvt = e.nativeEvent as PointerEvent;
    const coalesced =
      typeof nativeEvt.getCoalescedEvents === 'function'
        ? nativeEvt.getCoalescedEvents()
        : [nativeEvt];
    const eventsToProcess = coalesced.length > 0 ? coalesced : [nativeEvt];

    for (const ev of eventsToProcess) {
      const nextPt = clientToCanvasPoint(ev);
      if (ev.pointerType === 'pen') {
        setLivePressure(ev.pressure);
      }
      renderBrushSegment(
        ctx,
        lastStrokePointRef.current,
        nextPt,
        brush,
        engineStateRef.current
      );
      lastStrokePointRef.current = nextPt;
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);

    // Trigger 2-finger tap Undo / 3-finger tap Redo when all fingers lift quickly without dragging
    if (activePointersRef.current.size === 0 && multiTapRef.current) {
      const elapsed = Date.now() - multiTapRef.current.startTime;
      if (!multiTapRef.current.moved && elapsed < 280) {
        if (multiTapRef.current.maxFingers === 2) {
          handleUndo();
        } else if (multiTapRef.current.maxFingers >= 3) {
          handleRedo();
        }
      }
      multiTapRef.current = null;
      pinchStartRef.current = null;
    }

    if (drawingPointerIdRef.current === e.pointerId) {
      drawingPointerIdRef.current = null;
      lastStrokePointRef.current = null;
      resetBrushStrokeState(engineStateRef.current);
      setLivePressure(0);
      pushHistorySnapshot();
    }
  };

  // Helper to composite final artwork at any target resolution (for thumbnail or HD export)
  const buildCompositedDataUrl = useCallback(
    async (
      outW: number,
      outH: number,
      mime: 'image/png' | 'image/jpeg',
      quality = 0.94,
      includePaper = true
    ): Promise<string> => {
      const paintCanvas = paintCanvasRef.current;
      const lineCanvas = lineArtCanvasRef.current;
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      const ctx = out.getContext('2d');
      if (!ctx) return '';

      // Warm cotton paper base
      ctx.fillStyle = includePaper ? '#FCFBF8' : '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);

      if (paintCanvas) {
        ctx.drawImage(paintCanvas, 0, 0, outW, outH);
      }

      // Re-render stock page line art cleanly at full HD output resolution
      if (outW > CANVAS_W && session.sourceType === 'stock' && session.stockPageId) {
        const stock = findStockPageById(session.stockPageId);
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

  const handleExitStudio = async () => {
    if (titleAutosaveTimerRef.current !== null) {
      window.clearTimeout(titleAutosaveTimerRef.current);
      titleAutosaveTimerRef.current = null;
      if (hasUserEditedRef.current) {
        await persistCurrentState({ syncCloudNow: false, showToast: false });
      }
    }
    try {
      await localSaveChainRef.current;
    } catch {
      // Ignore error on exit flush
    }
    flushPendingCloudSync();
    onExit();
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
        0.96,
        paperTextureOn
      );
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${(title.trim() || 'artwork')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-${outW}x${outH}.${exportFormat === 'jpeg' ? 'jpg' : 'png'}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setShowExportModal(false);
    } finally {
      setExporting(false);
    }
  };

  const handleClearPaint = () => {
    const canvas = paintCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pushHistorySnapshot();
    setShowClearConfirm(false);
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
  };

  const handleNudgeRotation = (deltaDeg: number) => {
    setRotation((prev) => snapAngleNearCardinals(normalizeAngleDeg(prev + deltaDeg), 2));
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#ECE8E0] overflow-hidden select-none">
      {/* Studio Top Bar (Hidden in Focus Mode) */}
      {!focusMode && (
      <header className="h-14 sm:h-16 bg-[#FAF9F7] border-b border-[#DFDBD2] px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 z-20">
        {/* Left: Back + Editable Title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => void handleExitStudio()}
            aria-label="Back to Home"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] bg-white text-[#1F1D1B] hover:bg-[#F3F0EA] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <input
            type="text"
            value={title}
            maxLength={120}
            onChange={(e) => handleTitleChange(e.target.value)}
            aria-label="Artwork title"
            className="min-w-0 w-28 sm:w-44 md:w-56 min-h-[40px] px-2.5 py-1 rounded-lg bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-[#1E4D3B] font-display text-base sm:text-lg font-semibold text-[#1F1D1B] truncate focus:outline-none"
          />
        </div>

        {/* Center: Undo, Redo, Zoom, Rotation & Apple Pencil Only Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center bg-[#EFECE6] p-1 rounded-xl">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo (2-finger tap or Cmd+Z)"
              aria-label="Undo"
              className="min-w-[40px] min-h-[38px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo (3-finger tap or Cmd+Shift+Z)"
              aria-label="Redo"
              className="min-w-[40px] min-h-[38px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden md:flex items-center bg-[#EFECE6] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.25).toFixed(2))))}
              aria-label="Zoom out"
              className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="Reset zoom, rotation, and center"
              className="min-h-[36px] px-2 text-xs font-medium text-[#1F1D1B] tabular-nums hover:bg-white rounded-lg cursor-pointer whitespace-nowrap"
            >
              {Math.round(zoom * 100)}%
              {Math.abs(rotation) >= 1 ? ` · ${Math.round(rotation)}°` : ''}
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in"
              className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden lg:flex items-center bg-[#EFECE6] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => handleNudgeRotation(-15)}
              title="Rotate page left (or twist with two fingers)"
              aria-label="Rotate left"
              className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNudgeRotation(15)}
              title="Rotate page right (or twist with two fingers)"
              aria-label="Rotate right"
              className="min-w-[34px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setApplePencilOnly((v) => !v)}
            title="Palm Rejection: Only Apple Pencil draws; fingers only pinch-zoom, rotate, and pan"
            className={`hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              applePencilOnly
                ? 'bg-[#1E4D3B] text-white border-[#1E4D3B]'
                : 'bg-white text-[#5C574F] border-[#DFDBD2] hover:text-[#1F1D1B]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>{applePencilOnly ? 'Pencil Only' : 'Pencil + Touch'}</span>
          </button>
        </div>

        {/* Right: Focus Mode, Save, Export & Palette Drawer Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {saveNotice && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#1E4D3B] mr-1 whitespace-nowrap">
              <Check className="w-3.5 h-3.5" />
              {saveNotice}
            </span>
          )}

          <button
            type="button"
            onClick={() => setFocusMode(true)}
            title="Focus Mode — Hide toolbars for full-screen coloring"
            aria-label="Enter Focus Mode"
            className="min-w-[42px] min-h-[42px] px-2.5 py-2 rounded-xl border border-[#DFDBD2] bg-white text-[#5C574F] hover:text-[#1F1D1B] hover:bg-[#F3F0EA] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-4 h-4" />
            <span className="hidden xl:inline text-xs font-medium">Focus</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveProject()}
            disabled={saving}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DFDBD2] bg-white text-[#1F1D1B] text-xs font-semibold hover:bg-[#F3F0EA] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4 text-[#1E4D3B]" />
            <span className="hidden sm:inline">{saving ? 'Saving…' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold hover:bg-[#173D2E] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPaletteDrawer((v) => !v)}
            aria-label="Toggle color palettes"
            className={`min-w-[42px] min-h-[42px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
              showPaletteDrawer
                ? 'border-[#1E4D3B] bg-[#1E4D3B]/10 text-[#1E4D3B]'
                : 'border-[#DFDBD2] bg-white text-[#1F1D1B]'
            }`}
          >
            <span
              className="w-5 h-5 rounded-full border border-black/15"
              style={{ backgroundColor: brush.color }}
            />
          </button>
        </div>
      </header>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Left Tactile Brush Rail (Hidden in Focus Mode) */}
        {!focusMode && (
        <aside
          aria-label="Brushes and Tools"
          className="w-[76px] sm:w-[90px] bg-[#FAF9F7] border-r border-[#DFDBD2] py-2.5 px-2 flex flex-col items-center gap-1 overflow-y-auto studio-scroll shrink-0 z-10"
        >
          {(['draw', 'fx', 'tool'] as const).map((groupKey, groupIdx) => {
            const groupPresets = BRUSH_PRESETS.filter((p) => p.group === groupKey);
            const groupLabel =
              groupKey === 'draw' ? 'Draw' : groupKey === 'fx' ? 'Light FX' : 'Tools';
            return (
              <div
                key={groupKey}
                className={`w-full flex flex-col items-center gap-1 ${
                  groupIdx > 0 ? 'pt-2 mt-1 border-t border-[#E6E2DA]' : ''
                }`}
              >
                <span
                  className={`text-[9px] font-semibold uppercase tracking-[0.1em] leading-none mb-0.5 ${
                    groupKey === 'fx' ? 'text-[#9C6E24]' : 'text-[#8A8378]'
                  }`}
                >
                  {groupLabel}
                </span>
                {groupPresets.map((preset) => {
                  const Icon = BRUSH_ICONS[preset.id];
                  const active = brush.type === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectBrushType(preset.id)}
                      title={`${preset.label} — ${preset.description}`}
                      className={`w-full min-h-[48px] rounded-xl px-1 py-1.5 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        active
                          ? preset.isLightFx
                            ? 'bg-[#8F5B14] text-white shadow-sm'
                            : 'bg-[#1E4D3B] text-white shadow-sm'
                          : preset.isLightFx
                          ? 'text-[#6A4A1C] hover:bg-[#F5EBD6]/75 hover:text-[#4D330C]'
                          : 'text-[#5C574F] hover:bg-[#EFECE6] hover:text-[#1F1D1B]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-[10px] font-medium leading-none tracking-tight">
                        {preset.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}

          <div className="w-full pt-2 mt-auto border-t border-[#E6E2DA] flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={handleResetView}
              title="Reset zoom, rotation, and center page"
              className="w-full min-h-[44px] rounded-xl text-[#5C574F] hover:bg-[#EFECE6] hover:text-[#1F1D1B] flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">Fit</span>
            </button>
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              title="Clear all paint strokes"
              className="w-full min-h-[44px] rounded-xl text-[#7A746B] hover:bg-[#B5384B]/10 hover:text-[#B5384B] flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">Clear</span>
            </button>
          </div>
        </aside>
        )}

        {/* Center Drafting Board & Multi-Layer Canvas */}
        <div
          ref={viewportRef}
          className="flex-1 relative flex items-center justify-center overflow-hidden p-3 sm:p-6"
        >
          {/* Discreet Floating Controls when Focus Mode is active */}
          {focusMode && (
            <div className="absolute top-3 right-3 z-30 bg-[#FAF9F7]/94 backdrop-blur-md border border-[#DFDBD2] rounded-xl shadow-md p-1.5 flex items-center gap-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                aria-label="Undo"
                title="Undo"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                aria-label="Redo"
                title="Redo"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetView}
                aria-label="Fit and level page"
                title="Reset zoom and rotation"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5C574F] hover:bg-white hover:text-[#1F1D1B] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFocusMode(false)}
                className="min-h-[40px] px-3 rounded-lg bg-[#1E4D3B] text-white text-xs font-semibold hover:bg-[#173D2E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Show Tools</span>
              </button>
            </div>
          )}

          {/* Floating Compact Brush Slider Bar at Bottom of Canvas (Hidden in Focus Mode) */}
          {!focusMode && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 bg-[#FAF9F7]/95 backdrop-blur-md border border-[#DFDBD2] rounded-2xl shadow-lg px-4 py-2.5 flex items-center gap-4 sm:gap-5 max-w-[95%] overflow-x-auto studio-scroll">
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`w-6 h-6 rounded-full border shrink-0 ${
                  activePreset.isLightFx
                    ? 'border-[#C8943A] ring-2 ring-[#F2D399]/70'
                    : 'border-black/15'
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
                <p className="text-xs font-semibold text-[#1F1D1B] whitespace-nowrap">
                  {activePreset.label}
                </p>
                <p className="text-[10px] text-[#6B655D] whitespace-nowrap tabular-nums">
                  {livePressure > 0
                    ? `Pressure ${Math.round(livePressure * 100)}%`
                    : activePreset.isBlender
                    ? 'Drag slowly across colors'
                    : activePreset.isLightFx
                    ? 'Light FX · Highlights over color'
                    : brush.pressureSensitivity
                    ? 'Pressure reactive'
                    : 'Fixed stroke'}
                </p>
              </div>
            </div>

            {brush.type !== 'fill' && brush.type !== 'eyedropper' && (
              <>
                <div className="flex items-center gap-2.5 shrink-0">
                  <label
                    htmlFor="brush-size-slider"
                    className="text-[11px] font-medium text-[#5C574F] whitespace-nowrap"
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
                  <span className="text-[11px] font-semibold text-[#1F1D1B] w-7 text-right tabular-nums">
                    {brush.size}
                  </span>
                </div>

                {brush.type === 'blender' ? (
                  <div className="flex items-center gap-2.5 shrink-0">
                    <label
                      htmlFor="blend-strength-slider"
                      className="text-[11px] font-medium text-[#5C574F] whitespace-nowrap"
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
                    <span className="text-[11px] font-semibold text-[#1F1D1B] w-8 text-right tabular-nums">
                      {Math.round(brush.blendStrength * 100)}%
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 shrink-0">
                    <label
                      htmlFor="brush-opacity-slider"
                      className="text-[11px] font-medium text-[#5C574F] whitespace-nowrap"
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
                    <span className="text-[11px] font-semibold text-[#1F1D1B] w-8 text-right tabular-nums">
                      {Math.round(brush.opacity * 100)}%
                    </span>
                  </div>
                )}
              </>
            )}

            {/* Quick 5-step Shade Strip when palette drawer is tucked away */}
            {!showPaletteDrawer && activePreset.supportsColor && (
              <div className="flex items-center gap-1.5 pl-3 border-l border-[#E6E2DA] shrink-0">
                {autoShadeStrip.map((step) => {
                  const isActiveShade = brush.color.toUpperCase() === step.hex.toUpperCase();
                  return (
                    <button
                      key={step.label}
                      type="button"
                      onClick={() => selectColor(step.hex, { keepShadeAnchor: true })}
                      title={`${step.label} (${step.hex})`}
                      aria-label={`Select ${step.label} shade`}
                      className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                        isActiveShade
                          ? 'scale-110 ring-2 ring-[#1E4D3B] ring-offset-1 border-black/25'
                          : 'border-black/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: step.hex }}
                    />
                  );
                })}
              </div>
            )}
          </div>
          )}

          {/* Paper Canvas Container with Pinch-Zoom & Two-Finger Rotation Transform */}
          <div
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom}) rotate(${rotation}deg)`,
              transformOrigin: 'center center',
            }}
            className={`relative aspect-[3/4] ${
              focusMode ? 'h-[calc(100%-16px)] max-h-[960px]' : 'h-[calc(100%-64px)] max-h-[820px]'
            } max-w-full rounded-lg shadow-[0_14px_40px_rgba(31,29,27,0.14)] overflow-hidden border border-[#DCD6CB]`}
          >
            {/* Layer 0: Cotton Paper Surface */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundColor: paperTextureOn ? '#FCFBF8' : '#FFFFFF',
                backgroundImage: paperTextureOn
                  ? 'radial-gradient(rgba(31,29,27,0.03) 1px, transparent 0)'
                  : 'none',
                backgroundSize: '12px 12px',
              }}
            />

            {/* Layer 1: Interactive Paint Canvas */}
            <canvas
              ref={paintCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              className="studio-canvas-surface relative w-full h-full block cursor-crosshair"
            />

            {/* Layer 2: Crisp Black Ink Line Art Overlay (always protected on top!) */}
            <canvas
              ref={lineArtCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {pageLoading && (
              <div className="absolute inset-0 bg-[#FAF9F7]/90 flex items-center justify-center">
                <span className="text-sm font-medium text-[#1E4D3B]">
                  Preparing your coloring page…
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Collapsible Color Studio Drawer (Hidden in Focus Mode) */}
        {!focusMode && showPaletteDrawer && (
          <aside
            aria-label="Color Palettes"
            className="w-72 sm:w-80 bg-[#FAF9F7] border-l border-[#DFDBD2] p-4 flex flex-col gap-5 overflow-y-auto studio-scroll shrink-0 z-10"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1F1D1B]">
                Color Palettes
              </h2>
              <button
                type="button"
                onClick={() => setShowPaletteDrawer(false)}
                aria-label="Hide palettes"
                className="min-w-[36px] min-h-[36px] rounded-lg text-[#5C574F] hover:bg-[#EFECE6] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active Color & Custom Spectrum Picker */}
            <div className="bg-white rounded-2xl border border-[#E6E2DA] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-10 h-10 rounded-xl border border-black/15 shrink-0"
                    style={{ backgroundColor: brush.color }}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#1F1D1B]">Active Pigment</p>
                    <p className="text-xs text-[#6B655D] font-mono tabular-nums">
                      {brush.color}
                    </p>
                  </div>
                </div>
                <label className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DFDBD2] text-xs font-medium text-[#1F1D1B] hover:bg-[#F3F0EA] flex items-center gap-1.5 cursor-pointer">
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

              {/* Auto Light-to-Dark Shading Strip (5 matching highlight -> shadow tones) */}
              <div className="pt-2.5 border-t border-[#F0ECE4]">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-medium text-[#6B655D]">Shading Strip</p>
                  <span className="text-[10px] text-[#8E877D]">Highlight → Shadow</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {autoShadeStrip.map((step) => {
                    const activeShade = brush.color.toUpperCase() === step.hex.toUpperCase();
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
                              ? 'scale-[1.04] ring-2 ring-[#1E4D3B] ring-offset-1 border-black/25'
                              : 'border-black/15 group-hover:scale-[1.04]'
                          }`}
                          style={{ backgroundColor: step.hex }}
                        />
                        <span className="text-[9px] font-medium text-[#6B655D] leading-none">
                          {step.label === 'Highlight' ? 'Hi' : step.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recent Swatches */}
              <div className="pt-2.5 border-t border-[#F0ECE4]">
                <p className="text-[11px] font-medium text-[#6B655D] mb-2">Recent Colors</p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {recentColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => selectColor(hex)}
                      aria-label={`Select color ${hex}`}
                      className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                        brush.color === hex
                          ? 'scale-110 ring-2 ring-[#1E4D3B] ring-offset-1 border-black/20'
                          : 'border-black/15 hover:scale-105'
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
                          : 'bg-white border border-[#E6E2DA] text-[#5C574F] hover:text-[#1F1D1B]'
                      }`}
                    >
                      {pal.name}
                    </button>
                  );
                })}
              </div>

              <div className="bg-white rounded-2xl border border-[#E6E2DA] p-3.5">
                <p className="text-xs text-[#6B655D] mb-3 leading-snug">
                  {activePalette.description}
                </p>
                <div className="grid grid-cols-4 gap-2.5">
                  {activePalette.colors.map((swatch) => {
                    const active = brush.color.toUpperCase() === swatch.hex.toUpperCase();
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
                              ? 'scale-105 ring-2 ring-[#1E4D3B] ring-offset-2 border-black/20'
                              : 'border-black/15 group-hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="text-[10px] text-[#5C574F] truncate max-w-[58px]">
                          {swatch.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Apple Pencil & Paper Preferences */}
            <div className="pt-3 border-t border-[#E6E2DA] space-y-2.5">
              <label className="flex items-center justify-between text-xs text-[#1F1D1B] cursor-pointer min-h-[36px]">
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

              <label className="flex items-center justify-between text-xs text-[#1F1D1B] cursor-pointer min-h-[36px]">
                <span>Palm Rejection (Pencil Only)</span>
                <input
                  type="checkbox"
                  checked={applePencilOnly}
                  onChange={(e) => setApplePencilOnly(e.target.checked)}
                  className="w-4 h-4 accent-[#1E4D3B]"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-[#1F1D1B] cursor-pointer min-h-[36px]">
                <span>Warm Cotton Paper Grain</span>
                <input
                  type="checkbox"
                  checked={paperTextureOn}
                  onChange={(e) => setPaperTextureOn(e.target.checked)}
                  className="w-4 h-4 accent-[#1E4D3B]"
                />
              </label>
            </div>
          </aside>
        )}
      </div>

      {/* Clear Paint Confirmation Modal */}
      {showClearConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1F1D1B]/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowClearConfirm(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E6E2DA] max-w-sm w-full p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl font-semibold text-[#1F1D1B] mb-2">
              Clear all colors?
            </h3>
            <p className="text-sm text-[#5C574F] mb-6">
              This wipes your painted colors while keeping the black line art intact. You can still
              tap Undo right after if you change your mind.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD2] text-sm font-medium text-[#1F1D1B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearPaint}
                className="min-h-[44px] px-4 rounded-xl bg-[#B5384B] text-white text-sm font-semibold cursor-pointer"
              >
                Clear Paint
              </button>
            </div>
          </div>
        </div>
      )}

      {/* High-Resolution Export Modal */}
      {showExportModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1F1D1B]/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowExportModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E6E2DA] max-w-md w-full p-6 shadow-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#1F1D1B]">
                  Export High-Resolution
                </h3>
                <p className="text-xs text-[#6B655D] mt-1">
                  Download print-ready artwork with crisp ink outlines
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                aria-label="Close export modal"
                className="min-w-[40px] min-h-[40px] rounded-lg text-[#5C574F] hover:bg-[#F3F0EA] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5C574F] mb-2">
                  Resolution
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExportScale(2)}
                    className={`min-h-[56px] p-3 rounded-xl border text-left cursor-pointer ${
                      exportScale === 2
                        ? 'border-[#1E4D3B] bg-[#1E4D3B]/8 text-[#1F1D1B]'
                        : 'border-[#E6E2DA] text-[#5C574F]'
                    }`}
                  >
                    <span className="block text-sm font-semibold">Print HD</span>
                    <span className="block text-xs text-[#6B655D] tabular-nums">
                      2400 × 3200 px
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportScale(3)}
                    className={`min-h-[56px] p-3 rounded-xl border text-left cursor-pointer ${
                      exportScale === 3
                        ? 'border-[#1E4D3B] bg-[#1E4D3B]/8 text-[#1F1D1B]'
                        : 'border-[#E6E2DA] text-[#5C574F]'
                    }`}
                  >
                    <span className="block text-sm font-semibold">Ultra Poster</span>
                    <span className="block text-xs text-[#6B655D] tabular-nums">
                      3000 × 4000 px
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C574F] mb-2">
                  File Format
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExportFormat('png')}
                    className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer ${
                      exportFormat === 'png'
                        ? 'border-[#1E4D3B] bg-[#1E4D3B]/8 text-[#1F1D1B]'
                        : 'border-[#E6E2DA] text-[#5C574F]'
                    }`}
                  >
                    Lossless PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('jpeg')}
                    className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer ${
                      exportFormat === 'jpeg'
                        ? 'border-[#1E4D3B] bg-[#1E4D3B]/8 text-[#1F1D1B]'
                        : 'border-[#E6E2DA] text-[#5C574F]'
                    }`}
                  >
                    High-Quality JPG
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleHighResExport()}
              className="w-full min-h-[48px] rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? 'Rendering High-Res File…' : 'Download High-Resolution File'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
