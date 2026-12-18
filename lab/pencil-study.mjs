// Lab-only pencil studies. Sweep a connected tip, accumulate coverage once per
// stroke and let separate passes deposit fresh pigment over fixed paper tooth.
const leads = [
  // width, edge exponent, tooth contrast, striation, pigment
  [0.69, 1.15, 0.42, 0.67, 0.91],
  [0.97, 0.84, 0.53, 0.54, 0.83],
  [1.04, 0.59, 0.27, 0.32, 0.96],
];
function noise(x, y) {
  let a = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  a = Math.imul(a ^ (a >>> 16), 2246822519);
  return ((a ^ (a >>> 13)) >>> 0) / 4294967296;
}
const clamp = (x) => Math.max(0, Math.min(1, x));
const paper = Float32Array.from({ length: 65536 }, (_, i) => {
  const x = i & 255,
    y = i >> 8;
  return (
    (noise(x, y) - 0.5) * 1.25 +
    (noise(x >> 1, y >> 1) - 0.5) * 0.55 +
    (noise(x >> 2, y >> 2) - 0.5) * 0.18
  );
});
const tile = document.createElement('canvas');
tile.width = tile.height = 128;
const layer = tile.getContext('2d');
const patch = layer.createImageData(128, 128);

// For the second wax study, track paper compression independently of the
// color layer. The proof owns this short-lived single channel and resets it
// between samples. Each pass updates it once, regardless of event density.
const contact = new Uint8Array(128 * 128);
function smooth(u, v) {
  const x = Math.floor(u),
    y = Math.floor(v),
    a = u - x,
    b = v - y;
  return (
    (1 - b) * ((1 - a) * noise(x, y) + a * noise(x + 1, y)) +
    b * ((1 - a) * noise(x, y + 1) + a * noise(x + 1, y + 1)) -
    0.5
  );
}

// Dry media share the swept tip. The tooth stays fixed to the sheet while
// broken pigment follows the moving pastel stick.
const pastels = [
  [1.42, 1.7, 0.39, 0.1, 0.78],
  [1.08, 0.53, 0.79, 0.38, 0.88],
  [1.02, 0.26, 0.22, 0.48, 1],
];
function pastelTransfer(model, x, y, grain, across, travel, seed, force, streak, falloff) {
  const cotton = smooth((x + 0.34 * y) / 3.4, (y - 0.24 * x) / 2.1);
  const tooth = 0.85 * grain + 0.85 * cotton;
  const trace = smooth(across / 2.4 + seed, travel / 14);
  const pressure = force - 0.72;
  if (model === 0) {
    // Loose pigment feathers away from the center of pressure.
    const dust = 0.21 * smooth(x / 9, y / 8) + 0.17 * trace;
    return clamp(0.73 + pressure * 0.55 + dust + tooth * (0.38 + 0.35 * falloff));
  }
  if (model === 1) {
    // A chalk edge catches the high fibers and skips the paper valleys.
    const ridge = smooth((x + y * 0.47) / 5, (y - x * 0.42) / 1.25);
    const load = 0.64 + pressure * 0.73 + 0.56 * tooth + 0.45 * ridge + 0.44 * trace + 0.23 * streak;
    return 0.045 + 0.955 * clamp(load) * clamp(3.5 * load - 0.36);
  }
  // Oil binds the fine particles into heavier directional ribbons.
  const scuff = smooth(across * 1.25 + seed, travel / 26);
  return clamp(0.91 + 0.46 * pressure + 0.22 * tooth + 0.52 * scuff + 0.26 * trace + 0.15 * streak);
}

