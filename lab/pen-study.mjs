import {
  createBrushEngineState,
  renderBufferedBrushSegment,
  getPooledStrokeBuffer,
} from '/src/lib/brushEngine.ts';
export function inkLine(ctx, points, cfg, style) {
  const buffer = getPooledStrokeBuffer();
  const state = createBrushEngineState();
  buffer.beginStroke(ctx.canvas.width, ctx.canvas.height, null);
  const settings = {
    ...cfg,
    type: 'pen',
    penStyle: ['fine', 'dip', 'brush'][style],
    pressureSensitivity: true,
  };
  let prev;
  for (const pt of points) {
    const next = { pointerType: 'pen', tiltX: 0, tiltY: 0, ...pt };
    renderBufferedBrushSegment(buffer, prev ?? next, next, settings, state);
    prev = next;
  }
  buffer.commitTo(ctx, cfg.opacity);
}
export function botanical(ctx, style) {
  const cfg = { flow: 1, color: '#253e46' };
  function line(fn, size = 3, opacity = 1, n = 48) {
    const pts = Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n,
        [x, y] = fn(t);
      return { x, y, timestamp: k * 9, pressure: 0.12 + 0.81 * Math.sin(Math.PI * t) ** 0.75 };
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
