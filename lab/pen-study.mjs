// Compare a technical nib, a flexible pointed nib and a loaded brush tip.
// Coverage is the union of a continuous stroke, even on self crossings.
import { getPooledStrokeBuffer } from '/src/lib/brushStrokeBuffer.ts';
function tooth(x, y) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296 - 0.5;
}
export function inkLine(ctx, points, cfg, style) {
  const pad = Math.ceil(cfg.size * 0.8 + 2);
  const left = Math.max(0, Math.floor(Math.min(...points.map((p) => p.x))) - pad);
  const top = Math.max(0, Math.floor(Math.min(...points.map((p) => p.y))) - pad);
  const w = Math.min(ctx.canvas.width, Math.ceil(Math.max(...points.map((p) => p.x))) + pad) - left;
  const h = Math.min(ctx.canvas.height, Math.ceil(Math.max(...points.map((p) => p.y))) + pad) - top;
  if (w <= 0 || h <= 0) return;
  const buf = getPooledStrokeBuffer();
  const target = buf.beginStroke(ctx.canvas.width, ctx.canvas.height, null);
  buf.markSegmentDirty(left, top, left + w, top + h, 0);
  const patch = target.createImageData(w, h),
    d = patch.data;
  const rgb = parseInt(cfg.color.slice(1), 16);
  let arc = 0;
  for (let k = 0; k < points.length; k++) {
    const a = points[Math.max(0, k - 1)],
      b = points[k],
      dx = b.x - a.x,
      dy = b.y - a.y;
    const len = Math.hypot(dx, dy),
      down = len ? Math.max(0, dy / len) : 0;
    const x1 = Math.min(left + w, Math.ceil(Math.max(a.x, b.x)) + pad),
      y1 = Math.min(top + h, Math.ceil(Math.max(a.y, b.y)) + pad);
    for (let y = Math.max(top, Math.floor(Math.min(a.y, b.y)) - pad); y < y1; y++) {
      for (let x = Math.max(left, Math.floor(Math.min(a.x, b.x)) - pad); x < x1; x++) {
        const u = x + 0.5 - a.x,
          v = y + 0.5 - a.y;
        const t = len ? Math.max(0, Math.min(1, (u * dx + v * dy) / (len * len))) : 0;
        const pressure = a.pressure + (b.pressure - a.pressure) * t;
        const size = cfg.size;
        const radius =
          style === 0
            ? Math.max(0.5, size * 0.255)
            : style === 1
              ? 0.3 + size * (0.055 + pressure * (0.14 + 0.36 * down))
              : 0.2 + size * 0.64 * pressure ** 1.55;
        const dist = Math.sqrt((u - dx * t) ** 2 + (v - dy * t) ** 2);
        const grain = tooth(x, y);
        const strand = len ? (v * dx - u * dy) / len : 0;
        const brush =
          style === 2 ? tooth(Math.floor(strand * 1.8), Math.floor((arc + len * t) / 18)) : 0;
        const cover = Math.min(1, radius - dist + 0.5 + grain * 0.32 + brush * 0.85);
        if (cover <= 0) continue;
        const j = ((y - top) * w + x - left) * 4;
        const alpha = 255 * cover * cfg.flow * (0.97 + grain * 0.06 + brush * 0.39);
        if (alpha <= d[j + 3]) continue;
        d[j] = (rgb >> 16) + grain * 7;
        d[j + 1] = ((rgb >> 8) & 255) + grain * 7;
        d[j + 2] = (rgb & 255) + grain * 7;
        d[j + 3] = alpha;
      }
    }
    arc += len;
  }
  target.putImageData(patch, left, top);
  buf.commitTo(ctx, cfg.opacity);
}

export function botanical(ctx, style) {
  const cfg = { flow: 1, color: '#253e46' };
  function line(fn, size = 3, opacity = 1, n = 48) {
    const pts = Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n,
        [x, y] = fn(t);
      return { x, y, pressure: 0.12 + 0.81 * Math.sin(Math.PI * t) ** 0.75 };
    });
    inkLine(ctx, pts, { ...cfg, size, opacity }, style);
  }
  line((t) => [41 + 415 * t, 46 + 17 * Math.sin(t * 3 * Math.PI)], 11);
  function leaf(x, y, dx, dy, width) {
    const length = Math.hypot(dx, dy);
    const curve = (t, a) => [
      x + dx * t - (dy / length) * width * a * Math.sin(t * Math.PI),
      y + dy * t + (dx / length) * width * a * Math.sin(t * Math.PI),
    ];
    for (const a of [-0.8, 1.15]) line((t) => curve(t, a), 3.2);
    line((t) => curve(t, 0.25), 1.7);
    for (let k = 0; k < 10; k++) {
      const t = 0.04 + 0.07 * k;
      for (const a of [-0.75, 1.07])
        line((u) => curve(t + u * 0.2, 0.25 + u * (a - 0.25)), 1.15, 0.78, 13);
    }
  }
  line((t) => [212 + 68 * t + 23 * Math.sin(t * Math.PI), 407 - 209 * t], 5);
  line((t) => [254 - 121 * t, 340 - 142 * t + 14 * Math.sin(4 * t)], 3.6);
  leaf(233, 375, -144, -61, 22);
  leaf(261, 323, 146, -83, 24);
  leaf(173, 258, -85, -24, 13);
  leaf(198, 287, -12, -94, 14);
  leaf(241, 362, 122, -33, 17);
  function flower(x, y, r, count) {
    for (let k = 0; k < count; k++) {
      const angle = (k * 2 * Math.PI) / count + 0.2;
      const point = (t, a) => {
        const rad = r * (0.19 + 0.8 * t) * (0.95 + 0.07 * Math.cos(7 * angle));
        const tangent = a * r * 0.29 * Math.sin(Math.PI * t) ** 0.57;
        return [
          x + rad * Math.cos(angle) - tangent * Math.sin(angle),
          y + rad * Math.sin(angle) + tangent * Math.cos(angle),
        ];
      };
      for (const a of [-1, 1]) line((t) => point(t, a), 2.7);
      for (let j = -3; j <= 3; j++)
        line((t) => point(t * (0.28 + 0.28 * (1 + Math.cos(j * 4 + k))), j * 0.23), 1.2, 0.67, 20);
    }
    for (let k = 0; k < 55; k++) {
      const rad = Math.sqrt(k / 55) * r * 0.19,
        a = k * 2.4;
      line(
        (t) => [
          x + rad * Math.cos(a) + 1.4 * Math.sin(6.28 * t),
          y + rad * Math.sin(a) + 1.5 * Math.cos(6.28 * t),
        ],
        1.25,
        0.95,
        10,
      );
    }
  }
  flower(281, 170, 86, 10);
  flower(124, 163, 55, 9);
}
