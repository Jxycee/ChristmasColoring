/** Synthetic study only. Each path has one continuous footprint and a shared bed of paint. */
export function oilBed(ctx, style, refined = false, matte = null) {
  const { width: w, height: h } = ctx.canvas;
  const img = ctx.createImageData(w, h),
    data = img.data;
  const depth = new Float32Array(w * h),
    distance = new Float32Array(w * h).fill(Infinity);
  const touched = new Int32Array(w * h),
    across = new Float32Array(w * h),
    along = new Float32Array(w * h);
  let seed = 87;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const grain = Float32Array.from(depth, () => rand() - 0.5);
  // Weave stays registered to the canvas. Accumulated paint fills its valleys.
  const weave = refined
    ? Float32Array.from(grain, (noise, p) => {
        const x = p % w,
          y = Math.floor(p / w);
        return 0.5 * Math.sin(x * 1.91 + noise * 0.4) * Math.cos(y * 1.83 + noise * 0.5) + noise * 0.52;
      })
    : null;
  const glaze = style === 1,
    heavy = style === 2;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function stroke(pts, size, opacity, color) {
    const rgb = [1, 3, 5].map((j) => parseInt(color.slice(j, j + 2), 16));
    const phase = rand() * 37,
      radius = size * 0.56,
      pad = radius + 2;
    let count = 0,
      arc = 0;
    for (let j = 1; j < pts.length; j++) {
      const a = pts[j - 1],
        b = pts[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        len = Math.hypot(dx, dy) || 0.001;
      const right = Math.min(w, Math.ceil(Math.max(a.x, b.x) + pad)),
        bottom = Math.min(h, Math.ceil(Math.max(a.y, b.y) + pad));
      for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y) - pad)); y < bottom; y++)
        for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x) - pad)); x < right; x++) {
          const u = x + 0.5 - a.x,
            v = y + 0.5 - a.y,
            t = clamp((u * dx + v * dy) / (len * len));
          const d = (u - t * dx) ** 2 + (v - t * dy) ** 2,
            p = y * w + x;
          if (d >= distance[p] || d > pad * pad) continue;
          if (distance[p] === Infinity) touched[count++] = p;
          distance[p] = d;
          across[p] = (v * dx - u * dy) / len;
          along[p] = arc + t * len;
        }
      arc += len;
    }
    for (let k = 0; k < count; k++) {
      const p = touched[k],
        s = along[p],
        t = s / arc || 0;
      const pressure = pts[Math.round(t * (pts.length - 1))].pressure;
      const q = across[p] + 0.44 * Math.sin(s * 0.085 + phase);
      const hair =
        0.48 * Math.sin(q * 2.8 + phase) +
        0.32 * Math.cos(q * 1.31 - phase) +
        0.2 * Math.sin(q * 5.6 + s * 0.025);
      const tooth = grain[p],
        edge =
          radius * (0.69 + 0.32 * pressure) -
          Math.sqrt(distance[p]) +
          hair * Math.min(1.5, size * 0.12) +
          tooth * 0.74;
      distance[p] = Infinity;
      if (matte) {
        matte(data, p, rgb, opacity, edge, pressure, hair, tooth, t, q, s, phase, size);
        continue;
      }
      const coverage = clamp(0.52 + edge / (glaze ? 1 + 2 * clamp(size / 25) : 1.15));
      if (!coverage) continue;
      let a =
        coverage *
        opacity *
        (glaze ? 0.48 + 0.23 * clamp(1 - size / 10) : heavy ? 1 : 0.91) *
        clamp(0.92 + hair * 0.21 + tooth * 0.12);
      if (refined) {
        const contact = weave[p] / (1 + depth[p] * 2);
        const film = coverage * opacity * (0.67 + 0.16 * pressure + 0.14 * hair + 0.18 * contact);
        a = 1 - Math.exp(-film * (1.01 + 0.72 * clamp(1 - size / 12)));
      }
      const i = p * 4,
        old = data[i + 3] / 255,
        alpha = a + old * (1 - a);
      const ridge = Math.exp(-Math.abs(edge - 1) * 0.89);
      const body = 0.55 + 0.31 * hair + 0.09 * tooth + 0.35 * ridge;
      depth[p] = depth[p] * (1 - 0.47 * a) + a * body;
      for (let c = 0; c < 3; c++) {
        const base = data[i + c],
          tint = rgb[c] + hair * 9 + tooth * 6;
        // Approximate optical density in darkening passes. Keep light strokes luminous.
        if (refined && tint < base) {
          data[i + c] = (base + 12) * Math.pow((tint + 12) / (base + 12), a / alpha) - 12;
        } else data[i + c] += ((tint - base) * a) / alpha;
      }
      data[i + 3] = 255 * alpha;
    }
  }
  function finish() {
    if (!matte)
      for (let p = w + 1; p < depth.length - w - 1; p++) {
        const slope = depth[p + w] - depth[p - w] + 0.54 * (depth[p + 1] - depth[p - 1]);
        const light =
          (refined ? 10 : glaze ? 2 : heavy ? 39 : 12) * slope +
          (heavy ? 75 : 12) * Math.max(0, slope - 0.22) ** 2;
        for (let c = 0; c < 3; c++)
          data[p * 4 + c] += light + (refined ? (10 * weave[p]) / (1 + depth[p]) : 0);
      }
    ctx.putImageData(img, 0, 0);
  }
  return { stroke, finish };
}
