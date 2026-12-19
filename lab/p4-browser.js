import { convertImageToLineArt as current } from '../src/lib/lineArtConverter';
import { convertImageToLineArt as candidate } from 'candidate';
import { buildLineArtBarrierMask, selectRegion } from '../src/lib/brushStrokeBuffer';
import * as engine from '../src/lib/brushEngine';
import { capturePaint, restoreFrame } from '../src/lib/paintHistory';
const check = (value, msg) => {
  if (!value) throw Error(msg);
};
const median = (a) => {
  const sorted = a.slice().sort((a, b) => a - b);
  return (sorted[Math.floor(a.length / 2)] + sorted[Math.floor((a.length - 1) / 2)]) / 2;
};
const clock = () => performance.now();
function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c.getContext('2d', { willReadFrequently: true });
}
function scene(kind) {
  const c = canvas(360, 480),
    seeds = [];
  let seed = 528;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function oval(x, y, a, b, color, rotation = 0, probe = true) {
    c.beginPath();
    c.ellipse(x, y, a, b, rotation, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (probe) seeds.push([x, y]);
  }
  function box(x, y, w, h, color, probe = true) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
    if (probe) seeds.push([x + w / 2, y + h / 2]);
  }
  const dark = '#233148',
    gold = '#f8b653',
    cream = '#fdf0c8',
    red = '#a4364c';
  box(0, 0, 360, 480, '#83bbc9', false);
  if (kind === 0) {
    oval(180, 230, 149, 193, dark, 0, false);
    oval(180, 245, 120, 150, '#e4a37e', 0, false);
    oval(180, 340, 29, 12, red);
    for (const x of [129, 231]) {
      oval(x, 214, 32, 21, cream, 0, false);
      oval(x, 214, 13, 16, dark);
      oval(x, 275, 21, 12, '#c5635b');
    }
    oval(152, 96, 84, 35, dark, -0.38, false);
  } else if (kind === 1) {
    for (const x of [88, 272]) oval(x, 132, 56, 60, dark);
    oval(180, 255, 147, 151, '#bb6533', 0, false);
    for (let i = 0; i < 2800; i++) {
      const x = rnd() * 294 - 147,
        y = rnd() * 300 - 150;
      if (x * x + y * y < 20000)
        oval(x + 180, y + 255, 1, 8, rnd() < 0.5 ? '#864522' : '#d58b52', -x * 0.005, false);
    }
    for (const x of [121, 239]) oval(x, 213, 16, 21, dark);
    oval(180, 301, 70, 54, cream, 0, false);
    oval(180, 283, 26, 19, dark);
  } else if (kind === 2) {
    box(173, 240, 14, 240, '#335a43', false);
    oval(105, 390, 69, 24, '#335a43', 0.56, false);
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5;
      oval(180 + 94 * Math.sin(a), 192 - 94 * Math.cos(a), 41, 62, red, a);
    }
    oval(180, 192, 46, 46, gold, 0, false);
  } else {
    box(43, 180, 274, 246, cream, false);
    c.beginPath();
    c.moveTo(12, 180);
    c.lineTo(180, 48);
    c.lineTo(348, 180);
    c.fillStyle = red;
    c.fill();
    for (const x of [70, 236]) for (const y of [213, 319]) box(x, y, 54, 63, dark);
    box(149, 307, 62, 119, red);
    oval(180, 135, 24, 24, gold, 0, false);
  }
  const im = c.getImageData(0, 0, 360, 480);
  for (let i = 0; i < im.data.length; i += 4) {
    const x = (i / 4) % 360,
      y = Math.floor(i / 1440);
    const d = (rnd() - 0.5) * 45 + 12 * Math.sin(x * 0.11 + y * 0.07) + 20 * (x / 360 - 0.5);
    for (let k = 0; k < 3; k++) im.data[i + k] += d;
  }
  c.putImageData(im, 0, 0);
  return { c, seeds };
}
async function conversion(order) {
  const sheet = canvas(4 * 252, 3 * 336 + 36);
  sheet.fillStyle = '#fff';
  sheet.fillRect(0, 0, 1008, 1044);
  const rows = [];
  for (let j = 0; j < 4; j++) {
    const { c, seeds } = scene(j);
    const before = c.canvas.toDataURL();
    sheet.drawImage(c.canvas, j * 252, 0, 252, 336);
    for (const mode of ['bold', 'fine']) {
      for (const w of [360, 540]) {
        const opts = {
          mode,
          thickness: 3,
          detail: 68,
          contrast: 72,
          preset: ['portrait', 'pets', 'balanced', 'scene'][j],
          closeGaps: true,
        };
        for (const index of (j + w) % 2 ? [1, 0] : [0, 1]) {
          const t = clock(),
            h = (w * 4) / 3;
          const output = [current, candidate][index](c.canvas, opts, w, h);
          const ms = clock() - t;
          const img = new Image();
          img.src = output.transparentOverlayDataUrl;
          await img.decode();
          const ink = canvas(w, h);
          ink.drawImage(img, 0, 0);
          const barrier = buildLineArtBarrierMask(ink.canvas);
          const pad = Math.round(0.04 * w),
            fit = (w - 2 * pad) / 360;
          const probes = seeds.map(([x, y]) => [
            Math.floor(pad + x * fit),
            Math.floor(h / 2 + (y - 240) * fit),
          ]);
          const success = probes.filter(([x, y], i) => {
            const r = selectRegion(barrier, x, y);
            return (
              r &&
              r.pixelCount > w * h * 0.001 &&
              r.pixelCount < w * h * 0.15 &&
              !probes.some(([px, py], k) => k !== i && r.mask[py * w + px]) &&
              !r.mask[Math.ceil(pad + 12) * w + pad + 12]
            );
          }).length;
          let solid = 0;
          const data = ink.getImageData(0, 0, w, h).data;
          for (let i = 3; i < data.length; i += 4) if (data[i] > 110) solid++;
          rows.push({ j, mode, w, index, ms, success, ink: solid / (w * h) });
          if (w === 540 && mode === 'bold') {
            const top = 336 + (index ^ order) * 354;
            sheet.drawImage(ink.canvas, j * 252, top + 18, 252, 336);
            sheet.fillStyle = '#183835';
            sheet.font = 'bold 15px Arial';
            sheet.fillText(index ^ order ? 'B' : 'A', j * 252 + 5, top + 15);
          }
        }
        check(before === c.canvas.toDataURL(), 'source changed');
      }
    }
  }
  return { rows, url: sheet.canvas.toDataURL() };
}
export async function run(order) {
  const { rows, url } = await conversion(order[0]);
  check(
    rows.length === 32 && rows.every((r) => r.ink > 0.01 && r.ink < 0.6),
    'conversion output missing or overfilled',
  );
  for (const r of rows.filter((r) => r.index && (r.j >= 2 || r.mode === 'fine'))) {
    const baseline = rows.find((b) => !b.index && b.j === r.j && b.w === r.w && b.mode === r.mode);
    check(
      baseline.ink === r.ink && r.success === baseline.success,
      'unexpected change to non-target presets',
    );
  }
  const comparison = [0, 1].map((index) => {
    const cases = rows.filter((r) => r.index === index);
    return {
      fills: cases.reduce((n, r) => n + r.success, 0),
      ms: median(cases.filter((r) => r.j < 2 && r.mode === 'bold').map((r) => r.ms)),
      ink: median(cases.map((r) => r.ink)),
    };
  });
  check(comparison[1].fills > comparison[0].fills, 'no measured improvement');
  for (const r of rows.filter((r) => r.index)) {
    const baseline = rows.find((b) => !b.index && b.j === r.j && b.w === r.w && b.mode === r.mode);
    check(r.success >= baseline.success, 'lost a previously usable fill');
  }
  const wet = await watercolor(order[1]);
  return {
    images: { conversion: url, wet: wet.url },
    comparison,
    rows,
    samples: wet.samples,
    reload: wet.reload,
    profile: profile(),
    gpu: await gpuProbe(wet.pixels),
  };
}
// One redistribution at lift on the existing wet footprint. Each pixel can give
// at most 4 × 12% of its pigment and receive at most its remaining capacity.
function settle(ctx, rect, mask) {
  const [left, top, w, h] = rect;
  const image = ctx.getImageData(...rect),
    data = image.data;
  const delta = new Int16Array(w * h);
  const stride = ctx.canvas.width;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = (top + y) * stride + x + left,
        a = data[i * 4 + 3];
      if (a < 12 || !mask[j]) continue;
      for (let dir = 0; dir < 4; dir++) {
        if (
          (!dir && !x) ||
          (dir === 1 && x === w - 1) ||
          (dir === 2 && !y) ||
          (dir === 3 && y === h - 1)
        )
          continue;
        const dx = dir === 0 ? -1 : dir === 1 ? 1 : 0,
          dy = dir === 2 ? -1 : dir === 3 ? 1 : 0;
        const k = i + dx + dy * w,
          b = data[4 * k + 3];
        if (!mask[j + dx + dy * stride] || b < 8 || b >= a) continue;
        const moved = Math.floor((a - b) * 0.12);
        delta[i] -= moved;
        delta[k] += moved;
      }
    }
  let net = 0,
    moved = 0;
  for (let i = 0; i < delta.length; i++) {
    const d = delta[i];
    if (!d) continue;
    const p = 4 * i,
      alpha = data[p + 3] + d;
    check(alpha >= 0 && alpha <= 255, 'invalid mass');
    data[p + 3] = alpha;
    if (d > 0) {
      moved += d;
      const stain = 1 - Math.min(0.16, d / 160);
      for (let k = 0; k < 3; k++) data[p + k] *= stain;
    }
    net += d;
  }
  check(net === 0, 'pigment budget');
  ctx.putImageData(image, left, top);
  return moved;
}
function stroke(ctx, points, color, size, wet, region, frame) {
  const b = engine.getPooledStrokeBuffer();
  const state = engine.createBrushEngineState();
  const cfg = {
    type: 'watercolor',
    styles: { watercolor: 1 },
    size,
    opacity: 0.68,
    flow: 0.81,
    pressureSensitivity: true,
    bloomAmount: 48,
    color,
  };
  const t = clock();
  b.beginStroke(ctx.canvas.width, ctx.canvas.height, region);
  for (let i = 1; i < points.length; i++)
    engine.renderBufferedBrushSegment(b, points[i - 1], points[i], cfg, state, ctx, frame);
  const t1 = clock();
  const moved = wet
    ? settle(
        b.ctx,
        [b.dirtyMinX, b.dirtyMinY, b.dirtyMaxX - b.dirtyMinX, b.dirtyMaxY - b.dirtyMinY],
        region.mask,
      )
    : 0;
  const t2 = clock();
  check(b.commitTo(ctx, cfg.opacity, engine.getStrokeCompositeOp(cfg.type)), 'no commit');
  ctx.getImageData(60, 80, 1, 1);
  return { draw: t1 - t, settle: t2 - t1, commit: clock() - t2, moved };
}
const path = (x, y, dx, dy, n, bend = 0) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return {
      x: x + t * dx,
      y: y + t * dy + bend * Math.sin(6.28 * t),
      pressure: 0.68 + 0.28 * Math.sin(t * Math.PI),
      pointerType: 'pen',
      timestamp: 8 * i,
    };
  });
