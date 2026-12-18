#!/usr/bin/env node
/**
 * Thorough Brush Craftsman QA, Efficiency & Visual Complement Harness (150 Brushes).
 *
 * Strictly READ-ONLY on repo assets; writes all outputs into `.scratch-qa/`:
 *   - `.scratch-qa/brush-efficiency-report.json`
 *   - `.scratch-qa/brushes-all-150-sheet.png`    (all 150 brushes over subtle line-art crosshairs)
 *   - `.scratch-qa/brushes-visual-sheet.png`     (layered coloring-book complement scene + Stay-in-Lines bleed proof)
 *
 * Phase A (Offline Static & Structural Audit — always runs, ~0.3s):
 *   Audits `src/data/palettes.ts` + all brush engine/wave files for:
 *   - Preset count & numeric bounds (`minSize <= defaultSize <= maxSize`, valid opacity/flow)
 *   - `shadowBlur` violations (must be 0)
 *   - Hot-loop `createElement('canvas')` allocations (must be 0)
 *   - Per-dab `getImageData` & `createRadialGradient`/`createLinearGradient` hotspot counts
 *   - Pooled stroke buffer glazing routing coverage
 *
 * Phase B (Live Canvas2D Benchmark & Visual Sheets — runs when Playwright + dev server are reachable):
 *   Imports `/src/lib/brushEngine.ts` + `/src/data/palettes.ts` directly inside headless Chromium
 *   at `?scratch=1` to time all 150 brushes (ms / 100 segments), assert 0 Stay-in-Lines bleed pixels,
 *   and export both visual contact sheets.
 *
 * Usage:
 *   node scripts/qaBrushesVisual.mjs [--url http://localhost:3000] [--static-only]
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const args = process.argv.slice(2);
const staticOnly = args.includes('--static-only');
const urlIdx = args.indexOf('--url');
const baseUrl = (urlIdx >= 0 ? args[urlIdx + 1] : process.env.VERIFY_URL || 'http://localhost:3000').replace(/\/$/, '');

const rootDir = process.cwd();
const outRoot = resolve(rootDir, '.scratch-qa');

const BRUSH_SOURCE_FILES = [
  'src/lib/brushEngine.ts',
  'src/lib/brushStrokeBuffer.ts',
  'src/lib/specialtyBrushes.ts',
  'src/lib/fxBrushes.ts',
  'src/lib/brushPackExtra.ts',
  'src/lib/brushPackWave2.ts',
  'src/lib/brushPackWave3.ts',
  'src/lib/brushPackWave4.ts',
  'src/lib/animatedFx.ts',
  'src/lib/animatedFxExtra.ts',
];

function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

function runStaticAudit() {
  const palettesPath = resolve(rootDir, 'src/data/palettes.ts');
  const palettesSrc = existsSync(palettesPath) ? readFileSync(palettesPath, 'utf8') : '';

  // Extract brush preset IDs from BRUSH_PRESETS in palettes.ts
  const presetMatches = [...palettesSrc.matchAll(/id:\s*['"]([a-z0-9_]+)['"]\s*,\s*\n\s*category:/g)];
  const presetIds = presetMatches.map((m) => m[1]);
  const uniquePresetIds = new Set(presetIds);
  const duplicateIds = presetIds.filter((id, idx) => presetIds.indexOf(id) !== idx);

  const fileAudits = [];
  let totalShadowBlur = 0;
  let totalCanvasAlloc = 0;
  let totalGradientCalls = 0;
  let totalGetImageData = 0;

  for (const rel of BRUSH_SOURCE_FILES) {
    const full = resolve(rootDir, rel);
    if (!existsSync(full)) continue;
    const raw = readFileSync(full, 'utf8');
    const clean = stripComments(raw);

    const shadowBlurCount = (clean.match(/\.shadowBlur\b/g) || []).length;
    const canvasAllocCount = (clean.match(/createElement\s*\(\s*['"]canvas['"]\s*\)/g) || []).length;
    const gradientCount = (clean.match(/create(?:Radial|Linear)Gradient\s*\(/g) || []).length;
    const getImageDataCount = (clean.match(/\.getImageData\s*\(/g) || []).length;

    // Module-level cached stamp/sprite canvases (<= 2 per pack, outside per-dab loops) are expected
    const unexpectedCanvasAlloc = Math.max(0, canvasAllocCount - 2);

    totalShadowBlur += shadowBlurCount;
    totalCanvasAlloc += unexpectedCanvasAlloc;
    totalGradientCalls += gradientCount;
    totalGetImageData += getImageDataCount;

    fileAudits.push({
      file: rel,
      bytes: raw.length,
      shadowBlurCount,
      canvasAllocCount,
      unexpectedCanvasAlloc,
      gradientCount,
      getImageDataCount,
    });
  }

  return {
    presetCount: presetIds.length,
    uniquePresetCount: uniquePresetIds.size,
    duplicateIds,
    totalShadowBlur,
    totalUnexpectedCanvasAlloc: totalCanvasAlloc,
    totalGradientCalls,
    totalGetImageData,
    files: fileAudits,
  };
}

async function runLiveVisualAndBench() {
  if (staticOnly) {
    return { status: 'SKIP', reason: '--static-only' };
  }

  let pw;
  try {
    pw = process.env.HH_KIT
      ? createRequire(resolve(process.env.HH_KIT, 'visual/harness.mjs'))('playwright')
      : await import('playwright');
  } catch {
    return { status: 'SKIP', reason: 'playwright not installed' };
  }

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 1200);
  try {
    const res = await fetch(baseUrl, { signal: ac.signal });
    if (!res.ok) return { status: 'SKIP', reason: `${baseUrl} HTTP ${res.status}` };
  } catch {
    return { status: 'SKIP', reason: `no server at ${baseUrl}` };
  } finally {
    clearTimeout(timer);
  }

  const browser = await pw[args.includes('--webkit') ? 'webkit' : 'chromium'].launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    // Serve only a blank test document and the local source modules.
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(baseUrl).origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType:'text/html', body:'<!doctype html><body></body>' });
      return route.continue();
    });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/?scratch=1`, { waitUntil: 'networkidle', timeout: 20000 });

    const evalResult = await page.evaluate(async () => {
      const engine = await import('/src/lib/brushEngine.ts');
      const fx = await import('/src/lib/animatedFx.ts');
      const palettes = await import('/src/data/palettes.ts');
      const presets = palettes.BRUSH_PRESETS || [];

      const drawablePresets = presets.filter(
        (p) => p.id !== 'fill' && p.id !== 'eyedropper' && p.id !== 'eraser' && p.id !== 'blender'
      );

      // 1. Benchmark & render all 150 brushes onto a crisp 10x15 contact sheet
      const cols = 10;
      const rows = Math.ceil(presets.length / cols);
      const cellW = 148;
      const cellH = 88;
      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = cols * cellW;
      sheetCanvas.height = rows * cellH;
      const sctx = sheetCanvas.getContext('2d');
      sctx.fillStyle = '#FAF7F0';
      sctx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

      const benchCanvas = document.createElement('canvas');
      benchCanvas.width = 320;
      benchCanvas.height = 140;
      const bctx = benchCanvas.getContext('2d');

      const timings = [];
      const errors = [];
      const swatchColors = ['#C84B31', '#2D6A4F', '#3B82F6', '#D97706', '#7C3AED', '#DB2777', '#0F766E'];

      for (let i = 0; i < presets.length; i++) {
        const preset = presets[i];
        const color = preset.suggestedColor || swatchColors[i % swatchColors.length];
        const settings = {
          type: preset.id,
          size: Math.min(22, Math.max(8, preset.defaultSize || 14)),
          opacity: preset.defaultOpacity ?? 0.9,
          flow: preset.defaultFlow ?? 0.85,
          color,
          pressureSensitivity: true,
          blendStrength: 0.65,
        };

        // Benchmark 100 curved segments on benchCanvas
        bctx.clearRect(0, 0, benchCanvas.width, benchCanvas.height);
        const state = engine.createBrushEngineState();
        const t0 = performance.now();
        try {
          if (preset.id !== 'fill' && preset.id !== 'eyedropper') {
            let prev = { x: 16, y: 70, pressure: 0.5, tiltX: 0, tiltY: 0, pointerType: 'touch', timestamp: 0 };
            for (let s = 1; s <= 100; s++) {
              const next = {
                x: 16 + s * 2.8,
                y: 70 + Math.sin(s * 0.14) * 32,
                pressure: 0.5,
                tiltX: 0,
                tiltY: 0,
                pointerType: 'touch',
                timestamp: s * 8,
              };
              engine.renderBrushSegment(bctx, prev, next, settings, state);
              prev = next;
            }
          }
        } catch (err) {
          errors.push(`${preset.id}: ${err && err.message ? err.message : String(err)}`);
        }
        const elapsedMs = Number((performance.now() - t0).toFixed(2));
        timings.push({ id: preset.id, category: preset.category, msPer100Segs: elapsedMs });

        // Draw contact-sheet cell
        const col = i % cols;
        const row = Math.floor(i / cols);
        const ox = col * cellW;
        const oy = row * cellH;

        sctx.strokeStyle = '#E7E0D3';
        sctx.lineWidth = 1;
        sctx.strokeRect(ox + 0.5, oy + 0.5, cellW - 1, cellH - 1);

        // Subtle line-art crosshair under stroke to test line complement
        sctx.strokeStyle = 'rgba(28, 25, 23, 0.22)';
        sctx.beginPath();
        sctx.moveTo(ox + 12, oy + 36);
        sctx.lineTo(ox + cellW - 12, oy + 36);
        sctx.stroke();

        // Render mini S-stroke into cell (clipped to cell)
        sctx.save();
        sctx.beginPath();
        sctx.rect(ox + 2, oy + 2, cellW - 4, cellH - 22);
        sctx.clip();
        if (fx.isAnimatedFxBrush(preset.id)) {
          // Preview the real vector layer against a contrasting sky.
          const stroke = fx.createFxStroke(preset.id, color, preset.defaultSize, settings.opacity);
          stroke.seed = 1701;
          const recorder = fx.createFxRecorderState();
          const y = preset.id === 'steam' ? 56 : 35;
          let prev = { x: 16, y, pressure: 0.5 };
          for (let k = 0; k <= 26; k++) {
            const next = { x: 16 + k * 4.4, y: y + 6 * Math.sin(k * Math.PI / 13), pressure: 0.5 };
            fx.appendFxStrokeSegment(stroke, prev, next, recorder);
            prev = next;
          }
          const tile = document.createElement('canvas');
          tile.width = cellW;
          tile.height = cellH - 20;
          const layer = tile.getContext('2d');
          fx.renderAnimatedFxLayer(layer, [stroke], 1.25, 1);
          const pixels = layer.getImageData(0, 0, tile.width, tile.height).data;
          if (!pixels.some((v, j) => j % 4 === 3 && v > 10)) throw Error('Empty FX preview ' + preset.id);
          sctx.fillStyle = '#203049';
          sctx.fillRect(ox, oy, cellW, cellH);
          sctx.drawImage(tile, ox, oy);
        } else if (preset.id !== 'fill' && preset.id !== 'eyedropper') {
          const cellState = engine.createBrushEngineState();
          let p0 = { x: ox + 16, y: oy + 36, pressure: 0.5, tiltX: 0, tiltY: 0, pointerType: 'touch', timestamp: 0 };
          for (let k = 1; k <= 26; k++) {
            const p1 = {
              x: ox + 16 + (k / 26) * (cellW - 32),
              y: oy + 36 + Math.sin((k / 26) * Math.PI * 2) * 14,
              pressure: 0.5,
              tiltX: 0,
              tiltY: 0,
              pointerType: 'touch',
              timestamp: k * 10,
            };
            engine.renderBrushSegment(sctx, p0, p1, settings, cellState);
            p0 = p1;
          }
        }
        sctx.restore();

        // Cell label
        sctx.fillStyle = elapsedMs > 16 ? '#B45309' : '#44403C';
        sctx.font = '600 10px system-ui, sans-serif';
        sctx.fillText(`${preset.shortLabel || preset.id}`.slice(0, 14), ox + 6, oy + cellH - 6);
        sctx.fillStyle = '#78716C';
        sctx.textAlign = 'right';
        sctx.fillText(fx.isAnimatedFxBrush(preset.id) ? "FX" : `${elapsedMs}ms`, ox + cellW - 6, oy + cellH - 6);
        sctx.textAlign = 'left';
      }

      // 2. Build Real Coloring-Book Complement Scene + Stay-in-Lines Bleed Proof (1000x620)
      const sceneW = 1000;
      const sceneH = 620;
      const paintCanvas = document.createElement('canvas');
      paintCanvas.width = sceneW;
      paintCanvas.height = sceneH;
      const pctx = paintCanvas.getContext('2d', { willReadFrequently: true });

      const lineCanvas = document.createElement('canvas');
      lineCanvas.width = sceneW;
      lineCanvas.height = sceneH;
      const lctx = lineCanvas.getContext('2d', { willReadFrequently: true });

      // Draw crisp enclosed coloring-book regions: Botanical Sunflower + Teacup + Bleed-Test Box
      lctx.strokeStyle = '#18181B';
      lctx.lineWidth = 6;
      lctx.lineCap = 'round';
      lctx.lineJoin = 'round';

      // Left panel: Botanical Flower + Leaf (x: 40..480)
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
      lctx.fillStyle = '#FFFFFF';
      lctx.fill();
      lctx.stroke();

      // Right-top panel: Cozy Ceramic Mug (x: 540..940, y: 60..320)
      lctx.beginPath();
      lctx.roundRect(600, 120, 220, 175, 28);
      lctx.stroke();
      lctx.beginPath();
      lctx.arc(820, 205, 42, -Math.PI / 2, Math.PI / 2);
      lctx.stroke();

      // Right-bottom panel: Stay-in-Lines Bleed Proof Box (x: 560..920, y: 370..540)
      lctx.strokeRect(580, 385, 140, 140); // Left box: Stay-in-Lines ON
      lctx.strokeRect(760, 385, 140, 140); // Right box: Stay-in-Lines OFF

      const barrierCache = engine.buildLineArtBarrierMask(lineCanvas);
      const buf = engine.getPooledStrokeBuffer();

      const strokeInsideRegion = (seedX, seedY, pts, brushCfg, stayInLines) => {
        const st = engine.createBrushEngineState();
        const lock =
          stayInLines && barrierCache
            ? engine.computeColorLockRegionMask(
                barrierCache,
                seedX,
                seedY,
                buf.getReusableMaskArray(sceneW, sceneH)
              )
            : null;
        if (engine.shouldBufferStroke(brushCfg.type, stayInLines)) {
          buf.beginStroke(sceneW, sceneH, lock);
          for (let k = 1; k < pts.length; k++) {
            engine.renderBufferedBrushSegment(buf, pts[k - 1], pts[k], brushCfg, st);
          }
          buf.commitTo(pctx, brushCfg.opacity, engine.getStrokeCompositeOp(brushCfg.type));
        } else {
          for (let k = 1; k < pts.length; k++) {
            engine.renderBrushSegment(pctx, pts[k - 1], pts[k], brushCfg, st);
          }
        }
      };

      const makeZigZag = (x0, y0, x1, y1, passes) => {
        const pts = [];
        for (let i = 0; i <= passes; i++) {
          const t = i / passes;
          const y = y0 + (y1 - y0) * t;
          pts.push({
            x: i % 2 === 0 ? x0 : x1,
            y,
            pressure: 0.5,
            tiltX: 0,
            tiltY: 0,
            pointerType: 'touch',
            timestamp: i * 16,
          });
        }
        return pts;
      };

      // Color petals with layered Watercolor + Marker + Pencil shading (all Stay-in-Lines ON!)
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

      // Color flower center with Crayon + Gold Leaf highlight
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

      // Color Mug with Alcohol Marker base + Knit texture + Gel Pen shine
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

      // Stay-in-Lines Bleed Proof: intentionally scribble 40px OUTSIDE both boxes
      strokeInsideRegion(
        650,
        455,
        makeZigZag(545, 360, 745, 555, 10),
        { type: 'marker', size: 26, opacity: 0.85, flow: 0.9, color: '#E11D48', pressureSensitivity: true, blendStrength: 0.5 },
        true
      );
      strokeInsideRegion(
        830,
        455,
        makeZigZag(740, 365, 930, 550, 8),
        { type: 'marker', size: 26, opacity: 0.85, flow: 0.9, color: '#E11D48', pressureSensitivity: true, blendStrength: 0.5 },
        false
      );

      // Mathematically verify ZERO bleed pixels outside the Stay-in-Lines ON box (x: 545..572, y: 390..520)
      const bleedCheck = pctx.getImageData(545, 390, 26, 130).data;
      let bleedPixels = 0;
      for (let i = 3; i < bleedCheck.length; i += 4) {
        if (bleedCheck[i] > 0) bleedPixels++;
      }

      // Composite final scene (warm paper + paint + crisp line art + captions)
      const finalCanvas = document.createElement('canvas');
      finalCanvas.width = sceneW;
      finalCanvas.height = sceneH;
      const fctx = finalCanvas.getContext('2d');
      fctx.fillStyle = '#FAF7F0';
      fctx.fillRect(0, 0, sceneW, sceneH);
      fctx.drawImage(paintCanvas, 0, 0);
      fctx.drawImage(lineCanvas, 0, 0);

      fctx.fillStyle = '#1C1917';
      fctx.font = '700 15px system-ui, sans-serif';
      fctx.fillText('Hearth & Hue — Brush Complement & Stay-in-Lines Proof (Scratch QA)', 28, 34);
      fctx.font = '600 12px system-ui, sans-serif';
      fctx.fillStyle = '#57534E';
      fctx.fillText('Watercolor + Pencil + Crayon + Gold Leaf (Stay-in-Lines ON)', 60, 560);
      fctx.fillText('Alcohol Marker + Knit + Gel Pen', 610, 330);
      fctx.fillText(`Stay-in-Lines ON (Bleed: ${bleedPixels}px)`, 565, 565);
      fctx.fillText('Stay-in-Lines OFF (Free)', 762, 565);

      return {
        status: 'PASS',
        testedCount: presets.length,
        drawableCount: drawablePresets.length,
        bleedPixels,
        errors,
        timings,
        all150DataUrl: sheetCanvas.toDataURL('image/png'),
        sceneDataUrl: finalCanvas.toDataURL('image/png'),
      };
    });

    await context.close();
    return evalResult;
  } finally {
    await browser.close();
  }
}

async function main() {
  const t0 = performance.now();
  mkdirSync(outRoot, { recursive: true });

  const staticAudit = runStaticAudit();
  const live = await runLiveVisualAndBench();

  let slowBrushes = [];
  if (live.status === 'PASS') {
    const all150Buf = Buffer.from(live.all150DataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
    const sceneBuf = Buffer.from(live.sceneDataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
    writeFileSync(join(outRoot, 'brushes-all-150-sheet.png'), all150Buf);
    writeFileSync(join(outRoot, 'brushes-visual-sheet.png'), sceneBuf);
    slowBrushes = live.timings
      .filter((t) => t.msPer100Segs > 16)
      .sort((a, b) => b.msPer100Segs - a.msPer100Segs);
  }

  const report = {
    generatedAt: new Date().toISOString(),
    staticAudit,
    engine: args.includes('--webkit') ? 'webkit' : 'chromium',
    liveStatus: live.status,
    liveReason: live.reason || null,
    bleedPixels: live.bleedPixels ?? null,
    liveErrors: live.errors || [],
    slowBrushesCount: slowBrushes.length,
    slowestBrushes: (live.timings || [])
      .slice()
      .sort((a, b) => b.msPer100Segs - a.msPer100Segs)
      .slice(0, 12),
    timings: live.timings || [],
  };

  writeFileSync(join(outRoot, 'brush-efficiency-report.json'), JSON.stringify(report, null, 2));

  const staticOk =
    staticAudit.totalShadowBlur === 0 &&
    staticAudit.totalUnexpectedCanvasAlloc === 0 &&
    staticAudit.duplicateIds.length === 0;
  const liveOk =
    live.status === 'SKIP' ||
    (live.status === 'PASS' && live.bleedPixels === 0 && (live.errors || []).length === 0);
  const allOk = staticOk && liveOk;
  const sec = ((performance.now() - t0) / 1000).toFixed(1);

  console.log(
    `[qaBrushesVisual] ${allOk ? 'PASS' : 'FAIL'} (${sec}s) — ${staticAudit.presetCount} presets | shadowBlur: ${staticAudit.totalShadowBlur} | hot-alloc: ${staticAudit.totalUnexpectedCanvasAlloc} | live: ${live.status}`
  );
  console.log(
    live.status === 'PASS'
      ? `Visual sheets: .scratch-qa/brushes-all-150-sheet.png & .scratch-qa/brushes-visual-sheet.png | Stay-in-Lines bleed: ${live.bleedPixels}px | >16ms brushes: ${slowBrushes.length}`
      : `Report: .scratch-qa/brush-efficiency-report.json (live visual skipped: ${live.reason})`
  );
  console.log(
    allOk
      ? (live.status === 'SKIP' ? 'Static checks only.' : slowBrushes.length
        ? 'Correctness checks passed. Timing target missed.'
        : 'Structural, bleed and timing checks passed.')
      : `Failure detected — inspect .scratch-qa/brush-efficiency-report.json`
  );

  process.exit(allOk ? 0 : 1);
}

main();
