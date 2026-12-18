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

// The synthetic sheet retains deposited pigment so a later pass can drag it.
// No canvas readback. Sample only the surface that existed before the stroke.
function pastelStroke(ctx, segments, cfg, model, box) {
  const { width, height } = ctx.canvas;
  const bed = cfg.pigment;
  const [left, top, right, bottom] = box;
  const w = right - left,
    h = bottom - top;
  if (w <= 0 || h <= 0) return;
  const patch = ctx.createImageData(w, h),
    out = patch.data;
  const weight = new Float32Array(w * h);
  const rgb = parseInt(cfg.color.slice(1), 16);
  const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  const soft = model === 0,
    chalk = model === 1;
  // A fresh stick picks up pigment where it first touches down. As it
  // travels it gradually sheds that color, even after leaving the overlap.
  const tip = channels.slice();
  const start = channels.slice();
  let first = true;
  for (const { a, dx, dy, length, r, p0, p, arc, x0, x1, y0, y1 } of segments) {
    const ux = length ? dx / length : 1,
      uy = length ? dy / length : 0;
    let mass = 0,
      red = 0,
      green = 0,
      blue = 0;
    for (let lane = -3; lane <= 3; lane++) {
      const sx = Math.round(a.x + dx - uy * r * lane * 0.21);
      const sy = Math.round(a.y + dy + ux * r * lane * 0.21);
      if (sx < 0 || sx >= width || sy < 0 || sy >= height) continue;
      const q = 4 * (sy * width + sx);
      const m = ((bed[q + 3] / 255) * (4 - Math.abs(lane))) / 16;
      mass += m;
      red += bed[q] * m;
      green += bed[q + 1] * m;
      blue += bed[q + 2] * m;
    }
    const pickup = chalk ? 0.06 : soft ? 0.63 * clamp(cfg.size / 16) : 0.42;
    const fade = 1 - Math.exp(-length / (cfg.size * (soft ? 1.65 : chalk ? 0.4 : 1.2)));
    for (let c = 0; c < 3; c++) {
      const lifted = c === 0 ? red : c === 1 ? green : blue;
      const target = channels[c] + pickup * (lifted - mass * channels[c]);
      if (first)
        tip[c] =
          channels[c] +
          (chalk ? 0.08 : soft ? 0.94 * clamp(cfg.size / 16) : 0.94) * (lifted - mass * channels[c]);
      start[c] = tip[c];
      tip[c] += fade * (target - tip[c]);
    }
    first = false;
    for (let y = Math.max(top, y0); y < Math.min(bottom, y1); y++)
      for (let x = Math.max(left, x0); x < Math.min(right, x1); x++) {
        const u = x + 0.5 - a.x,
          v = y + 0.5 - a.y;
        const t = length ? clamp((u * ux + v * uy) / length) : 0;
        const force = p0 + (p - p0) * t;
        const ex = u - dx * t,
          ey = v - dy * t;
        const d = Math.sqrt(ex * ex + ey * ey) / (r * (0.59 + 0.41 * force));
        if (d >= 1) continue;
        const i = (y - top) * w + x - left;
        const j = (y * width + x) * 4;
        const across = v * ux - u * uy,
          travel = arc + t * length;
        const grain = paper[(y & 255) * 256 + (x & 255)];
        const fiber = smooth((x + 0.36 * y) / 4, (y - 0.28 * x) / 1.7);
        const drag = smooth(across / 2.4, travel / 23);
        const broken = smooth(x / 7, y / 6);
        let load,
          relief = 0;
        if (soft) {
          // A diffuse powder mantle. Extra contact gently levels the tooth.
          const powder = 0.62 + 0.13 * grain + 0.15 * fiber + 0.12 * broken;
          load = powder * (1 - d * d) ** 2.7;
        } else if (chalk) {
          // A stick edge leaves discontinuous hatching over a thin underlayer.
          const hatch = smooth(across * 1.1, travel / 9);
          const tooth = 0.46 * grain + 0.52 * fiber + 0.52 * drag + 0.64 * hatch + 0.28 * broken;
          load = (0.14 + 0.86 * clamp(0.59 + tooth)) * clamp((1 - d) * 5 + tooth);
        } else {
          if (cfg.oilStudy) {
            // A worn face leaves long broken flutes in the direction of travel.
            // Fixed paper pits interrupt the flutes, even under a second pass.
            const track = across + 0.72 * broken + 0.42 * Math.sin(travel * 0.09);
            const flute = smooth(track * 0.84, travel / 17);
            const ridge = smooth(track * 1.6, travel / 8);
            const contact = 0.26 * grain + 0.24 * fiber + 0.14 * broken;
            const lip = clamp((1 - d) * 4.2 + contact + 0.9 * drag);
            const bite = clamp(0.88 + contact + 0.55 * flute + 0.39 * drag);
            load = lip * (0.13 + 0.87 * bite) * clamp(1.14 + contact * 1.28);
            relief = (flute * 31 + ridge * 13 + grain * 7 + drag * 20) * lip;
          } else {
            // Compressed oil pigment has a flatter center and a broken lip.
            const lip = clamp((1 - d ** 2.6) * 1.14 + 0.28 * broken + 0.18 * grain);
            load = lip * clamp(0.93 + 0.08 * grain + 0.26 * drag + 0.19 * broken);
          }
        }
        const amount = clamp(load * cfg.flow * cfg.opacity * (0.4 + 0.8 * force));
        if (amount <= weight[i]) continue;
        weight[i] = amount;
        const old = bed[j + 3] / 255;
        const alpha = old + (1 - old) * amount;
        // Retain the paper grain in chalk and broad directional ridges in oil.
        const local = old * (soft ? 0.19 : chalk ? 0.02 : clamp(0.19 + drag * 0.34));
        for (let c = 0; c < 3; c++) {
          const deposited = start[c] + t * (tip[c] - start[c]);
          const pigment = deposited + (bed[j + c] - deposited) * local + relief;
          out[i * 4 + c] = (bed[j + c] * old * (1 - amount) + pigment * amount) / alpha;
        }
        out[i * 4 + 3] = 255 * alpha;
      }
  }
  for (let row = 0; row < h; row++) {
    const offset = ((top + row) * width + left) * 4;
    for (let x = 0; x < w; x++) {
      const i = row * w + x,
        k = offset + x * 4;
      if (!weight[i]) for (let c = 0; c < 4; c++) out[i * 4 + c] = bed[k + c];
    }
    bed.set(out.subarray(row * w * 4, (row + 1) * w * 4), offset);
  }
  ctx.putImageData(patch, left, top);
}

