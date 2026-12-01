import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Blend,
  Brush,
  Check,
  Download,
  Droplets,
  Eraser,
  Highlighter,
  Maximize2,
  PaintBucket,
  Palette,
  PenTool,
  Pencil,
  Pipette,
  Redo2,
  Save,
  Sparkles,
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
import { saveProjectHybrid } from '../lib/storage';

interface ColoringStudioProps {
  session: StudioSession;
  user: User | null;
  onExit: () => void;
  onProjectSaved: (project: SavedProject) => void;
}

const CANVAS_W = 900;
const CANVAS_H = 1200;
const MAX_HISTORY = 30;

const BRUSH_ICONS: Record<BrushType, React.FC<{ className?: string }>> = {
  marker: Highlighter,
  pencil: Pencil,
  pen: PenTool,
  crayon: Sparkles,
  oil: Brush,
  watercolor: Droplets,
  pastel: Palette,
  blender: Blend,
  fill: PaintBucket,
  eraser: Eraser,
  eyedropper: Pipette,
};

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
  const engineStateRef = useRef(createBrushEngineState());

  // Undo / Redo ImageData history stack
  const historyRef = useRef<ImageData[]>([]);
  const historyIdxRef = useRef<number>(-1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Studio project metadata
  const [projectId, setProjectId] = useState<string | undefined>(session.projectId);
  const [title, setTitle] = useState(session.title);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string>('');
  const [pageLoading, setPageLoading] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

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
  const [recentColors, setRecentColors] = useState<string[]>([
    '#9E2A3B',
    '#234E3C',
    '#D9A043',
    '#9C5E36',
    '#EAB6B9',
    '#87A7BE',
  ]);
  const [showPaletteDrawer, setShowPaletteDrawer] = useState(true);

  // iPad & Apple Pencil Ergonomics
  const [applePencilOnly, setApplePencilOnly] = useState(false);
  const [paperTextureOn, setPaperTextureOn] = useState(true);
  const [livePressure, setLivePressure] = useState<number>(0);

  // Viewport Zoom & Pan state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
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

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  }, []);

  const pushHistorySnapshot = useCallback(() => {
    const canvas = paintCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const nextHistory = historyRef.current.slice(0, historyIdxRef.current + 1);
    nextHistory.push(snap);
    if (nextHistory.length > MAX_HISTORY) {
      nextHistory.shift();
    }
    historyRef.current = nextHistory;
    historyIdxRef.current = nextHistory.length - 1;
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const handleUndo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    const canvas = paintCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    historyIdxRef.current -= 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    const canvas = paintCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    historyIdxRef.current += 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  // Keyboard shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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

  // Initialize Line Art Layer & Optional Saved Paint Layer
  useEffect(() => {
    let cancelled = false;

    const initLayers = async () => {
      setPageLoading(true);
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

      if (!cancelled) {
        historyRef.current = [];
        historyIdxRef.current = -1;
        pushHistorySnapshot();
        setPageLoading(false);
      }
    };

    void initLayers();
    return () => {
      cancelled = true;
    };
  }, [session, pushHistorySnapshot]);

  const selectBrushType = (type: BrushType) => {
    const preset = BRUSH_PRESETS.find((b) => b.id === type);
    if (!preset) return;
    setBrush((prev) => ({
      ...prev,
      type,
      size: preset.defaultSize,
      opacity: preset.defaultOpacity,
      flow: preset.defaultFlow,
    }));
  };

  const selectColor = (hex: string) => {
    const upper = hex.toUpperCase();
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
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      pressure: e.pressure,
      tiltX: e.tiltX || 0,
      tiltY: e.tiltY || 0,
      pointerType: e.pointerType || 'mouse',
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = paintCanvasRef.current;
    const lineCanvas = lineArtCanvasRef.current;
    if (!canvas || !lineCanvas) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      type: e.pointerType,
    });

    // Multi-touch pinch zoom / pan & 2-finger Undo / 3-finger Redo detection
    if (activePointersRef.current.size >= 2) {
      drawingPointerIdRef.current = null;
      lastStrokePointRef.current = null;
      resetBrushStrokeState(engineStateRef.current);

      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = {
        dist: Math.max(10, dist),
        zoom,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        panX: pan.x,
        panY: pan.y,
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

    // Handle 2-finger Pinch Zoom & Pan
    if (activePointersRef.current.size >= 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      if (
        Math.abs(dist - pinchStartRef.current.dist) > 12 ||
        Math.hypot(midX - pinchStartRef.current.midX, midY - pinchStartRef.current.midY) > 12
      ) {
        if (multiTapRef.current) multiTapRef.current.moved = true;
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
    const paintCanvas = paintCanvasRef.current;
    if (!paintCanvas || saving) return;
    setSaving(true);
    setSaveNotice('');

    try {
      const thumbnailDataUrl = await buildCompositedDataUrl(
        420,
        560,
        'image/jpeg',
        0.78,
        true
      );
      const paintLayerDataUrl = paintCanvas.toDataURL('image/png');

      const saved = await saveProjectHybrid(
        {
          id: projectId,
          title: title.trim() || 'Untitled Sketch',
          category: session.category,
          sourceType: session.sourceType,
          stockPageId: session.stockPageId,
          lineStyle: session.lineStyle,
          thumbnailDataUrl,
          paintLayerDataUrl,
          customLineArtDataUrl: session.customLineArtDataUrl,
        },
        user
      );

      setProjectId(saved.id);
      onProjectSaved(saved);
      setSaveNotice(saved.syncedToCloud ? 'Saved to Cloud' : 'Saved to Device');
      window.setTimeout(() => setSaveNotice(''), 2600);
    } catch (err) {
      console.error('Save error:', err);
      setSaveNotice('Save failed');
    } finally {
      setSaving(false);
    }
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
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#ECE8E0] overflow-hidden select-none">
      {/* Studio Top Bar */}
      <header className="h-14 sm:h-16 bg-[#FAF9F7] border-b border-[#DFDBD2] px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 z-20">
        {/* Left: Back + Editable Title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label="Back to Home"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#DFDBD2] bg-white text-[#1F1D1B] hover:bg-[#F3F0EA] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <input
            type="text"
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Artwork title"
            className="min-w-0 w-32 sm:w-52 md:w-64 min-h-[40px] px-2.5 py-1 rounded-lg bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-[#1E4D3B] font-display text-base sm:text-lg font-semibold text-[#1F1D1B] truncate focus:outline-none"
          />
        </div>

        {/* Center: Undo, Redo, Zoom & Apple Pencil Only Toggle */}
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
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="Reset zoom and center"
              className="min-h-[36px] px-2 text-xs font-medium text-[#1F1D1B] tabular-nums hover:bg-white rounded-lg cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in"
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#1F1D1B] hover:bg-white cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setApplePencilOnly((v) => !v)}
            title="Palm Rejection: Only Apple Pencil draws; fingers only pinch-zoom and pan"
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

        {/* Right: Palette Drawer Toggle, Save & Export */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {saveNotice && (
            <span className="hidden lg:inline-flex items-center gap-1 text-xs font-medium text-[#1E4D3B] mr-1">
              <Check className="w-3.5 h-3.5" />
              {saveNotice}
            </span>
          )}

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

      {/* Main Workspace Area */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Left Tactile Brush Rail */}
        <aside
          aria-label="Brushes and Tools"
          className="w-[74px] sm:w-[88px] bg-[#FAF9F7] border-r border-[#DFDBD2] py-3 px-2 flex flex-col items-center gap-1.5 overflow-y-auto studio-scroll shrink-0 z-10"
        >
          {BRUSH_PRESETS.map((preset) => {
            const Icon = BRUSH_ICONS[preset.id];
            const active = brush.type === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => selectBrushType(preset.id)}
                title={`${preset.label} — ${preset.description}`}
                className={`w-full min-h-[54px] rounded-xl px-1 py-1.5 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1E4D3B] text-white shadow-sm'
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

          <div className="w-full pt-2 mt-auto border-t border-[#E6E2DA] flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={handleResetView}
              title="Fit page to screen"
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

        {/* Center Drafting Board & Multi-Layer Canvas */}
        <div
          ref={viewportRef}
          className="flex-1 relative flex items-center justify-center overflow-hidden p-3 sm:p-6"
        >
          {/* Floating Compact Brush Slider Bar at Bottom of Canvas */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 bg-[#FAF9F7]/95 backdrop-blur-md border border-[#DFDBD2] rounded-2xl shadow-lg px-4 py-2.5 flex items-center gap-4 sm:gap-6 max-w-[95%] overflow-x-auto studio-scroll">
            <div className="flex items-center gap-2 shrink-0">
              <span
                className="w-6 h-6 rounded-full border border-black/15 shrink-0"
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
          </div>

          {/* Paper Canvas Container with Pinch-Zoom Transform */}
          <div
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="relative aspect-[3/4] h-[calc(100%-64px)] max-h-[820px] max-w-full rounded-lg shadow-[0_14px_40px_rgba(31,29,27,0.14)] overflow-hidden border border-[#DCD6CB]"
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

        {/* Right Collapsible Color Studio Drawer */}
        {showPaletteDrawer && (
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

              {/* Recent Swatches */}
              <div>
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
