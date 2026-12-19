// Integrate spray along each path. A second pass increases the dose even within one stroke.
export function airbrushBed(ctx, focused, refined = false) {
  const { width: w, height: h } = ctx.canvas;
  const img = ctx.createImageData(w, h),
    data = img.data;
  const dose = new Float32Array(w * h),
    touched = new Int32Array(w * h);
  // Stable paper response, independent spray pattern for each pass.
  function noise(n) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296 - 0.5;
  }
  let pass = 0;
  function stroke(points, size, opacity, color) {
    const rgb = [1, 3, 5].map((j) => parseInt(color.slice(j, j + 2), 16));
    const salt = Math.imul(++pass, 0x9e3779b1);
    let count = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        dx = b.x - a.x,
        dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      const width = Math.max(0.6, size * (focused ? 0.225 : 0.36));
      const steps = Math.max(1, Math.ceil(length / (width * (refined ? 0.55 : 1))));

      for (let j = 0; j < steps; j++) {
        const t = (j + 0.5) / steps,
          cx = a.x + dx * t,
          cy = a.y + dy * t;
        const pressure = a.pressure + t * (b.pressure - a.pressure);
        // A lighter trigger leaves a diffuse fringe around the narrower central jet.
        const sigma = refined ? width * (1.13 - 0.33 * pressure) : width;
        if (!length || pressure <= 0) continue;
        const radius = sigma * (refined ? 4.5 : 3.5);
        const fringe = refined ? (focused ? 0.06 : 0.12) + 0.12 * (1 - pressure) : 0;
        const amount = (length / steps / (2.5066 * sigma)) * pressure * (focused ? 2.75 : 1.7);
        for (let y = Math.max(0, Math.floor(cy - radius)); y < Math.min(h, cy + radius); y++) {
          const row = amount * Math.exp(-0.5 * ((y + 0.5 - cy) / sigma) ** 2);
          const outer =
            (fringe * amount * Math.exp(-0.5 * ((y + 0.5 - cy) / (sigma * 1.62)) ** 2)) / 1.62;
          for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(w, cx + radius); x++) {
            const p = y * w + x;
            if (!dose[p]) touched[count++] = p;
            const exponent = -0.5 * ((x + 0.5 - cx) / sigma) ** 2;
            dose[p] +=
              (1 - fringe) * row * Math.exp(exponent) +
              (refined ? outer * Math.exp(exponent / 1.62 ** 2) : 0);
          }
        }
      }
    }
    for (let k = 0; k < count; k++) {
      const p = touched[k],
        j = 4 * p;
      if (refined) {
        // Vary deposited pigment only. Fine droplets are most visible in thin overspray.
        const scatter = noise(p ^ salt) + 0.46 * noise(p + salt);
        const tooth = noise(p);
        dose[p] *=
          1 + scatter * (0.25 + 0.63 / (1 + 3 * dose[p])) + (0.18 * tooth) / (1 + data[j + 3] / 128);
      }
      const a = opacity * (1 - Math.exp(-dose[p])),
        alpha = a + ((1 - a) * data[j + 3]) / 255;
      dose[p] = 0;
      if (!alpha) continue;
      for (let c = 0; c < 3; c++) data[j + c] += ((rgb[c] - data[j + c]) * a) / alpha;
      data[j + 3] = 255 * alpha;
    }
  }
  return { stroke, finish: () => ctx.putImageData(img, 0, 0) };
}
