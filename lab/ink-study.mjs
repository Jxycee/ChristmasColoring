// Offline material studies. A group is one wet application of one color.
// A dry application is composited separately over the finished previous layer.
import { getPooledStrokeBuffer } from '/src/lib/brushStrokeBuffer.ts';
const clamp = (x) => Math.max(0, Math.min(1, x));
const noise = (x, y) => {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296 - 0.5;
};
function wash(x, y, step) {
  const u = x / step,
    v = y / step,
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  return (
    (1 - b) * ((1 - a) * noise(i, j) + a * noise(i + 1, j)) +
    b * ((1 - a) * noise(i, j + 1) + a * noise(i + 1, j + 1))
  );
}
const side = 128;
const patch = new ImageData(side, side);
const coverage = new Float32Array(side * side);
const fringe = new Float32Array(side * side);
const depth = new Float32Array(side * side);
const overlap = new Float32Array(side * side);

export function wetPass(ctx, paths, cfg, kind, collect) {
  const felt = kind === 'felt',
    chisel = kind === 'chisel',
    delicate = kind === 'delicate',
    diffuse = kind === 'diffuse',
    water = kind === 'wash' || delicate || diffuse;
  const r = cfg.size * (felt ? 0.4 : water ? 0.66 : 0.5);
  const feather = Math.min(
    Math.max(1, r * 0.58),
    chisel ? 1.65 : delicate ? 4.6 : diffuse ? 8 : water ? 3 : felt ? 1.7 : 3.6,
  );
  const color = parseInt(cfg.color.slice(1), 16);
  const buffer = getPooledStrokeBuffer();
  const target = buffer.beginStroke(ctx.canvas.width, ctx.canvas.height, null);
  // Broad nib sizes retain enough contact on the narrow axis for adjacent passes.
  const aspect = 3.4 - 1.35 * clamp((cfg.size - 8) / 16);
  const tiles = new Map();
  const pad = Math.ceil(r * 1.4 + 2);
  for (const path of paths) {
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(i - 1, 0)],
        b = path[i];
      const rect = buffer.markSegmentDirty(a.x, a.y, b.x, b.y, pad);
      if (!rect) continue;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        len = Math.hypot(dx, dy);
      // Fixed diagonal broad nib. The path sweeps its full contact face.
      const du = chisel ? 0.8 * dx - 0.6 * dy : dx,
        dv = chisel ? (0.6 * dx + 0.8 * dy) * aspect : dy;
      const seg = {
        seed: Math.floor(path[0].x * 7 + path[0].y * 13),
        a,
        du,
        dv,
        dx,
        dy,
        len,
        rect,
        inv: 1 / (du * du + dv * dv || 1),
      };
      for (let y = rect.y >> 7; y <= (rect.y + rect.h - 1) >> 7; y++)
        for (let x = rect.x >> 7; x <= (rect.x + rect.w - 1) >> 7; x++) {
          const id = y * 65536 + x;
          if (!tiles.has(id)) tiles.set(id, { x: x * side, y: y * side, paths: new Map() });
          const groups = tiles.get(id).paths;
          if (!groups.has(path)) groups.set(path, []);
          groups.get(path).push(seg);
        }
    }
  }
  for (const { x: left, y: top, paths: groups } of tiles.values()) {
    patch.data.fill(0);
    coverage.fill(0);
    fringe.fill(0);
    overlap.fill(0);
    for (const segments of groups.values()) {
      depth.fill(0);
      for (const { seed, a, du, dv, dx, dy, len, rect, inv } of segments) {
        const endX = Math.min(left + side, rect.x + rect.w),
          endY = Math.min(top + side, rect.y + rect.h);
        for (let y = Math.max(top, rect.y); y < endY; y++)
          for (let x = Math.max(left, rect.x); x < endX; x++) {
            const px = x + 0.5 - a.x,
              py = y + 0.5 - a.y;
            const u = chisel ? 0.8 * px - 0.6 * py : px,
              v = chisel ? (0.6 * px + 0.8 * py) * aspect : py;
            const t = clamp((u * du + v * dv) * inv);
            const dist = Math.sqrt((u - t * du) ** 2 + (v - t * dv) ** 2);
            if (dist > r + 5) continue;
            const j = (y - top) * side + x - left;
            const fiber = len ? noise(Math.floor((py * dx - px * dy) / len), seed) : 0;
            const edge =
              r -
              dist +
              (water
                ? wash(x, y, 9) * (delicate ? 2.2 : diffuse ? 1.5 : 6)
                : felt
                  ? noise(x, y) * 1.3
                  : 0);
            const amount = clamp(0.5 + edge / feather);
            const strength = felt
              ? 0.89 + 0.18 * fiber + 0.14 * noise(x, y)
              : chisel
                ? 0.96 + 0.014 * fiber
                : 1;
            depth[j] = Math.max(depth[j], amount * strength);
            fringe[j] = Math.max(fringe[j], edge);
          }
      }
      // A self-crossing never deposits twice. A separate wet stroke adds
      // only a fraction of its ink to areas that are already saturated.
      for (let j = 0; j < depth.length; j++) {
        const a = coverage[j],
          b = depth[j];
        overlap[j] = Math.max(overlap[j], Math.min(a, b));
        coverage[j] = Math.max(a, b) + Math.min(a, b) * (1 - Math.max(a, b)) * (felt ? 0.64 : 0.23);
      }
    }
    for (let j = 0; j < coverage.length; j++) {
      if (!coverage[j]) continue;
      const x = left + (j % side),
        y = top + (j >> 7),
        edge = fringe[j];
      const pool = Math.exp(-((edge - 1.6) ** 2) / 2.2);
      const density = water
        ? 0.49 +
          (delicate ? 0.105 : diffuse ? 0.02 : 0.28) * pool +
          0.26 * wash(x, y, 28) +
          0.16 * wash(x, y, 8) +
          0.14 * noise(x, y)
        : felt
          ? 1
          : chisel
            ? 0.97 + 0.09 * noise(x, y) + 0.05 * wash(x, y, 4)
            : 0.82 + 0.095 * pool + 0.074 * noise(x, y) + 0.045 * wash(x, y, 5);
      const k = j * 4,
        d = patch.data;
      const paper = water ? 0 : 8 * noise(x, y) + 4 * wash(x, y, 3);
      d[k] = (color >> 16) + paper;
      d[k + 1] = ((color >> 8) & 255) + paper;
      d[k + 2] = (color & 255) + paper;
      d[k + 3] =
        255 *
        clamp(
          (coverage[j] * density + overlap[j] * (water ? 0.04 : felt ? 0.055 : chisel ? 0.018 : 0.065)) *
            cfg.flow,
        );
    }
    if (collect) {
      for (let j = 0; j < coverage.length; j++)
        if (coverage[j]) collect(left + (j % side), top + (j >> 7), patch.data[4 * j + 3] / 255);
    } else target.putImageData(patch, left, top);
  }
  if (collect) buffer.cancelStroke();
  else buffer.commitTo(ctx, cfg.opacity);
}

