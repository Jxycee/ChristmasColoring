import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Film, Pause, Play, RotateCcw, Video, X } from 'lucide-react';
import type { BakedCbnPuzzle } from '../lib/colorByNumber';
import {
  buildMosaicColorLookup,
  drawConnectedDotCell,
  drawConnectedDotSpandrels,
  drawSoftColorMergeFade,
  type MosaicBackdrop,
  type MosaicGridStyle,
  type MysteryMosaicGrid,
} from '../lib/mysteryMosaic';

export interface CbnTimelapseSource {
  kind: 'cbn';
  puzzle: BakedCbnPuzzle;
  artCanvas: HTMLCanvasElement;
  fillOrder: number[];
  title: string;
  subtitle?: string;
}

export interface MosaicTimelapseSource {
  kind: 'mosaic';
  grid: MysteryMosaicGrid;
  fillOrder: number[];
  gridStyle: MosaicGridStyle;
  backdrop: MosaicBackdrop;
  softBlend?: boolean;
  title: string;
  subtitle?: string;
  isComplete: boolean;
}

export type TimelapseSource = CbnTimelapseSource | MosaicTimelapseSource;

interface CbnTimelapseModalProps {
  isOpen: boolean;
  source: TimelapseSource | null;
  onClose: () => void;
}

const SPEED_OPTIONS = [0.5, 1, 2] as const;
type SpeedOption = (typeof SPEED_OPTIONS)[number];

const CANVAS_W = 540;
const CANVAS_H = 720;