function lock(w, h) {
  const c = canvas(w, h);
  c.fillRect(w - 28, 0, 1, h);
  return selectRegion(buildLineArtBarrierMask(c.canvas), 32, 32);
}
async function watercolor(order) {
  const w = 318,
    h = 158,
    region = lock(w, h),
    sheet = canvas(w * 3, (h + 24) * 2);
  sheet.fillStyle = '#fffaf3';
  sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
  const samples = [],
    reload = [];
  let pixels;
  for (const [k, colors] of [
    ['#1765a1', '#e8b62a'],
    ['#a13744', '#268472'],
    ['#be694f', '#f4b584'],
  ].entries()) {
    for (const reverse of [false, true]) {
      const outputs = [];
      for (const wet of [false, true]) {
        const ctx = canvas(w, h);
        let mass = 0,
          prior,
          priorPng;
        for (const i of reverse ? [1, 0] : [0, 1]) {
          const points = i === 0 ? path(42, 50, 275, 64, 42, 14) : path(258, 38, -215, 80, 42, -6);
          prior = capturePaint(ctx);
          priorPng = ctx.canvas.toDataURL();
          mass += stroke(ctx, points, colors[i], 58, wet, region, prior).moved;
        }
        const px = ctx.getImageData(0, 0, w, h).data;
        for (let j = 0; j < w * h; j++) if (!region.mask[j]) check(!px[j * 4 + 3], 'paint escaped lock');
        if (wet) check(mass > 0, 'no edge transfer');
        const png = ctx.canvas.toDataURL();
        outputs.push(px);
        if (!reverse) {
          const row = Number(wet) ^ order,
            top = row * (h + 24);
          sheet.fillStyle = '#1a3937';
          sheet.font = 'bold 15px Arial';
          sheet.fillText(row ? 'B' : 'A', k * w + 12, top + 18);
          sheet.drawImage(ctx.canvas, k * w, top + 24);
        }
        const frame = capturePaint(ctx, prior);
        restoreFrame(ctx, prior, frame);
        check(ctx.canvas.toDataURL() === priorPng, 'undo changed the prior pass');
        restoreFrame(ctx, frame, prior);
        check(png === ctx.canvas.toDataURL(), 'redo changed output');
        const decoded = new Image();
        decoded.src = png;
        await decoded.decode();
        const replay = canvas(w, h);
        replay.drawImage(decoded, 0, 0);
        const loaded = replay.getImageData(0, 0, w, h).data;
        const delta = { wet, alpha: 0, raw: 0, visible: 0, channels: 0 };
        for (let i = 0; i < px.length; i += 4) {
          const a = px[i + 3],
            b = loaded[i + 3];
          delta.alpha = Math.max(delta.alpha, Math.abs(a - b));
          for (let k = i; k < i + 3; k++) {
            if (px[k] !== loaded[k]) delta.channels++;
            delta.raw = Math.max(delta.raw, Math.abs(px[k] - loaded[k]));
            delta.visible = Math.max(
              delta.visible,
              Math.abs(Math.round((px[k] * a) / 255) - Math.round((loaded[k] * b) / 255)),
            );
          }
        }
        // Preserve the exact-transport finding even for transparent channels.
        // With identical alpha, premultiplied RGB bounds the visible error on any paper.
        reload.push(delta);
        check(delta.alpha === 0 && delta.visible <= 1, 'visible PNG regression');
        if (wet) check(delta.visible <= reload[reload.length - 2].visible, 'candidate adds PNG drift');
        if (wet) pixels = px;
      }
      let changed = 0;
      for (let i = 3; i < outputs[0].length; i += 4) if (outputs[0][i] !== outputs[1][i]) changed++;
      check(changed > 100, 'no wet edge change');
      samples.push({
        k,
        reverse,
        changed,
        center: outputs.map((a) => [...a.subarray((80 * w + 150) * 4, (80 * w + 150) * 4 + 4)]),
      });
    }
  }
  return { pixels, reload, samples, url: sheet.canvas.toDataURL() };
}
function profile() {
  const ctx = canvas(900, 1200),
    region = lock(900, 1200);
  const points = path(36, 80, 858, 85, 100, 42),
    frame = capturePaint(ctx);
  const metrics = [];
  for (let n = 0; n < 10; n++)
    for (const wet of n % 2 ? [true, false] : [false, true]) {
      ctx.clearRect(0, 0, 900, 1200);
      const timings = stroke(ctx, points, '#1765a1', 48, wet, region, frame);
      if (n) metrics.push({ wet, ...timings });
    }
  return [false, true].map((wet) => {
    const list = metrics.filter((r) => r.wet === wet);
    return Object.fromEntries(
      ['draw', 'settle', 'commit'].map((k) => [k, median(list.map((r) => r[k]))]),
    );
  });
}
// Round-trip the exact CPU bytes through a texture. This is a transport check,
// not a claim that a shader would produce the same stroke or run faster.
async function gpuProbe(pixels) {
  const c = document.createElement('canvas'),
    gl = c.getContext('webgl2');
  const result = { webgl2: !!gl, webgpuAPI: !!navigator.gpu };
  if (!gl) return result;
  const input = new Uint8Array(pixels.buffer),
    output = new Uint8Array(input.length);
  function roundTrip() {
    const tex = gl.createTexture(),
      fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 318, 158, 0, gl.RGBA, gl.UNSIGNED_BYTE, input);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    check(
      gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE,
      'GPU framebuffer unavailable',
    );
    output.fill(0);
    gl.readPixels(0, 0, 318, 158, gl.RGBA, gl.UNSIGNED_BYTE, output);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
    return gl.getError() === gl.NO_ERROR && input.every((v, i) => output[i] === v);
  }
  result.exact = roundTrip();
  const loss = gl.getExtension('WEBGL_lose_context');
  if (loss) {
    result.restored = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 3000);
      c.addEventListener(
        'webglcontextlost',
        (e) => {
          e.preventDefault();
          setTimeout(() => loss.restoreContext(), 60);
        },
        { once: true },
      );
      c.addEventListener(
        'webglcontextrestored',
        () => {
          clearTimeout(timer);
          resolve(true);
        },
        { once: true },
      );
      loss.loseContext();
    });
    if (result.restored) result.restoredExact = roundTrip();
  }
  return result;
}