// Lab study only. Deposit each pigment separately, then transport it through
// the same damp paper. A new group leaves the dried layer underneath intact.
export function organicPass(ctx, groups, cfg) {
  const points = groups.flatMap((g) => g.paths.flat());
  const margin = Math.ceil(cfg.size + 8);
  const left = Math.max(0, Math.floor(Math.min(...points.map((p) => p.x))) - margin);
  const top = Math.max(0, Math.floor(Math.min(...points.map((p) => p.y))) - margin);
  const w = Math.min(ctx.canvas.width, Math.ceil(Math.max(...points.map((p) => p.x))) + margin) - left;
  const h = Math.min(ctx.canvas.height, Math.ceil(Math.max(...points.map((p) => p.y))) + margin) - top;
  if (w <= 0 || h <= 0) return;
  const n = w * h;
  const damp = new Float32Array(n),
    water = new Float32Array(n);
  const pigments = groups.map(({ color, paths }) => {
    const mass = new Float32Array(n);
    wetPass(ctx, paths, { ...cfg, color }, 'diffuse', (x, y, alpha) => {
      const j = (y - top) * w + x - left;
      if (x < left || y < top || x >= left + w || y >= top + h) return;
      mass[j] = alpha;
      damp[j] = Math.max(damp[j], Math.min(1, alpha * 3));
    });
    const rgb = parseInt(color.slice(1), 16);
    return { mass, rgb: [rgb >> 16, (rgb >> 8) & 255, rgb & 255] };
  });
  // Smooth puddles with irregular boundaries. Water pushes pigment to
  // the perimeter of each puddle, leaving lighter interiors.
  for (let j = 0; j < n; j++) {
    if (!damp[j]) continue;
    const x = left + (j % w),
      y = top + Math.floor(j / w);
    const field = wash(x + 47, y - 9, 31) + 0.39 * wash(x, y, 11) + 0.18 * wash(x, y, 4);
    const t = clamp((field - 0.025) * 4.6);
    water[j] = t * t * (3 - 2 * t) * (0.65 + 0.35 * damp[j]);
  }
  const bloom = 0.185 * clamp((cfg.bloomAmount ?? 50) / 100) * 2;
  const dx = new Float32Array(n),
    dy = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    if (!damp[j]) continue;
    if (j % w !== w - 1) dx[j] = Math.min(damp[j], damp[j + 1]) * (water[j] - water[j + 1]) * bloom;
    if (j + w < n) dy[j] = Math.min(damp[j], damp[j + w]) * (water[j] - water[j + w]) * bloom;
  }
  const delta = new Float32Array(n);
  for (const { mass } of pigments) {
    for (let step = 0; step < 64; step++) {
      delta.fill(0);
      for (let j = 0; j < n; j++) {
        if (!damp[j]) continue;
        const a = mass[j],
          b = mass[j + 1],
          c = mass[j + w];
        const fx =
          j % w === w - 1
            ? 0
            : 0.17 * (a - b) * Math.min(damp[j], damp[j + 1]) + dx[j] * (dx[j] > 0 ? a : b);
        const fy =
          j + w >= n ? 0 : 0.17 * (a - c) * Math.min(damp[j], damp[j + w]) + dy[j] * (dy[j] > 0 ? a : c);
        delta[j] -= fx + fy;
        if (fx) delta[j + 1] += fx;
        if (fy) delta[j + w] += fy;
      }
      for (let j = 0; j < n; j++) mass[j] += delta[j];
    }
  }
  const buffer = getPooledStrokeBuffer();
  const target = buffer.beginStroke(ctx.canvas.width, ctx.canvas.height, null);
  buffer.markSegmentDirty(left, top, left + w, top + h, 0);
  const img = target.createImageData(w, h);
  for (let j = 0; j < n; j++) {
    if (!damp[j]) continue;
    const x = left + (j % w),
      y = top + Math.floor(j / w);
    const grain = 1 + 0.32 * noise(x, y) + 0.19 * wash(x, y, 2);
    let total = 0;
    for (const p of pigments) total += p.mass[j];
    if (!total) continue;
    for (let k = 0; k < 3; k++) {
      let absorb = 0;
      for (const p of pigments) absorb += p.mass[j] * Math.log((p.rgb[k] + 1) / 256);
      img.data[j * 4 + k] = 256 * Math.exp(absorb / total) - 1;
    }
    img.data[j * 4 + 3] = 255 * clamp((total * grain) / (1 + Math.max(0, total - 0.48) * 0.68));
  }
  target.putImageData(img, left, top);
  buffer.commitTo(ctx, cfg.opacity);
}