export function drawPencil(ctx, points, cfg, model) {
  const wax = cfg.type === 'crayon';
  const waxBed = wax && cfg.waxBed;
  const pastel = cfg.type === 'pastel';
  const [width, edge, tooth, striation, pigment] = pastel
    ? [[1.95], [0.89], [1.21]][model]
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
  if (pastel)
    return pastelStroke(ctx, segments, cfg, model, [
      Math.max(0, minX),
      Math.max(0, minY),
      Math.min(ctx.canvas.width, maxX),
      Math.min(ctx.canvas.height, maxY),
    ]);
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
            if (waxBed) {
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
          const sheen =
            prior *
            prior *
            (0.037 +
              0.045 * smooth((x + 0.31 * y) / 2.4, (y - 0.22 * x) / 1.6) +
              0.025 * paper[((y & 255) << 8) + (x & 255)]);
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

// A broad blending pass through an already colored patch. Keep its coverage
// fixed, so untouched paper and the grain between chalk strokes stay visible.
export function smudge(ctx, cfg, model, x, y, w, h, vertical = false) {
  const stride = ctx.canvas.width;
  const img = ctx.createImageData(w, h);
  const bed = cfg.pigment;
  const radius = [54, 26, 43][model];
  const lines = vertical ? w : h,
    length = vertical ? h : w;
  const sums = new Float64Array((length + 1) * 4);
  for (let line = 0; line < lines; line++) {
    const step = vertical ? stride * 4 : 4;
    const base = 4 * ((y + (vertical ? 0 : line)) * stride + x + (vertical ? line : 0));
    for (let k = 0; k < length; k++) {
      const i = base + k * step,
        j = k * 4;
      const alpha = bed[i + 3];
      for (let c = 0; c < 3; c++) sums[j + 4 + c] = sums[j + c] + alpha * bed[i + c];
      sums[j + 7] = sums[j + 3] + alpha;
    }
    for (let k = 0; k < length; k++) {
      const i = base + k * step,
        dst = 4 * (vertical ? k * w + line : line * w + k);
      const drag = smooth(k / 37, line / 3);
      const span = Math.round(radius * (1 + (model === 2 ? 0.36 : 0.07) * drag));
      const a = Math.max(0, k - span) * 4,
        b = Math.min(length, k + span + 1) * 4;
      const total = sums[b + 3] - sums[a + 3];
      if (!total || !bed[i + 3]) continue;
      const strength =
        clamp(Math.min(k, length - k - 1) / span) *
        (cfg.oilStudy ? 0.32 + 0.18 * drag : [0.96, 0.44, 0.83][model]);
      for (let c = 0; c < 3; c++) {
        const avg = (sums[b + c] - sums[a + c]) / total;
        img.data[dst + c] = bed[i + c] + strength * (avg - bed[i + c]);
      }
      img.data[dst + 3] = bed[i + 3];
    }
  }
  for (let j = 0; j < h; j++)
    bed.set(img.data.subarray(j * w * 4, (j + 1) * w * 4), 4 * ((j + y) * stride + x));
  ctx.putImageData(img, x, y);
}