export function drawPencil(ctx, points, cfg, model) {
  const wax = cfg.type === 'crayon';
  const waxBed = wax && cfg.waxBed;
  const pastel = cfg.type === 'pastel';
  const [width, edge, tooth, striation, pigment] = pastel
    ? pastels[model]
    : wax
      ? [
          [1, 0.32, 0.66, 0.28, 1],
          [1.55, 0.16, 0.68, 0.53, 0.93],
          [1.08, 0.24, 0.4, 0.18, 1],
        ][model]
      : leads[model];
  const rgb = parseInt(cfg.color.slice(1), 16);
  const radius = cfg.size * width * 0.5;
  const segments = [];
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  let arc = 0,
    pressure = 0.58;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      dx = b.x - a.x,
      dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const speed = length / Math.max(1, b.timestamp - a.timestamp);
    const pen = b.pointerType === 'pen';
    const p = pen
      ? b.pressure
      : (0.86 - 0.48 * clamp((speed - 0.3) / 1.9)) * (0.64 + 0.36 * clamp((arc + length) / 14));
    const tilt = pen ? clamp(Math.hypot(b.tiltX, b.tiltY) / 65) : 0;
    const r = radius * (1 + 0.65 * tilt);
    const x0 = Math.floor(Math.min(a.x, b.x) - r),
      y0 = Math.floor(Math.min(a.y, b.y) - r);
    const x1 = Math.ceil(Math.max(a.x, b.x) + r),
      y1 = Math.ceil(Math.max(a.y, b.y) + r);
    minX = Math.min(minX, x0);
    minY = Math.min(minY, y0);
    maxX = Math.max(maxX, x1);
    maxY = Math.max(maxY, y1);
    segments.push({ a, dx, dy, length, arc, r, p0: pen ? a.pressure : pressure, p, x0, y0, x1, y1 });
    arc += length;
    pressure = p;
  }
  const seed = Math.round(points[0].x * 7 + points[0].y * 13);
  const data = patch.data;
  for (let top = minY; top < maxY; top += 128)
    for (let left = minX; left < maxX; left += 128) {
      data.fill(0);
      if (waxBed) contact.fill(0);
      for (const s of segments) {
        const { a, dx, dy, length, r, p0, p, arc } = s;
        const right = Math.min(left + 128, s.x1),
          bottom = Math.min(top + 128, s.y1);
        if (right <= left || bottom <= top || s.x0 >= right || s.y0 >= bottom) continue;
        for (let y = Math.max(top, s.y0); y < bottom; y++)
          for (let x = Math.max(left, s.x0); x < right; x++) {
            const u = x + 0.5 - a.x,
              v = y + 0.5 - a.y;
            const t = length ? clamp((u * dx + v * dy) / (length * length)) : 0;
            const force = p0 + (p - p0) * t;
            const ex = u - dx * t,
              ey = v - dy * t;
            const d2 =
              (ex * ex + ey * ey + (wax && model === 1 ? 3 * (0.58 * ex + 0.815 * ey) ** 2 : 0)) /
              (r * r * (0.35 + 0.65 * force));
            if (d2 >= 1) continue;
            const across = length ? (v * dx - u * dy) / length : u;
            const strand = Math.floor(across * 1.13);
            const along = (arc + length * t) / 12;
            const k = Math.floor(along);
            const grain = paper[((y & 255) << 8) + (x & 255)];
            // Broken filaments parallel to travel on a dry, broad point.
            const fiber =
              model === 1
                ? (noise(strand, Math.floor((arc + length * t + 8 * noise(strand, seed)) / 6) + seed) -
                    0.5) *
                  0.54
                : 0;
            const streak =
              0.58 * noise(strand, seed) +
              0.42 *
                ((1 - along + k) * noise(strand, k + seed + 31) +
                  (along - k) * noise(strand, k + seed + 32)) -
              0.5;
            let transfer = clamp(
              0.74 + tooth * grain + fiber + striation * streak + 0.42 * (force - 0.75),
            );
            if (pastel) {
              transfer = pastelTransfer(
                model,
                x,
                y,
                grain,
                across,
                arc + length * t,
                seed,
                force,
                streak,
                d2,
              );
            } else if (waxBed) {
              if (x < 0 || y < 0 || x >= ctx.canvas.width || y >= ctx.canvas.height) continue;
              const index = (y - top) * 128 + x - left;
              const prior = waxBed[y * ctx.canvas.width + x] / 255;
              const pressure = force * (1 - d2 * 0.73);
              contact[index] = Math.max(contact[index], Math.round(pressure * 90));
              // Rough fibers run obliquely through the paper. Drag lines turn
              // with the point and fade in and out as wax catches.
              const valley = smooth((x + 0.33 * y) / 3.2, (y - 0.27 * x) / 1.65);
              const toothHeight = 0.65 * grain + 1.1 * valley + 0.35 * smooth(x / 6, y / 4);
              const sweep = arc + length * t;
              const track =
                across + 0.85 * Math.sin(sweep * 0.08 + seed) + 0.36 * Math.sin(sweep * 0.15);
              const drag = smooth(track / 1.65 + seed, sweep / 18);
              const chip = smooth(track / 3 + seed, sweep / 6);
              const side = model === 1,
                soft = model === 2;
              const waxDrag = side
                ? drag * 1.36 + streak * 0.35
                : drag * 0.58 + chip * 0.48 + streak * 0.22;
              const base = soft ? 0.84 : side ? 0.58 : 0.65;
              const relief = soft ? 0.49 : side ? 0.72 : 0.89;
              const deposit =
                base +
                (pressure - 0.6) * 0.58 +
                (toothHeight * relief + waxDrag) * (1 - 0.65 * prior) +
                prior * 0.44;
              transfer = clamp(deposit) * clamp((deposit + 0.03) * 3.5);
              if (side) transfer *= clamp(0.82 + (0.4 * across) / r + 0.2 * drag);
            } else if (wax) {
              // Broken deposits cling to the same high spots on successive passes.
              const ridges =
                noise(Math.floor((x + 0.28 * y) / 2.6), Math.floor((y - 0.22 * x) / 1.8)) - 0.5;
              const pits = noise(Math.floor(x / 4), Math.floor(y / 3)) - 0.5;
              const drag =
                noise(Math.floor(across / 2), seed + Math.floor((arc + length * t) / 19)) - 0.5;
              const contact =
                grain * 0.95 + ridges * 0.75 + pits * 0.48 + drag * (model === 1 ? 1.18 : 0.35);
              const load = model === 2 ? 0.93 : model === 1 ? 0.73 : 0.8;
              transfer = clamp(load + tooth * contact + striation * streak + (force - 0.75) * 0.68);
              if (model !== 2) transfer *= clamp(3.8 * transfer - 0.42);
            }
            const alpha = 255 * cfg.opacity * cfg.flow * pigment * transfer * (1 - d2) ** edge;
            const j = ((y - top) * 128 + x - left) * 4;
            if (alpha > data[j + 3]) {
              data[j] = rgb >> 16;
              data[j + 1] = (rgb >> 8) & 255;
              data[j + 2] = rgb & 255;
              data[j + 3] = alpha;
            }
          }
      }
      if (waxBed) {
        for (let k = 0; k < contact.length; k++) {
          if (!contact[k]) continue;
          const x = left + (k % 128),
            y = top + (k >> 7),
            idx = y * ctx.canvas.width + x;
          const prior = waxBed[idx] / 255;
          waxBed[idx] = Math.min(255, waxBed[idx] + contact[k]);
          // Small, warm reflected highlights on compacted ridges only.
          const sheen = prior * prior * (0.026 + 0.045 * noise(x >> 1, y >> 2));
          for (let channel = 0; channel < 3; channel++) {
            const j = k * 4 + channel;
            data[j] += (248 - data[j]) * sheen;
          }
        }
      }
      layer.putImageData(patch, 0, 0);
      ctx.drawImage(tile, left, top);
    }
}
