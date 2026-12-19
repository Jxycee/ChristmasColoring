// Integrate spray along each path. A second pass increases the dose even within one stroke.
export function airbrushBed(ctx, focused) {
  const { width: w, height: h } = ctx.canvas;
  const img = ctx.createImageData(w, h),
    data = img.data;
  const dose = new Float32Array(w * h),
    touched = new Int32Array(w * h);
  function stroke(points, size, opacity, color) {
    const rgb = [1, 3, 5].map((j) => parseInt(color.slice(j, j + 2), 16));
    let count = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        dx = b.x - a.x,
        dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      const sigma = Math.max(0.6, size * (focused ? 0.225 : 0.36));
      const steps = Math.max(1, Math.ceil(length / sigma));
      const radius = sigma * 3.5;
      for (let j = 0; j < steps; j++) {
        const t = (j + 0.5) / steps,
          cx = a.x + dx * t,
          cy = a.y + dy * t;
        const pressure = a.pressure + t * (b.pressure - a.pressure);
        const amount = (length / steps / (2.5066 * sigma)) * pressure * (focused ? 2.75 : 1.7);
        for (let y = Math.max(0, Math.floor(cy - radius)); y < Math.min(h, cy + radius); y++) {
          const row = amount * Math.exp(-0.5 * ((y + 0.5 - cy) / sigma) ** 2);
          for (let x = Math.max(0, Math.floor(cx - radius)); x < Math.min(w, cx + radius); x++) {
            const p = y * w + x;
            if (!dose[p]) touched[count++] = p;
            dose[p] += row * Math.exp(-0.5 * ((x + 0.5 - cx) / sigma) ** 2);
          }
        }
      }
    }
    for (let k = 0; k < count; k++) {
      const p = touched[k],
        j = 4 * p;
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
