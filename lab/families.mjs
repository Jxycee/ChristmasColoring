import { writeFileSync } from 'node:fs';
import { h } from './browser.mjs';
const browser = await h[process.argv[3] || 'webkit'].launch();
try {
  const page = await browser.newPage();
  const origin = 'http://127.0.0.1:4213';
  await page.route('**/*', (r) =>
    r.request().url() === origin + '/'
      ? r.fulfill({ contentType: 'text/html', body: '<body></body>' })
      : new URL(r.request().url()).origin === origin
        ? r.continue()
        : r.abort(),
  );
  await page.goto(origin);
  const result = await page.evaluate(async () => {
    let seed = 123;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const engine = await import('/src/lib/brushEngine.ts'),
      fx = await import('/src/lib/animatedFx.ts');
    const { BRUSH_PRESETS } = await import('/src/data/palettes.ts');
    const { materialStyles } = await import('/src/lib/materialStroke.ts');
    const { drawPaper } = await import('/src/lib/paper.ts');
    const w = 216,
      h = 110;
    const canvas = (width = w, height = h) =>
      Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', {
        willReadFrequently: true,
      });
    const paint = canvas(),
      buffer = engine.getPooledStrokeBuffer();
    const mask = Uint8Array.from({ length: w * h }, (_, i) => +(i % w < 105));
    const region = {
      width: w,
      height: h,
      mask,
      minX: 0,
      minY: 0,
      maxX: 104,
      maxY: h - 1,
      pixelCount: h * 105,
    };
    const bytes = () => paint.getImageData(0, 0, w, h).data;
    const sheets = {},
      issues = [];
    let tested = 0,
      animations = 0;
    for (const group of ['classic', 'metals', 'nature', 'cozy', 'whimsy', 'fx']) {
      const rows = BRUSH_PRESETS.filter((p) => p.category === group).flatMap((p) =>
        (materialStyles[p.id] ?? [p.shortLabel]).map((label, i) => ({ p, label, i })),
      );
      const sheet = canvas(w * 5, Math.ceil(rows.length / 5) * (h + 28));
      sheet.fillStyle = '#f8f5ee';
      sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
      for (const [idx, { p, label, i }] of rows.entries()) {
        const id = p.id,
          x = (idx % 5) * w,
          y = Math.floor(idx / 5) * (h + 28);
        const color = p.suggestedColor || '#b83c34';
        const cfg = {
          type: id,
          size: Math.min(p.defaultSize, 34),
          opacity: p.defaultOpacity,
          flow: p.defaultFlow,
          blendStrength: 0.65,
          color,
          pressureSensitivity: true,
          styles: { [id]: i },
        };
        const points = Array.from({ length: 68 }, (_, k) => {
          const t = k / 67;
          return {
            x: 22 + 172 * t,
            y: (id === 'steam' ? 84 : 54) + Math.sin(6.28 * t) * 19,
            pressure: 0.28 + 0.68 * Math.sin(Math.PI * t),
            pointerType: 'pen',
            tiltX: 17,
            tiltY: 3,
            timestamp: k * 10,
          };
        });
        function draw(locked) {
          const state = engine.createBrushEngineState();
          const use = engine.shouldBufferStroke(id, locked);
          if (use) buffer.beginStroke(w, h, locked ? region : null);
          let prev = points[0];
          for (const pt of points) {
            if (use) engine.renderBufferedBrushSegment(buffer, prev, pt, cfg, state, paint);
            else engine.renderBrushSegment(paint, prev, pt, cfg, state);
            prev = pt;
          }
          if (use)
            buffer.commitTo(
              paint,
              engine.shouldUseStrokeBuffer(id) ? cfg.opacity : 1,
              engine.getStrokeCompositeOp(id),
            );
        }
        paint.clearRect(0, 0, w, h);
        const animated = fx.isAnimatedFxBrush(id);
        if (animated) {
          const line = fx.createFxStroke(id, color, cfg.size, cfg.opacity),
            rec = fx.createFxRecorderState();
          line.seed = 174;
          for (let j = 1; j < points.length; j++)
            fx.appendFxStrokeSegment(line, points[j - 1], points[j], rec);
          fx.renderAnimatedFxLayer(paint, [line], 0.35, 1);
          const before = bytes();
          paint.clearRect(0, 0, w, h);
          fx.renderAnimatedFxLayer(paint, [line], 1.4, 1);
          if (!bytes().some((v, k) => v !== before[k])) issues.push(id + ' static');
          animations++;
        } else {
          draw(true);
          if (!bytes().some((v, k) => k % 4 === 3 && v > 4)) issues.push(id + ' locked blank');
          if (bytes().some((v, k) => k % 4 === 3 && v && !mask[k >> 2])) issues.push(id + ' outside');
          paint.clearRect(0, 0, w, h);
          draw(false);
        }
        const pixels = bytes();
        if (!pixels.some((v, k) => k % 4 === 3 && v > 4)) issues.push(id + ' blank');
        const bright = animated || parseInt(color.slice(3, 5), 16) > 190 || id === 'snow';
        sheet.save();
        sheet.translate(x, y);
        sheet.beginPath();
        sheet.rect(1, 1, w - 2, h - 2);
        sheet.clip();
        if (bright) {
          sheet.fillStyle = '#253648';
          sheet.fillRect(0, 0, w, h);
        } else drawPaper(sheet, 'cotton', 900, 1200);
        sheet.drawImage(paint.canvas, 0, 0);
        sheet.restore();
        sheet.fillStyle = '#233a39';
        sheet.font = 'bold 13px Arial';
        sheet.fillText(materialStyles[id] ? p.label + ' / ' + label : p.label, x + 10, y + h + 17);
        tested++;
      }
      sheets[group] = sheet.canvas.toDataURL();
    }
    const { capturePaint } = await import('/src/lib/paintHistory.ts');
    function pickup(locked, reverse) {
      paint.clearRect(0, 0, w, h);
      paint.fillStyle = '#173ace';
      paint.fillRect(105, 0, 6, h);
      const frame = capturePaint(paint);
      buffer.beginStroke(w, h, locked ? region : null);
      const pt = (x) => ({ x, y: 54, pressure: 1, pointerType: 'pen', timestamp: 0 });
      const cfg = {
        type: 'pastel',
        styles: { pastel: 2 },
        size: 32,
        flow: 1,
        opacity: 1,
        color: '#c53b30',
        pressureSensitivity: true,
      };
      engine.renderBufferedBrushSegment(
        buffer,
        pt(reverse ? 30 : 180),
        pt(reverse ? 180 : 30),
        cfg,
        engine.createBrushEngineState(),
        paint,
        frame,
      );
      buffer.commitTo(paint, 1);
      return bytes()[(54 * w + 100) * 4 + 2];
    }
    const blue = pickup(false, false),
      blocked = pickup(true, false),
      reverse = pickup(false, true);
    if (blue <= Math.max(blocked, reverse) + 30 || Math.abs(blocked - reverse) > 2)
      issues.push({ blue, blocked, reverse });
    const { sunset } = await import('/lab/sunset.mjs');
    const board = canvas(1500, 640);
    board.fillStyle = '#f8f5ee';
    board.fillRect(0, 0, 1500, 640);
    for (const [j, type] of [
      'charcoal',
      'watercolor',
      'gouache',
      'crayon',
      'pastel',
      'marker',
    ].entries()) {
      const layer = canvas(500, 290);
      sunset((pts, size, opacity, color) => {
        const state = engine.createBrushEngineState();
        const cfg = {
          type,
          size,
          opacity,
          color,
          flow: 0.84,
          pressureSensitivity: true,
          styles: { [type]: 0 },
        };
        const frame = capturePaint(layer);
        buffer.beginStroke(500, 290, null);
        for (let k = 1; k < pts.length; k++)
          engine.renderBufferedBrushSegment(buffer, pts[k - 1], pts[k], cfg, state, layer, frame);
        buffer.commitTo(layer, opacity, engine.getStrokeCompositeOp(type));
      });
      board.save();
      board.translate((j % 3) * 500, Math.floor(j / 3) * 320);
      board.fillStyle = '#233a39';
      board.font = 'bold 16px Arial';
      board.fillText(type.toUpperCase() + ' / ' + materialStyles[type][0], 16, 22);
      board.translate(0, 30);
      board.beginPath();
      board.rect(0, 0, 500, 290);
      board.clip();
      drawPaper(board, 'cotton', 500, 290);
      board.drawImage(layer.canvas, 0, 0);
      board.restore();
    }
    sheets.landscape = board.canvas.toDataURL();
    return { sheets, issues, tested, animations };
  });
  for (const [name, url] of Object.entries(result.sheets))
    writeFileSync(
      '.scratch-qa/' + name + '-' + process.argv[3] + '.png',
      Buffer.from(url.split(',')[1], 'base64'),
    );
  console.log(process.argv[3], result.tested, result.animations, result.issues);
  if (result.issues.length) process.exitCode = 1;
} finally {
  await browser.close();
}
