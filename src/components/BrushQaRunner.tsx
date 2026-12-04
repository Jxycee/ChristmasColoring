import React, { useEffect, useRef, useState } from 'react';
import { BRUSH_PRESETS } from '../data/palettes';
import {
  createBrushEngineState,
  renderBrushSegment,
  renderBufferedBrushSegment,
  type StrokePoint,
} from '../lib/brushEngine';
import {
  buildLineArtBarrierMask,
  computeColorLockRegionMask,
  getPooledStrokeBuffer,
  getStrokeCompositeOp,
  shouldBufferStroke,
} from '../lib/brushStrokeBuffer';
import type { BrushSettings } from '../types';

interface TimingRow {
  id: string;
  category: string;
  msPer100Segs: number;
}

interface QaSummary {
  totalBrushes: number;
  errors: string[];
  slowOver16ms: TimingRow[];
  top10Slowest: TimingRow[];
  avgMsPer100Segs: number;
  bleedOutsideOn: number;
  bleedOutsideOff: number;
}

export const BrushQaRunner: React.FC = () => {
  const sheet150Ref = useRef<HTMLCanvasElement | null>(null);
  const sheetSceneRef = useRef<HTMLCanvasElement | null>(null);
  const [summary, setSummary] = useState<QaSummary | null>(null);

  useEffect(() => {
    const sCanvas = sheet150Ref.current;
    const vCanvas = sheetSceneRef.current;
    if (!sCanvas || !vCanvas) return;

    const cols = 10;
    const rows = Math.ceil(BRUSH_PRESETS.length / cols);
    const cellW = 140;
    const cellH = 82;
    sCanvas.width = cols * cellW;
    sCanvas.height = rows * cellH;
    const sctx = sCanvas.getContext('2d');
    if (!sctx) return;

    sctx.fillStyle = '#FCFBF8';
    sctx.fillRect(0, 0, sCanvas.width, sCanvas.height);

    const benchCanvas = document.createElement('canvas');
    benchCanvas.width = 400;
    benchCanvas.height = 200;
    const bctx = benchCanvas.getContext('2d', { willReadFrequently: true });
    if (!bctx) return;

    const timings: TimingRow[] = [];
    const errors: string[] = [];

    for (let i = 0; i < BRUSH_PRESETS.length; i++) {
      const preset = BRUSH_PRESETS[i];
      const settings: BrushSettings = {
        type: preset.id,
        size: Math.min(36, Math.max(8, preset.defaultSize || 18)),
        opacity: preset.defaultOpacity ?? 0.85,
        flow: preset.defaultFlow ?? 0.85,
        color: preset.suggestedColor || '#1E4D3B',
        pressureSensitivity: true,
        blendStrength: 0.5,
      };

      const state = createBrushEngineState();
      bctx.clearRect(0, 0, 400, 200);
      const t0 = performance.now();
      try {
        if (preset.id !== 'fill' && preset.id !== 'eyedropper') {
          let prev: StrokePoint = {
            x: 20,
            y: 100,
            pressure: 0.5,
            tiltX: 0,
            tiltY: 0,
            pointerType: 'touch',
            timestamp: 0,
          };
          for (let s = 1; s <= 100; s++) {
            const next: StrokePoint = {
              x: 20 + (s / 100) * 360,
              y: 100 + Math.sin(s * 0.25) * 40,
              pressure: 0.5,
              tiltX: 0,
              tiltY: 0,
              pointerType: 'touch',
              timestamp: s * 8,
            };
            renderBrushSegment(bctx, prev, next, settings, state);
            prev = next;
          }
        }
      } catch (err) {
        errors.push(`${preset.id}: ${err instanceof Error ? err.message : String(err)}`);
      }
      const elapsedMs = Number((performance.now() - t0).toFixed(2));
      timings.push({ id: preset.id, category: preset.category, msPer100Segs: elapsedMs });

      const col = i % cols;
      const row = Math.floor(i / cols);
      const ox = col * cellW;
      const oy = row * cellH;

      sctx.strokeStyle = '#E7E0D3';
      sctx.lineWidth = 1;
      sctx.strokeRect(ox + 0.5, oy + 0.5, cellW - 1, cellH - 1);

      sctx.strokeStyle = 'rgba(28, 25, 23, 0.22)';
      sctx.beginPath();
      sctx.moveTo(ox + 12, oy + 36);
      sctx.lineTo(ox + cellW - 12, oy + 36);
      sctx.stroke();

      sctx.save();
      sctx.beginPath();
      sctx.rect(ox + 2, oy + 2, cellW - 4, cellH - 22);
      sctx.clip();
      if (preset.id !== 'fill' && preset.id !== 'eyedropper') {
        const cellState = createBrushEngineState();
        let p0: StrokePoint = {
          x: ox + 16,
          y: oy + 36,
          pressure: 0.5,
          tiltX: 0,
          tiltY: 0,
          pointerType: 'touch',
          timestamp: 0,
        };
        for (let k = 1; k <= 26; k++) {
          const p1: StrokePoint = {
            x: ox + 16 + (k / 26) * (cellW - 32),
            y: oy + 36 + Math.sin((k / 26) * Math.PI * 2) * 14,
            pressure: 0.5,
            tiltX: 0,
            tiltY: 0,
            pointerType: 'touch',
            timestamp: k * 10,
          };
          renderBrushSegment(sctx, p0, p1, settings, cellState);
          p0 = p1;
        }
      }
      sctx.restore();

      sctx.fillStyle = elapsedMs > 16 ? '#B45309' : '#44403C';
      sctx.font = '600 10px system-ui, sans-serif';
      sctx.fillText(`${preset.shortLabel || preset.id}`.slice(0, 14), ox + 6, oy + cellH - 6);
      sctx.fillStyle = '#78716C';
      sctx.textAlign = 'right';
      sctx.fillText(`${elapsedMs}ms`, ox + cellW - 6, oy + cellH - 6);
      sctx.textAlign = 'left';
    }

    // Visual Coloring-Book Complement Scene + Stay-in-Lines Bleed Proof (1000x620)
    const sceneW = 1000;
    const sceneH = 620;
    const paintCanvas = document.createElement('canvas');
    paintCanvas.width = sceneW;
    paintCanvas.height = sceneH;
    const pctx = paintCanvas.getContext('2d', { willReadFrequently: true })!;

    const lineCanvas = document.createElement('canvas');
    lineCanvas.width = sceneW;
    lineCanvas.height = sceneH;
    const lctx = lineCanvas.getContext('2d', { willReadFrequently: true })!;

    lctx.strokeStyle = '#18181B';
    lctx.lineWidth = 6;
    lctx.lineCap = 'round';
    lctx.lineJoin = 'round';

    const fcx = 260;
    const fcy = 270;
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      lctx.save();
      lctx.translate(fcx + Math.cos(a) * 95, fcy + Math.sin(a) * 95);
      lctx.rotate(a);
      lctx.beginPath();
      lctx.ellipse(0, 0, 56, 28, 0, 0, Math.PI * 2);
      lctx.stroke();
      lctx.restore();
    }
    lctx.beginPath();
    lctx.arc(fcx, fcy, 58, 0, Math.PI * 2);
    lctx.save();
    lctx.globalCompositeOperation = 'destination-out';
    lctx.fillStyle = '#000000';
    lctx.fill();
    lctx.restore();
    lctx.stroke();

    lctx.beginPath();
    lctx.roundRect(600, 120, 220, 175, 28);
    lctx.stroke();
    lctx.beginPath();
    lctx.arc(820, 205, 42, -Math.PI / 2, Math.PI / 2);
    lctx.stroke();

    lctx.strokeRect(560, 385, 130, 130);
    lctx.strokeRect(770, 385, 130, 130);

    const barrierCache = buildLineArtBarrierMask(lineCanvas);
    const buf = getPooledStrokeBuffer();

    const strokeInsideRegion = (
      seedX: number,
      seedY: number,
      pts: StrokePoint[],
      brushCfg: BrushSettings,
      stayInLines: boolean
    ) => {
      const st = createBrushEngineState();
      const lock =
        stayInLines && barrierCache
          ? computeColorLockRegionMask(
              barrierCache,
              seedX,
              seedY,
              buf.getReusableMaskArray(sceneW, sceneH)
            )
          : null;
      if (shouldBufferStroke(brushCfg.type, stayInLines)) {
        buf.beginStroke(sceneW, sceneH, lock);
        for (let k = 1; k < pts.length; k++) {
          renderBufferedBrushSegment(buf, pts[k - 1], pts[k], brushCfg, st);
        }
        buf.commitTo(pctx, brushCfg.opacity, getStrokeCompositeOp(brushCfg.type));
      } else {
        for (let k = 1; k < pts.length; k++) {
          renderBrushSegment(pctx, pts[k - 1], pts[k], brushCfg, st);
        }
      }
    };

    const makeZigZag = (x0: number, y0: number, x1: number, y1: number, passes: number): StrokePoint[] => {
      const pts: StrokePoint[] = [];
      for (let i = 0; i <= passes; i++) {
        const t = i / passes;
        pts.push({
          x: i % 2 === 0 ? x0 : x1,
          y: y0 + (y1 - y0) * t,
          pressure: 0.5,
          tiltX: 0,
          tiltY: 0,
          pointerType: 'touch',
          timestamp: i * 16,
        });
      }
      return pts;
    };

    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const px = fcx + Math.cos(a) * 105;
      const py = fcy + Math.sin(a) * 105;
      strokeInsideRegion(
        px,
        py,
        makeZigZag(px - 60, py - 50, px + 60, py + 50, 10),
        { type: 'watercolor', size: 34, opacity: 0.72, flow: 0.85, color: '#F59E0B', pressureSensitivity: true, blendStrength: 0.5 },
        true
      );
      strokeInsideRegion(
        px,
        py,
        makeZigZag(px - 45, py - 25, px + 45, py + 25, 6),
        { type: 'pencil', size: 18, opacity: 0.78, flow: 0.85, color: '#D97706', pressureSensitivity: true, blendStrength: 0.5 },
        true
      );
    }

    strokeInsideRegion(
      fcx,
      fcy,
      makeZigZag(fcx - 70, fcy - 70, fcx + 70, fcy + 70, 12),
      { type: 'crayon', size: 28, opacity: 0.92, flow: 0.9, color: '#78350F', pressureSensitivity: true, blendStrength: 0.5 },
      true
    );
    strokeInsideRegion(
      fcx,
      fcy,
      makeZigZag(fcx - 30, fcy - 30, fcx + 25, fcy + 10, 5),
      { type: 'goldleaf', size: 14, opacity: 0.85, flow: 0.85, color: '#FBBF24', pressureSensitivity: true, blendStrength: 0.5 },
      true
    );

    strokeInsideRegion(
      710,
      210,
      makeZigZag(580, 110, 840, 305, 12),
      { type: 'marker', size: 42, opacity: 0.78, flow: 0.9, color: '#0F766E', pressureSensitivity: true, blendStrength: 0.5 },
      true
    );
    strokeInsideRegion(
      710,
      210,
      makeZigZag(610, 155, 805, 255, 6),
      { type: 'knit', size: 24, opacity: 0.7, flow: 0.85, color: '#99F6E4', pressureSensitivity: true, blendStrength: 0.5 },
      true
    );
    strokeInsideRegion(
      710,
      210,
      [
        { x: 635, y: 150, pressure: 0.5, tiltX: 0, tiltY: 0, pointerType: 'touch', timestamp: 0 },
        { x: 635, y: 245, pressure: 0.5, tiltX: 0, tiltY: 0, pointerType: 'touch', timestamp: 80 },
      ],
      { type: 'gelpen', size: 9, opacity: 0.95, flow: 1, color: '#FFFFFF', pressureSensitivity: true, blendStrength: 0.5 },
      true
    );

    strokeInsideRegion(
      625,
      450,
      makeZigZag(530, 360, 720, 540, 10),
      { type: 'marker', size: 26, opacity: 0.85, flow: 0.9, color: '#E11D48', pressureSensitivity: true, blendStrength: 0.5 },
      true
    );
    strokeInsideRegion(
      835,
      450,
      makeZigZag(755, 360, 925, 540, 8),
      { type: 'marker', size: 26, opacity: 0.85, flow: 0.9, color: '#E11D48', pressureSensitivity: true, blendStrength: 0.5 },
      false
    );

    // Count bleed outside locked box (x: 560..690, y: 385..515) vs unlocked box (x: 770..900, y: 385..515)
    const pData = pctx.getImageData(0, 0, sceneW, sceneH).data;
    let bleedOutsideOn = 0;
    for (let y = 350; y <= 555; y++) {
      for (let x = 520; x <= 730; x++) {
        if (x >= 556 && x <= 694 && y >= 381 && y <= 519) continue;
        if (pData[(y * sceneW + x) * 4 + 3] > 10) bleedOutsideOn++;
      }
    }
    let bleedOutsideOff = 0;
    for (let y = 350; y <= 555; y++) {
      for (let x = 740; x <= 945; x++) {
        if (x >= 766 && x <= 904 && y >= 381 && y <= 519) continue;
        if (pData[(y * sceneW + x) * 4 + 3] > 10) bleedOutsideOff++;
      }
    }

    vCanvas.width = sceneW;
    vCanvas.height = sceneH;
    const vctx = vCanvas.getContext('2d')!;
    vctx.fillStyle = '#FCFBF8';
    vctx.fillRect(0, 0, sceneW, sceneH);
    vctx.drawImage(paintCanvas, 0, 0);
    vctx.drawImage(lineCanvas, 0, 0);

    vctx.fillStyle = '#1C1917';
    vctx.font = '700 13px system-ui, sans-serif';
    vctx.fillText('Botanical Complement (Watercolor + Pencil + Crayon + Gold Leaf)', 40, 42);
    vctx.fillText('Ceramic Mug (Marker Glaze + Knit + Gel Pen)', 555, 42);
    vctx.fillText(`Stay-in-Lines ON (${bleedOutsideOn}px bleed)`, 530, 560);
    vctx.fillText(`Stay-in-Lines OFF (${bleedOutsideOff}px bleed)`, 755, 560);

    const sorted = [...timings].sort((a, b) => b.msPer100Segs - a.msPer100Segs);
    const avg = Number(
      (timings.reduce((acc, r) => acc + r.msPer100Segs, 0) / Math.max(1, timings.length)).toFixed(2)
    );
    setSummary({
      totalBrushes: timings.length,
      errors,
      slowOver16ms: sorted.filter((r) => r.msPer100Segs > 16),
      top10Slowest: sorted.slice(0, 10),
      avgMsPer100Segs: avg,
      bleedOutsideOn,
      bleedOutsideOff,
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#1F1D1B] p-4 space-y-4">
      <div className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
        <h1 className="text-lg font-bold">Brush Craftsman QA — 150 Brushes Live Benchmark &amp; Complement Sheet</h1>
        {summary ? (
          <pre data-testid="brush-qa-summary" className="mt-2 text-xs bg-[#F5F2EC] p-3 rounded-xl overflow-x-auto">
            {JSON.stringify(summary, null, 2)}
          </pre>
        ) : (
          <p className="text-sm text-[#6B655D]">Running 150-brush benchmark…</p>
        )}
      </div>
      <div className="space-y-4">
        <canvas ref={sheetSceneRef} className="max-w-full h-auto rounded-2xl border border-[#DFDBD2] shadow" />
        <canvas ref={sheet150Ref} className="max-w-full h-auto rounded-2xl border border-[#DFDBD2] shadow" />
      </div>
    </div>
  );
};
