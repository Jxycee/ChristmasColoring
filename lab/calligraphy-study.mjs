// Sweep the nib in its own coordinate system. Repeated coverage within one stroke
// deposits ink once, including where a flourish crosses itself.
export function calligraphyBed(ctx, style) {
  const { width: w, height: h } = ctx.canvas,
    img = ctx.createImageData(w, h);
  const pixels = img.data,
    coverage = new Float32Array(w * h),
    touched = new Int32Array(w * h);
  const angle = style === 1 ? -0.62 : -0.42,
    cos = Math.cos(angle),
    sin = Math.sin(angle);
  const aspect = [0.42, 0.14, 1][style];
  const grain = Float32Array.from(
    coverage,
    (_, p) => (Math.imul(p ^ (p >>> 7), 1597334677) >>> 0) / 4294967296 - 0.5,
  );
  function stroke(pts, size, opacity, color) {
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    let count = 0;
    const pad = size * 0.6 + 2;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1],
        b = pts[k],
        dx = b.x - a.x,
        dy = b.y - a.y;
      const u = dx * cos + dy * sin,
        v = (dy * cos - dx * sin) / aspect;
      const len = u * u + v * v;
      const right = Math.min(w, Math.ceil(Math.max(a.x, b.x) + pad)),
        bottom = Math.min(h, Math.ceil(Math.max(a.y, b.y) + pad));
      for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y) - pad)); y < bottom; y++)
        for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x) - pad)); x < right; x++) {
          const rx = x + 0.5 - a.x,
            ry = y + 0.5 - a.y,
            X = rx * cos + ry * sin,
            Y = (ry * cos - rx * sin) / aspect;
          const t = len ? Math.max(0, Math.min(1, (X * u + Y * v) / len)) : 0;
          const pressure = a.pressure + (b.pressure - a.pressure) * t;
          const width =
            style === 0
              ? 0.34 + 0.66 * pressure
              : style === 1
                ? 0.78 + 0.22 * pressure
                : 0.07 + 0.96 * pressure * pressure;
          const r = Math.max(0.7, width * size * 0.56),
            ax = X - u * t,
            ay = Y - v * t;
          const d = Math.sqrt(ax * ax + ay * ay);
          const p = y * w + x;
          const edge = (r - d) * (d ? d / Math.sqrt(ax * ax + (ay * ay) / (aspect * aspect)) : 1);
          const alpha = Math.min(1, 0.5 + edge + 0.32 * grain[p]);
          if (alpha <= coverage[p]) continue;
          if (!coverage[p]) touched[count++] = p;
          coverage[p] = alpha;
        }
    }
    for (let i = 0; i < count; i++) {
      const p = touched[i],
        j = p * 4;
      const a = opacity * coverage[p],
        alpha = a + ((1 - a) * pixels[j + 3]) / 255;
      coverage[p] = 0;
      if (!alpha) continue;
      for (let c = 0; c < 3; c++)
        pixels[j + c] += ((rgb[c] + grain[p] * 10 - pixels[j + c]) * a) / alpha;
      pixels[j + 3] = 255 * alpha;
    }
  }
  return { stroke, finish: () => ctx.putImageData(img, 0, 0) };
}

// Original lettering paths. Pressure follows the pen descending and lifting.
export function giftTag(ctx, style) {
  const bed = calligraphyBed(ctx, style);
  function line(start, curves, size = 18, color = '#194c43') {
    let [x, y] = start;
    const pts = [];
    for (const [x1, y1, x2, y2, x3, y3] of curves) {
      for (let k = pts.length ? 1 : 0; k <= 60; k++) {
        const t = k / 60,
          s = 1 - t;
        const bez = (a, b, c, d) =>
          s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
        pts.push({ x: bez(x, x1, x2, x3), y: bez(y, y1, y2, y3) });
      }
      x = x3;
      y = y3;
    }
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 2)],
        b = pts[Math.min(pts.length - 1, i + 2)];
      const down = (b.y - a.y) / (Math.hypot(b.x - a.x, b.y - a.y) || 1);
      p.pressure =
        (0.25 + 0.72 * Math.max(0, down)) * (0.4 + 0.6 * Math.min(1, i / 10, (pts.length - 1 - i) / 10));
    });
    bed.stroke(pts, size, 0.97, color);
  }
  line(
    [48, 99],
    [
      [17, 64, 94, 38, 143, 61],
      [123, 104, 115, 197, 73, 197],
      [39, 197, 56, 162, 86, 165],
    ],
  );
  line(
    [143, 61],
    [
      [146, 97, 165, 170, 181, 188],
      [194, 136, 203, 29, 249, 39],
      [285, 46, 246, 88, 224, 71],
    ],
  );
  line(
    [265, 126],
    [
      [248, 89, 191, 163, 218, 184],
      [246, 205, 284, 121, 255, 118],
      [245, 120, 253, 154, 287, 140],
    ],
  );
  line(
    [279, 158],
    [
      [323, 147, 347, 106, 311, 116],
      [283, 122, 261, 202, 312, 183],
      [348, 169, 432, 32, 400, 40],
      [375, 45, 337, 174, 359, 185],
      [379, 197, 414, 163, 433, 139],
    ],
  );
  for (const x of [307, 333]) line([x, 87], [[x, 90, x - 2, 94, x - 3, 97]], 12, '#af3840');
  line(
    [111, 225],
    [
      [163, 184, 383, 241, 412, 204],
      [431, 178, 333, 225, 386, 243],
      [417, 254, 460, 222, 453, 198],
    ],
    10,
    '#af3840',
  );
  bed.finish();
}