export const CbnTimelapseModal: React.FC<CbnTimelapseModalProps> = ({
  isOpen,
  source,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<SpeedOption>(1);
  const [progress, setProgress] = useState(0); // 0..1 across fill timeline
  const [recording, setRecording] = useState(false);
  const [recordNote, setRecordNote] = useState<string | null>(null);

  const playingRef = useRef(playing);
  const speedRef = useRef(speed);
  const progressRef = useRef(progress);
  const holdStartRef = useRef(0);
  const holdEndRef = useRef(0);
  const lastFrameMsRef = useRef<number | null>(null);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  const mosaicLookup = useMemo(
    () => (source?.kind === 'mosaic' ? buildMosaicColorLookup(source.grid.palette) : null),
    [source]
  );
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  // Compute ordered steps & natural unhurried duration (Happy Color pacing: 7s–12.5s at 1x!)
  const totalSteps = useMemo(() => {
    if (!source) return 0;
    if (source.kind === 'cbn') {
      return Math.max(1, source.fillOrder.length);
    }
    return Math.max(1, source.fillOrder.length);
  }, [source]);

  const baseDurationMs = useMemo(() => {
    if (!source) return 9000;
    if (source.kind === 'cbn') {
      const count = source.fillOrder.length;
      // ~22ms per shape, gracefully clamped between 6.5s and 12.5s at 1x speed
      return Math.max(6500, Math.min(12500, 3200 + count * 19));
    }
    const count = source.fillOrder.length;
    // Mosaic tiles: unhurried 7.5s–13s reveal so you genuinely watch the mystery emerge!
    return Math.max(7500, Math.min(13000, 4000 + count * 3.2));
  }, [source]);

  // Precompute downscaled pixel buffers once per modal open for silky 60fps playback + scrubbing
  const cbnCacheRef = useRef<{
    artPixels: Uint8ClampedArray;
    pixelRank: Int32Array;
    isBorder: Uint8Array;
    totalRanks: number;
    maxCount: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen || !source) {
      cbnCacheRef.current = null;
      return;
    }

    if (source.kind === 'cbn') {
      const { puzzle, artCanvas, fillOrder } = source;
      const tmp = document.createElement('canvas');
      tmp.width = CANVAS_W;
      tmp.height = CANVAS_H;
      const tCtx = tmp.getContext('2d', { willReadFrequently: true });
      if (!tCtx) return;
      tCtx.fillStyle = '#FDFCFA';
      tCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      tCtx.drawImage(artCanvas, 0, 0, CANVAS_W, CANVAS_H);
      const artPixels = tCtx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;

      let maxId = puzzle.regions.length;
      for (const r of puzzle.regions) if (r.id > maxId) maxId = r.id;

      const rankById = new Int32Array(maxId + 1).fill(-1);
      let rank = 0;
      for (const id of fillOrder) {
        if (id > 0 && id <= maxId && rankById[id] === -1) {
          rankById[id] = rank++;
        }
      }

      const pixelRank = new Int32Array(CANVAS_W * CANVAS_H);
      const sampledId = new Uint16Array(CANVAS_W * CANVAS_H);
      for (let y = 0; y < CANVAS_H; y++) {
        const sy = Math.min(puzzle.height - 1, Math.floor((y / CANVAS_H) * puzzle.height));
        const sRow = sy * puzzle.width;
        const dRow = y * CANVAS_W;
        for (let x = 0; x < CANVAS_W; x++) {
          const sx = Math.min(puzzle.width - 1, Math.floor((x / CANVAS_W) * puzzle.width));
          const rid = puzzle.regionIdMap[sRow + sx];
          sampledId[dRow + x] = rid;
          pixelRank[dRow + x] = rid > 0 && rid <= maxId ? rankById[rid] : -1;
        }
      }

      // Crisp 1px blueprint hairline map
      const isBorder = new Uint8Array(CANVAS_W * CANVAS_H);
      for (let y = 0; y < CANVAS_H; y++) {
        const row = y * CANVAS_W;
        for (let x = 0; x < CANVAS_W; x++) {
          const i = row + x;
          const id = sampledId[i];
          if (
            id === 0 ||
            (x + 1 < CANVAS_W && sampledId[i + 1] !== id) ||
            (y + 1 < CANVAS_H && sampledId[i + CANVAS_W] !== id)
          ) {
            isBorder[i] = 1;
          }
        }
      }

      cbnCacheRef.current = {
        artPixels,
        pixelRank,
        isBorder,
        totalRanks: Math.max(1, rank),
        maxCount: puzzle.regions.length,
      };
    } else {
      cbnCacheRef.current = null;
    }

    // Reset timeline cleanly with a 650ms opening hold on the blank blueprint
    progressRef.current = 0;
    holdStartRef.current = 650;
    holdEndRef.current = 0;
    lastFrameMsRef.current = null;
    setProgress(0);
    setPlaying(true);
    setRecordNote(null);
  }, [isOpen, source]);

  // Render exact frame at normalized progress `t` (0..1)
  const renderFrameAt = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas || !source) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      if (source.kind === 'cbn') {
        const cache = cbnCacheRef.current;
        if (!cache) return;
        const { artPixels, pixelRank, isBorder, totalRanks } = cache;
        const frame = ctx.createImageData(CANVAS_W, CANVAS_H);
        const out = frame.data;

        const exactStep = t * totalRanks;
        const cutoff = Math.floor(exactStep);
        const glowWindow = Math.max(2, Math.min(12, Math.round(totalRanks * 0.022)));
        const fullyFinished = t >= 0.999 && totalRanks >= source.puzzle.regions.length;

        for (let i = 0, p = 0; i < CANVAS_W * CANVAS_H; i++, p += 4) {
          const rk = pixelRank[i];
          const isFilledNow = fullyFinished || (rk >= 0 && rk < cutoff);

          if (isFilledNow) {
            // Subtle warm pop/bloom on the most recently revealed regions!
            const age = cutoff - 1 - rk;
            if (!fullyFinished && rk >= 0 && age >= 0 && age < glowWindow) {
              const boost = (1 - age / glowWindow) * 0.22;
              out[p] = Math.min(255, Math.round(artPixels[p] + (255 - artPixels[p]) * boost));
              out[p + 1] = Math.min(255, Math.round(artPixels[p + 1] + (255 - artPixels[p + 1]) * boost));
              out[p + 2] = Math.min(255, Math.round(artPixels[p + 2] + (255 - artPixels[p + 2]) * boost));
            } else {
              out[p] = artPixels[p];
              out[p + 1] = artPixels[p + 1];
              out[p + 2] = artPixels[p + 2];
            }
            out[p + 3] = 255;
          } else if (isBorder[i]) {
            // Crisp Happy Color stone hairline on uncolored regions
            out[p] = 178;
            out[p + 1] = 172;
            out[p + 2] = 165;
            out[p + 3] = 255;
          } else {
            // Luminous alabaster paper
            out[p] = 253;
            out[p + 1] = 252;
            out[p + 2] = 250;
            out[p + 3] = 255;
          }
        }
        ctx.putImageData(frame, 0, 0);
        return;
      }

      // Mystery Pixel Mosaic timelapse renderer
      const { grid, fillOrder, gridStyle, backdrop } = source;
      const isDarkBg = backdrop === 'black';
      ctx.fillStyle = isDarkBg ? '#0B0B0E' : '#F8F5EE';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const pad = 16;
      const availW = CANVAS_W - pad * 2;
      const availH = CANVAS_H - pad * 2;
      const cellSize = Math.min(availW / grid.cols, availH / grid.rows);
      const gridW = cellSize * grid.cols;
      const gridH = cellSize * grid.rows;
      const ox = (CANVAS_W - gridW) * 0.5;
      const oy = (CANVAS_H - gridH) * 0.5;
      const dDx = gridW / Math.max(1, grid.cols - 0.5);
      const dDy = gridH / Math.max(1, grid.rows - 1);

      ctx.save();
      if (gridStyle === 'diamonds') {
        ctx.beginPath();
        ctx.rect(ox, oy, gridW, gridH);
        ctx.clip();
      }

      // Subtle empty grid matrix first so the mystery canvas feels alive from frame 0
      ctx.strokeStyle = isDarkBg ? 'rgba(255,255,255,0.08)' : 'rgba(60,55,48,0.12)';
      ctx.lineWidth = 0.75;
      for (let r = 0; r < grid.rows; r++) {
        for (let c = 0; c < grid.cols; c++) {
          const x = ox + c * cellSize;
          const y = oy + r * cellSize;
          if (gridStyle === 'dots') {
            ctx.beginPath();
            ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, cellSize * 0.36, 0, Math.PI * 2);
            ctx.stroke();
          } else if (gridStyle === 'diamonds') {
            const cx = ox + (c + ((r & 1) === 1 ? 0.5 : 0)) * dDx;
            const cy = oy + r * dDy;
            const hw = dDx * 0.46;
            const hh = dDy * 0.92;
            ctx.beginPath();
            ctx.moveTo(cx, cy - hh);
            ctx.lineTo(cx + hw, cy);
            ctx.lineTo(cx, cy + hh);
            ctx.lineTo(cx - hw, cy);
            ctx.closePath();
            ctx.stroke();
          } else {
            ctx.strokeRect(x + 0.5, y + 0.5, cellSize - 1, cellSize - 1);
          }
        }
      }

      const lookup = mosaicLookup || buildMosaicColorLookup(grid.palette);
      const cutoff = Math.floor(t * fillOrder.length);
      const popWindow = Math.max(8, Math.min(60, Math.round(fillOrder.length * 0.03)));

      const filledFlags = new Uint8Array(grid.totalCells);
      for (let idx = 0; idx < cutoff; idx++) {
        filledFlags[fillOrder[idx]] = 1;
      }
      const isFilledAtFrame = (cellIdx: number) => filledFlags[cellIdx] === 1;

      if (gridStyle === 'dots') {
        drawConnectedDotSpandrels(
          ctx,
          grid,
          isFilledAtFrame,
          lookup,
          ox,
          oy,
          cellSize,
          cellSize,
          0,
          grid.rows - 1,
          0,
          grid.cols - 1
        );
      }

      for (let idx = 0; idx < cutoff; idx++) {
        const cellIndex = fillOrder[idx];
        const col = cellIndex % grid.cols;
        const row = (cellIndex - col) / grid.cols;
        const colorNum = grid.cells[cellIndex];
        const hex = lookup.hexByNum.get(colorNum) || '#FFFFFF';
        const age = cutoff - 1 - idx;
        const scalePop =
          t < 0.995 && age < popWindow ? 0.55 + 0.45 * (1 - Math.pow(1 - (age + 1) / popWindow, 2)) : 1;

        const x = ox + col * cellSize;
        const y = oy + row * cellSize;
        const cx = x + cellSize * 0.5;
        const cy = y + cellSize * 0.5;

        if (gridStyle === 'dots') {
          drawConnectedDotCell(
            ctx,
            grid,
            isFilledAtFrame,
            col,
            row,
            cellIndex,
            x,
            y,
            cellSize,
            cellSize,
            hex,
            scalePop
          );
        } else if (gridStyle === 'diamonds') {
          ctx.fillStyle = hex;
          const dcx = ox + (col + ((row & 1) === 1 ? 0.5 : 0)) * dDx;
          const dcy = oy + row * dDy;
          const hw = dDx * 0.508 * scalePop;
          const hh = dDy * 1.014 * scalePop;
          ctx.beginPath();
          ctx.moveTo(dcx, dcy - hh);
          ctx.lineTo(dcx + hw, dcy);
          ctx.lineTo(dcx, dcy + hh);
          ctx.lineTo(dcx - hw, dcy);
          ctx.closePath();
          ctx.fill();
        } else if (scalePop < 0.99) {
          ctx.fillStyle = hex;
          const sz = cellSize * scalePop;
          ctx.fillRect(cx - sz * 0.5, cy - sz * 0.5, sz, sz);
        } else {
          ctx.fillStyle = hex;
          // Seamless edge-to-edge connected squares (zero black waffle grid!)
          ctx.fillRect(x - 0.3, y - 0.3, cellSize + 0.6, cellSize + 0.6);
        }
      }

      if (source.softBlend === true) {
        drawSoftColorMergeFade(
          ctx,
          grid,
          isFilledAtFrame,
          lookup,
          gridStyle,
          ox,
          oy,
          gridW,
          gridH,
          cellSize,
          cellSize,
          0,
          grid.rows - 1,
          0,
          grid.cols - 1
        );
      }
      ctx.restore();
    },
    [source, mosaicLookup]
  );

  // Smooth RAF playback loop
  useEffect(() => {
    if (!isOpen || !source) return;

    renderFrameAt(progressRef.current);

    const tick = (now: number) => {
      if (lastFrameMsRef.current === null) {
        lastFrameMsRef.current = now;
      }
      const dt = Math.min(80, now - lastFrameMsRef.current);
      lastFrameMsRef.current = now;

      if (playingRef.current) {
        if (holdStartRef.current > 0) {
          holdStartRef.current = Math.max(0, holdStartRef.current - dt * speedRef.current);
          renderFrameAt(0);
        } else if (progressRef.current < 1) {
          const delta = (dt * speedRef.current) / baseDurationMs;
          const next = Math.min(1, progressRef.current + delta);
          progressRef.current = next;
          setProgress(next);
          renderFrameAt(next);
          if (next >= 1) {
            holdEndRef.current = 1500;
          }
        } else if (holdEndRef.current > 0) {
          holdEndRef.current = Math.max(0, holdEndRef.current - dt);
          if (holdEndRef.current <= 0) {
            setPlaying(false);
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [isOpen, source, baseDurationMs, renderFrameAt]);

  const handleRestart = () => {
    progressRef.current = 0;
    holdStartRef.current = 550;
    holdEndRef.current = 0;
    lastFrameMsRef.current = null;
    setProgress(0);
    setPlaying(true);
    renderFrameAt(0);
  };

  const handleTogglePlay = () => {
    if (progressRef.current >= 0.999) {
      handleRestart();
      return;
    }
    lastFrameMsRef.current = null;
    setPlaying((p) => !p);
  };

  const handleScrub = (val: number) => {
    holdStartRef.current = 0;
    holdEndRef.current = 0;
    progressRef.current = val;
    setProgress(val);
    setPlaying(false);
    renderFrameAt(val);
  };

  // Export live timelapse video (WebM) directly from the canvas stream
  const handleExportVideo = () => {
    const canvas = canvasRef.current;
    if (!canvas || !source || recording) return;

    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      const link = document.createElement('a');
      link.download = `${source.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-timelapse-frame.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      setRecordNote('Saved crisp PNG snapshot (video recording unavailable in this browser).');
      return;
    }

    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    try {
      const stream = canvas.captureStream(30);
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 })
        : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${source.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-timelapse.webm`;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        setRecording(false);
        setRecordNote('Timelapse video saved!');
      };

      setRecording(true);
      setRecordNote('Recording smooth timelapse…');
      progressRef.current = 0;
      holdStartRef.current = 500;
      holdEndRef.current = 0;
      lastFrameMsRef.current = null;
      setProgress(0);
      setPlaying(true);
      recorder.start();

      const totalRecordMs = Math.round((500 + baseDurationMs) / speedRef.current) + 1200;
      window.setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, totalRecordMs);
    } catch {
      setRecording(false);
      setRecordNote('Could not start video export.');
    }
  };

  const dialog = useRef<HTMLDialogElement>(null);
  const visible = isOpen && !!source;
  useEffect(() => {
    const element = dialog.current;
    if (!visible || !element) return;
    const trigger = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [visible]);

  if (!isOpen || !source) return null;

  const currentStep = Math.round(progress * totalSteps);
  const unitLabel = source.kind === 'cbn' ? 'shapes' : 'tiles';

  return (
    <dialog
      ref={dialog}
      aria-label="Coloring timelapse"
      aria-modal="true"
      onCancel={onClose}
      className="fixed inset-0 m-0 w-full h-full max-w-none max-h-none border-0 bg-black/78 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-[#181715] text-[#F3F0EA] border border-white/14 shadow-[0_28px_80px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col max-h-[94dvh]"
      >
        {/* Theatre Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#74C6A3] inline-flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5" />
              <span>Coloring Timelapse</span>
            </p>
            <h2 className="font-display text-lg font-semibold truncate">{source.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close timelapse"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Large Crisp Stage Canvas */}
        <div className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-5 bg-[#0F0E0D]">
          <div className="relative h-full max-h-[56dvh] aspect-[3/4] rounded-xl overflow-hidden border border-white/25 shadow-[0_0_32px_rgba(255,255,255,0.12),0_18px_48px_rgba(0,0,0,0.8)] bg-[#FDFCFA]">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="w-full h-full block"
            />
          </div>
        </div>

        {/* Playback Controls + Scrubber + Speed + Video Export */}
        <div className="px-5 py-4 border-t border-white/10 bg-[#181715] space-y-3.5">
          {/* Draggable Scrubber */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={1}
              step={0.002}
              value={progress}
              onChange={(e) => handleScrub(parseFloat(e.target.value))}
              aria-label="Timelapse timeline"
              className="w-full accent-[#74C6A3] cursor-pointer h-1.5"
            />
            <div className="flex items-center justify-between text-[11px] text-[#A39C92] tabular-nums">
              <span>
                {currentStep.toLocaleString()} / {totalSteps.toLocaleString()} {unitLabel}
              </span>
              <span>{Math.round(progress * 100)}% revealed</span>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="min-h-[42px] px-4 rounded-xl bg-[#1E4D3B] hover:bg-[#256049] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{playing ? 'Pause' : progress >= 0.999 ? 'Replay' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                aria-label="Restart timelapse"
                className="min-w-[42px] min-h-[42px] rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Speed Segmented Selector */}
            <div className="flex items-center p-1 rounded-xl bg-white/8 border border-white/10">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSpeed(opt)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                    speed === opt
                      ? 'bg-[#F3F0EA] text-[#181715]'
                      : 'text-[#B8B1A6] hover:text-white'
                  }`}
                >
                  {opt}×
                </button>
              ))}
            </div>

            {/* Save Video */}
            <button
              type="button"
              onClick={handleExportVideo}
              disabled={recording}
              className="min-h-[42px] px-3.5 rounded-xl border border-white/18 bg-white/6 hover:bg-white/14 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {recording ? (
                <Video className="w-4 h-4 text-[#74C6A3] animate-pulse" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{recording ? 'Recording…' : 'Save Video'}</span>
            </button>
          </div>

          {recordNote && (
            <p className="text-[11px] text-[#74C6A3] text-center">{recordNote}</p>
          )}
        </div>
      </div>
    </dialog>
  );
};
