import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crosshair,
  Download,
  Maximize,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  compileVectorCbnPage,
  optimizeRasterPageToCbn,
  type CbnCompiledPage,
} from '../lib/colorByNumber';
import type { ColorByNumberPageDef } from '../data/colorByNumberPages';

interface ColorByNumberStudioProps {
  page: ColorByNumberPageDef;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onExit: () => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export const ColorByNumberStudio: React.FC<ColorByNumberStudioProps> = ({
  page,
  isDarkMode,
  onToggleDarkMode,
  onExit,
}) => {
  const [compiled, setCompiled] = useState<CbnCompiledPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [filledSet, setFilledSet] = useState<Set<number>>(() => new Set());
  const [undoStack, setUndoStack] = useState<number[]>([]);
  const [activeColorNum, setActiveColorNum] = useState<number>(
    page.palette[0]?.num ?? 1
  );
  const [toastMsg, setToastMsg] = useState('');
  const [hintPulse, setHintPulse] = useState<{ x: number; y: number } | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const highlightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const numbersCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    moved: false,
  });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(''), 1800);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Compile page (vector or raster-optimized) on mount / page change
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');

    const restoreSaved = (totalRegions: number) => {
      try {
        const raw = localStorage.getItem(`cbn_filled_${page.id}`);
        if (!raw) return new Set<number>();
        const ids = JSON.parse(raw) as number[];
        return new Set(ids.filter((id) => id >= 0 && id < totalRegions));
      } catch {
        return new Set<number>();
      }
    };

    if (page.kind === 'vector' && page.vectorSpec) {
      const timer = window.setTimeout(() => {
        try {
          const result = compileVectorCbnPage(page.vectorSpec!);
          if (cancelled) return;
          setCompiled(result);
          setFilledSet(restoreSaved(result.regions.length));
          setActiveColorNum(result.palette[0]?.num ?? 1);
          setLoading(false);
        } catch (err) {
          if (!cancelled) {
            setLoadError(err instanceof Error ? err.message : 'Failed to compile page.');
            setLoading(false);
          }
        }
      }, 20);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    if (page.stockImageUrl) {
      const hasSeparateRef = Boolean(page.referenceColorUrl && page.referenceColorUrl !== page.stockImageUrl);
      let lineImgEl: HTMLImageElement | null = null;
      let refImgEl: HTMLImageElement | null = null;

      const tryCompile = () => {
        if (cancelled || !lineImgEl) return;
        if (hasSeparateRef && !refImgEl) return;
        try {
          const result = optimizeRasterPageToCbn(lineImgEl, page.palette, 900, 1200, 56, refImgEl);
          if (cancelled) return;
          setCompiled(result);
          setFilledSet(restoreSaved(result.regions.length));
          setActiveColorNum(result.palette[0]?.num ?? 1);
          setLoading(false);
        } catch (err) {
          if (!cancelled) {
            setLoadError(err instanceof Error ? err.message : 'Failed to optimize page.');
            setLoading(false);
          }
        }
      };

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        lineImgEl = img;
        tryCompile();
      };
      img.onerror = () => {
        if (!cancelled) {
          setLoadError('Could not load page image.');
          setLoading(false);
        }
      };
      img.src = page.stockImageUrl;

      if (hasSeparateRef && page.referenceColorUrl) {
        const refImg = new Image();
        refImg.crossOrigin = 'anonymous';
        refImg.onload = () => {
          refImgEl = refImg;
          tryCompile();
        };
        refImg.onerror = () => {
          // Graceful fallback: still compile using lineImg alone if ref image fails
          refImgEl = lineImgEl;
          if (lineImgEl) {
            try {
              const result = optimizeRasterPageToCbn(lineImgEl, page.palette, 900, 1200, 56, null);
              if (!cancelled) {
                setCompiled(result);
                setFilledSet(restoreSaved(result.regions.length));
                setActiveColorNum(result.palette[0]?.num ?? 1);
                setLoading(false);
              }
            } catch {
              if (!cancelled) {
                setLoadError('Could not load page reference.');
                setLoading(false);
              }
            }
          }
        };
        refImg.src = page.referenceColorUrl;
      }

      return () => {
        cancelled = true;
      };
    }

    setLoadError('No image source found.');
    setLoading(false);
    return undefined;
  }, [page]);

  // Persist filled regions & summary meta
  useEffect(() => {
    if (!compiled) return;
    try {
      const arr = Array.from(filledSet);
      localStorage.setItem(`cbn_filled_${page.id}`, JSON.stringify(arr));
      localStorage.setItem(
        `cbn_meta_${page.id}`,
        JSON.stringify({ filled: arr.length, total: compiled.regions.length })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [compiled, filledSet, page.id]);

  // Paint canvas & ink overlay sync whenever compiled or filledSet changes
  useEffect(() => {
    if (!compiled) return;
    const paintCanvas = paintCanvasRef.current;
    const inkCanvas = inkCanvasRef.current;
    if (!paintCanvas || !inkCanvas) return;

    const { width: w, height: h, regionMap, regions, palette, outlineAlpha } = compiled;
    paintCanvas.width = w;
    paintCanvas.height = h;
    inkCanvas.width = w;
    inkCanvas.height = h;

    const inkCtx = inkCanvas.getContext('2d')!;
    inkCtx.clearRect(0, 0, w, h);
    inkCtx.drawImage(compiled.inkOverlayCanvas, 0, 0);

    const pCtx = paintCanvas.getContext('2d')!;
    const img = pCtx.createImageData(w, h);
    const data = img.data;

    const palRgb = new Map<number, [number, number, number]>();
    for (const p of palette) palRgb.set(p.num, hexToRgb(p.hex));

    const total = w * h;
    for (let i = 0, p = 0; i < total; i++, p += 4) {
      const rIdx = regionMap[i];
      if (rIdx >= 0 && filledSet.has(rIdx)) {
        const rgb = palRgb.get(regions[rIdx].colorNum) ?? [250, 249, 247];
        data[p] = rgb[0];
        data[p + 1] = rgb[1];
        data[p + 2] = rgb[2];
        data[p + 3] = 255;
      } else if (outlineAlpha[i] < 210) {
        // Fill anti-aliased fringe & 1px line-seal pixels from 8-neighborhood filled regions for seamless edges
        let neighborFilled = -1;
        if (i > 0 && regionMap[i - 1] >= 0 && filledSet.has(regionMap[i - 1])) {
          neighborFilled = regionMap[i - 1];
        } else if (i + 1 < total && regionMap[i + 1] >= 0 && filledSet.has(regionMap[i + 1])) {
          neighborFilled = regionMap[i + 1];
        } else if (i >= w && regionMap[i - w] >= 0 && filledSet.has(regionMap[i - w])) {
          neighborFilled = regionMap[i - w];
        } else if (i + w < total && regionMap[i + w] >= 0 && filledSet.has(regionMap[i + w])) {
          neighborFilled = regionMap[i + w];
        } else if (i >= w + 1 && regionMap[i - w - 1] >= 0 && filledSet.has(regionMap[i - w - 1])) {
          neighborFilled = regionMap[i - w - 1];
        } else if (i >= w - 1 && regionMap[i - w + 1] >= 0 && filledSet.has(regionMap[i - w + 1])) {
          neighborFilled = regionMap[i - w + 1];
        } else if (i + w - 1 < total && regionMap[i + w - 1] >= 0 && filledSet.has(regionMap[i + w - 1])) {
          neighborFilled = regionMap[i + w - 1];
        } else if (i + w + 1 < total && regionMap[i + w + 1] >= 0 && filledSet.has(regionMap[i + w + 1])) {
          neighborFilled = regionMap[i + w + 1];
        }
        if (neighborFilled >= 0) {
          const rgb = palRgb.get(regions[neighborFilled].colorNum) ?? [250, 249, 247];
          data[p] = rgb[0];
          data[p + 1] = rgb[1];
          data[p + 2] = rgb[2];
          data[p + 3] = 255;
        } else {
          data[p] = 250;
          data[p + 1] = 249;
          data[p + 2] = 247;
          data[p + 3] = 255;
        }
      } else {
        data[p] = 250;
        data[p + 1] = 249;
        data[p + 2] = 247;
        data[p + 3] = 255;
      }
    }

    pCtx.putImageData(img, 0, 0);
  }, [compiled, filledSet]);

  // Happy Color active-number checkerboard/shimmer highlight + crisp number labels
  useEffect(() => {
    if (!compiled) return;
    const hlCanvas = highlightCanvasRef.current;
    const numCanvas = numbersCanvasRef.current;
    if (!hlCanvas || !numCanvas) return;

    const { width: w, height: h, regionMap, regions } = compiled;
    hlCanvas.width = w;
    hlCanvas.height = h;
    const hlCtx = hlCanvas.getContext('2d')!;
    const hlImg = hlCtx.createImageData(w, h);
    const d = hlImg.data;

    // Highlight all UNFILLED regions matching activeColorNum with a soft diagonal Happy-Color hatch
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        const rIdx = regionMap[i];
        if (rIdx >= 0 && !filledSet.has(rIdx) && regions[rIdx].colorNum === activeColorNum) {
          const checker = ((x >> 3) + (y >> 3)) & 1;
          const p = i * 4;
          d[p] = 30;
          d[p + 1] = 77;
          d[p + 2] = 59;
          d[p + 3] = checker ? 48 : 22;
        }
      }
    }
    hlCtx.putImageData(hlImg, 0, 0);

    // Draw crisp 2x resolution number labels at Pole of Inaccessibility
    const scale = 2;
    numCanvas.width = w * scale;
    numCanvas.height = h * scale;
    const nCtx = numCanvas.getContext('2d')!;
    nCtx.setTransform(scale, 0, 0, scale, 0, 0);
    nCtx.clearRect(0, 0, w, h);
    nCtx.textAlign = 'center';
    nCtx.textBaseline = 'middle';

    for (let rIdx = 0; rIdx < regions.length; rIdx++) {
      if (filledSet.has(rIdx)) continue;
      const reg = regions[rIdx];
      const effectiveRadius = reg.maxRadius * zoom;
      if (effectiveRadius < 5.5) continue;

      const fontSize = Math.max(9, Math.min(22, reg.maxRadius * 0.85));
      const isActive = reg.colorNum === activeColorNum;
      nCtx.font = `${isActive ? '700' : '600'} ${fontSize.toFixed(1)}px system-ui, -apple-system, sans-serif`;

      if (isActive) {
        nCtx.fillStyle = '#1E4D3B';
      } else {
        nCtx.fillStyle = 'rgba(42, 38, 34, 0.72)';
      }
      nCtx.fillText(String(reg.colorNum), reg.labelX, reg.labelY);
    }
  }, [compiled, filledSet, activeColorNum, zoom]);

  // Per-color progress stats
  const colorStats = useMemo(() => {
    if (!compiled) return [];
    return compiled.palette.map((entry) => {
      let total = 0;
      let done = 0;
      for (let i = 0; i < compiled.regions.length; i++) {
        if (compiled.regions[i].colorNum === entry.num) {
          total++;
          if (filledSet.has(i)) done++;
        }
      }
      return {
        ...entry,
        total,
        done,
        complete: total > 0 && done === total,
        pct: total > 0 ? done / total : 1,
      };
    });
  }, [compiled, filledSet]);

  const totalRegions = compiled?.regions.length ?? 0;
  const filledCount = filledSet.size;
  const isComplete = totalRegions > 0 && filledCount === totalRegions;

  // Auto-advance to next incomplete color when the current color finishes
  useEffect(() => {
    if (!compiled || isComplete) return;
    const currentStat = colorStats.find((s) => s.num === activeColorNum);
    if (currentStat && currentStat.total > 0 && currentStat.complete) {
      const next = colorStats.find((s) => s.total > 0 && !s.complete);
      if (next) {
        setActiveColorNum(next.num);
        showToast(`#${activeColorNum} complete! Switched to #${next.num}`);
      }
    }
  }, [colorStats, activeColorNum, compiled, isComplete, showToast]);

  const handleTapCanvas = useCallback(
    (clientX: number, clientY: number) => {
      if (!compiled || !paintCanvasRef.current) return;
      const rect = paintCanvasRef.current.getBoundingClientRect();
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      if (nx < 0 || nx >= 1 || ny < 0 || ny >= 1) return;

      const px = Math.floor(nx * compiled.width);
      const py = Math.floor(ny * compiled.height);

      // Search exact pixel or tiny 3px radius if user tapped right on an ink line
      let rIdx = compiled.regionMap[py * compiled.width + px];
      if (rIdx < 0) {
        outer: for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const tx = px + dx;
            const ty = py + dy;
            if (tx >= 0 && tx < compiled.width && ty >= 0 && ty < compiled.height) {
              const cand = compiled.regionMap[ty * compiled.width + tx];
              if (cand >= 0) {
                rIdx = cand;
                break outer;
              }
            }
          }
        }
      }

      if (rIdx < 0) return;
      if (filledSet.has(rIdx)) return;

      const region = compiled.regions[rIdx];
      if (region.colorNum !== activeColorNum) {
        showToast(`That area is #${region.colorNum} — tap #${region.colorNum} below`);
        return;
      }

      setFilledSet((prev) => {
        const next = new Set(prev);
        next.add(rIdx);
        return next;
      });
      setUndoStack((prev) => [...prev, rIdx]);
      setHintPulse({ x: region.labelX, y: region.labelY });
      window.setTimeout(() => setHintPulse(null), 500);
    },
    [compiled, filledSet, activeColorNum, showToast]
  );

  const handleLocateHint = () => {
    if (!compiled) return;
    // Find largest unfilled region matching activeColorNum (or first incomplete color)
    let targetReg = compiled.regions.find(
      (r, idx) => !filledSet.has(idx) && r.colorNum === activeColorNum
    );
    if (!targetReg) {
      const anyIdx = compiled.regions.findIndex((_, idx) => !filledSet.has(idx));
      if (anyIdx < 0) return;
      targetReg = compiled.regions[anyIdx];
      setActiveColorNum(targetReg.colorNum);
    }

    const nextZoom = Math.max(zoom, 2.2);
    setZoom(nextZoom);

    if (paintCanvasRef.current && viewportRef.current) {
      const vp = viewportRef.current.getBoundingClientRect();
      // Offset pan so (labelX, labelY) centers in viewport
      const baseScale = Math.min(
        (vp.width - 32) / compiled.width,
        (vp.height - 32) / compiled.height
      );
      const dx = (compiled.width * 0.5 - targetReg.labelX) * baseScale * nextZoom;
      const dy = (compiled.height * 0.5 - targetReg.labelY) * baseScale * nextZoom;
      setPan({ x: dx, y: dy });
    }

    setHintPulse({ x: targetReg.labelX, y: targetReg.labelY });
    window.setTimeout(() => setHintPulse(null), 1600);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const lastId = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setFilledSet((prev) => {
      const next = new Set(prev);
      next.delete(lastId);
      return next;
    });
  };

  const isDevHost =
    import.meta.env.DEV ||
    (typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'));

  const handleDevColorAll = () => {
    if (!compiled) return;
    const allIds = new Set<number>();
    for (let i = 0; i < compiled.regions.length; i++) {
      allIds.add(i);
    }
    setFilledSet(allIds);
    setUndoStack([]);
    showToast(`Dev: Filled all ${compiled.regions.length} regions`);
  };

  const handleReset = () => {
    setFilledSet(new Set());
    setUndoStack([]);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    showToast('Page reset');
  };

  const handleDownloadFinished = () => {
    if (!compiled || !paintCanvasRef.current || !inkCanvasRef.current) return;
    const out = document.createElement('canvas');
    out.width = compiled.width;
    out.height = compiled.height;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(paintCanvasRef.current, 0, 0);
    ctx.drawImage(inkCanvasRef.current, 0, 0);
    const link = document.createElement('a');
    link.href = out.toDataURL('image/png');
    link.download = `${page.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-colored.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#F1EDE4] dark:bg-[#141312] text-[#1F1D1B] dark:text-[#F3F0EA] overflow-hidden select-none">
      {/* Top Studio Header */}
      <header className="h-14 sm:h-16 px-3 sm:px-5 bg-[#FAF9F7] dark:bg-[#181715] border-b border-[#DFDBD2] dark:border-[#2C2926] flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label="Back to Color by Number"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] flex items-center justify-center hover:bg-[#F3F0EA] dark:hover:bg-[#2B2926] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold truncate">{page.title}</h1>
            <p className="text-[11px] text-[#6B655D] dark:text-[#A39C92] tabular-nums">
              {totalRegions > 0
                ? `${filledCount} / ${totalRegions} regions · ${Math.round((filledCount / totalRegions) * 100)}%`
                : 'Preparing optimized regions…'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            aria-label="Undo fill"
            title="Undo last fill"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <div className="hidden sm:flex items-center bg-[#EFECE6] dark:bg-[#242220] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.35).toFixed(2)))}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white dark:hover:bg-[#312E2A] cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="px-2 text-xs font-semibold tabular-nums cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(6, +(z + 0.35).toFixed(2)))}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white dark:hover:bg-[#312E2A] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            title="Fit page"
            aria-label="Fit page"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] flex items-center justify-center cursor-pointer sm:hidden"
          >
            <Maximize className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleLocateHint}
            disabled={isComplete || !compiled}
            title="Find an unfilled region for the active number"
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#E8B244]/18 border border-[#D9A043]/40 text-[#7A5311] dark:text-[#F2C76E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Crosshair className="w-4 h-4" />
            <span className="hidden sm:inline">Hint</span>
          </button>

          {isDevHost && (
            <button
              type="button"
              onClick={handleDevColorAll}
              disabled={isComplete || !compiled}
              title="Dev tester: fill all regions at once"
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-violet-500/15 border border-violet-500/40 text-violet-700 dark:text-violet-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Color All</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] flex items-center justify-center cursor-pointer"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-[#F2C76E]" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleReset}
            title="Reset page"
            aria-label="Reset page"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#DFDBD2] dark:border-[#322F2B] bg-white dark:bg-[#22201E] flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleDownloadFinished}
            disabled={!compiled}
            title="Download colored PNG"
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span className="hidden md:inline">Save PNG</span>
          </button>
        </div>
      </header>

      {/* Main Interactive Canvas Viewport */}
      <div
        ref={viewportRef}
        className="flex-1 relative overflow-hidden flex items-center justify-center touch-none"
        onWheel={(e) => {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.2 : -0.2;
          setZoom((z) => Math.max(0.75, Math.min(6, +(z + delta).toFixed(2))));
        }}
        onPointerDown={(e) => {
          dragRef.current = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            origPanX: pan.x,
            origPanY: pan.y,
            moved: false,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d.active || d.pointerId !== e.pointerId) return;
          const dx = e.clientX - d.startX;
          const dy = e.clientY - d.startY;
          if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
            d.moved = true;
          }
          if (d.moved) {
            setPan({ x: d.origPanX + dx, y: d.origPanY + dy });
          }
        }}
        onPointerUp={(e) => {
          const d = dragRef.current;
          if (!d.active || d.pointerId !== e.pointerId) return;
          d.active = false;
          if (!d.moved) {
            handleTapCanvas(e.clientX, e.clientY);
          }
        }}
      >
        {loading && (
          <div className="text-sm font-medium text-[#5C574F] dark:text-[#A8A196]">
            Optimizing regions &amp; number placement…
          </div>
        )}

        {loadError && (
          <div className="text-sm font-medium text-[#B5384B] dark:text-[#F4909F]">
            {loadError}
          </div>
        )}

        {compiled && !loading && (
          <div
            className="relative aspect-[3/4] max-h-[calc(100%-24px)] max-w-[calc(100%-24px)] h-full shadow-[0_14px_40px_rgba(0,0,0,0.22)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.28),0_18px_48px_rgba(0,0,0,0.75)] rounded-xl overflow-hidden bg-[#FAF9F7]"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            <canvas
              ref={paintCanvasRef}
              className="w-full h-full block"
            />
            <canvas
              ref={highlightCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
            <canvas
              ref={inkCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
            <canvas
              ref={numbersCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {hintPulse && (
              <div
                aria-hidden="true"
                className="absolute w-10 h-10 -ml-5 -mt-5 rounded-full border-4 border-[#E8B244] bg-[#E8B244]/25 animate-ping pointer-events-none"
                style={{
                  left: `${(hintPulse.x / compiled.width) * 100}%`,
                  top: `${(hintPulse.y / compiled.height) * 100}%`,
                }}
              />
            )}
          </div>
        )}

        {/* Toast feedback pill */}
        {toastMsg && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-[#181715]/90 text-white text-xs font-semibold shadow-lg pointer-events-none z-40">
            {toastMsg}
          </div>
        )}

        {/* Completion Celebration Pill */}
        {isComplete && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-2xl bg-[#1E4D3B] text-white text-xs sm:text-sm font-semibold shadow-xl flex items-center gap-2.5 z-40">
            <Sparkles className="w-4 h-4 text-[#F2D399]" />
            <span>Masterpiece Complete! ({totalRegions} regions)</span>
            <button
              type="button"
              onClick={handleDownloadFinished}
              className="px-2.5 py-1 rounded-lg bg-white text-[#1E4D3B] text-xs font-bold cursor-pointer"
            >
              Download
            </button>
          </div>
        )}
      </div>

      {/* Bottom Happy Color Numbered Palette Dock */}
      {compiled && (
        <footer className="bg-[#FAF9F7] dark:bg-[#181715] border-t border-[#DFDBD2] dark:border-[#2C2926] px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shrink-0 z-30">
          <div className="max-w-5xl mx-auto flex items-center gap-2.5 overflow-x-auto studio-scroll py-1 px-1">
            {colorStats.map((item) => {
              if (item.total === 0) return null;
              const active = item.num === activeColorNum;
              const [r, g, b] = hexToRgb(item.hex);
              const lightBg = relativeLuminance(r, g, b) > 0.62;
              const radius = 21;
              const circ = 2 * Math.PI * radius;
              const dashOffset = circ * (1 - item.pct);

              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() => setActiveColorNum(item.num)}
                  title={`#${item.num} ${item.name} (${item.done}/${item.total})`}
                  className={`relative shrink-0 flex flex-col items-center gap-1 px-1.5 py-1 rounded-2xl transition-all cursor-pointer ${
                    active
                      ? 'bg-[#1E4D3B]/12 dark:bg-[#74C6A3]/16 scale-105'
                      : item.complete
                      ? 'opacity-45 hover:opacity-80'
                      : 'hover:bg-[#EFECE5] dark:hover:bg-[#262421]'
                  }`}
                >
                  <div className="relative w-12 h-12 flex items-center justify-center">
                    <svg className="absolute inset-0 w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                      <circle
                        cx="24"
                        cy="24"
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        className="text-black/10 dark:text-white/15"
                        strokeWidth="3"
                      />
                      <circle
                        cx="24"
                        cy="24"
                        r={radius}
                        fill="none"
                        stroke={active ? '#1E4D3B' : '#74C6A3'}
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={dashOffset}
                      />
                    </svg>
                    <span
                      className="w-9 h-9 rounded-full border border-black/15 dark:border-white/20 flex items-center justify-center text-sm font-bold shadow-xs"
                      style={{
                        backgroundColor: item.hex,
                        color: lightBg ? '#1F1D1B' : '#FFFFFF',
                      }}
                    >
                      {item.complete ? <Check className="w-4 h-4 stroke-[2.5]" /> : item.num}
                    </span>
                  </div>
                  <span className="text-[10px] font-medium text-[#5C574F] dark:text-[#A8A196] max-w-[56px] truncate">
                    {item.done}/{item.total}
                  </span>
                </button>
              );
            })}
          </div>
        </footer>
      )}
    </div>
  );
};
