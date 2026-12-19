import { oilBed } from './oil-study.mjs';

// Use the shared continuous footprint without oil lighting or wet pickup.
export function charcoalBed(ctx, style, mono) {
  const vine = style === 1,
    side = style === 2,
    clamp = (x) => Math.max(0, Math.min(1, x));
  const w = ctx.canvas.width;
  const hash = (x, y) => {
    let n = Math.imul(x, 1327217885) ^ Math.imul(y, 1597334677);
    n = Math.imul(n ^ (n >>> 15), 2246822519);
    return ((n ^ (n >>> 13)) >>> 0) / 4294967296 - 0.5;
  };
  const paper = Float32Array.from({ length: w * ctx.canvas.height }, (_, p) => {
    const x = p % w,
      y = Math.floor(p / w);
    return 0.65 * hash(x >> 1, y >> 1) + 0.35 * hash((x + 1) >> 2, (y + 1) >> 2);
  });
  const bed = oilBed(
    ctx,
    0,
    false,
    (data, p, rgb, opacity, edge, pressure, hair, tooth, t, q, s, phase, size) => {
      const i = p * 4,
        old = data[i + 3] / 255;
      const grain = (tooth + 0.68 * paper[p]) / (1 + 0.56 * old);
      const drag =
        Math.sin(0.78 * q + phase + 0.28 * Math.sin(s * 0.11)) + 0.55 * Math.sin(q * 2.2 + phase);
      const contact = side ? 0.67 + 0.18 * drag + (0.13 * q) / size : vine ? 0.5 : 0.87;
      const load = clamp(
        contact + 0.62 * (pressure - 0.72) + 0.06 * hair + grain * (vine ? 0.53 : side ? 0.68 : 0.63),
      );
      const rim = clamp(0.5 + (edge + grain * 1.8) / (vine ? 4 : side ? 2 : 1.6));
      // Loose powder catches in the paper valleys even under light contact.
      const dust = vine ? 0.21 : side ? 0.14 : 0;
      const a = opacity * rim * (dust + (1 - dust) * load);
      if (!a) return;
      const alpha = a + (1 - a) * old;
      const shade = grain * (vine ? 28 : side ? 40 : 32) + (side ? drag * 9 : hair * 4);
      for (let c = 0; c < 3; c++) {
        const value = rgb[c] * (vine ? 0.78 : side ? 0.92 : 1) + (vine ? 35 : side ? 12 : 0) + shade;
        data[i + c] += ((value - data[i + c]) * a) / alpha;
      }
      data[i + 3] = 255 * alpha;
    },
  );
  return {
    finish: bed.finish,
    stroke(pts, size, opacity, color) {
      if (mono) {
        const rgb = [1, 3, 5].map((j) => parseInt(color.slice(j, j + 2), 16));
        const value = Math.round(
          clamp((0.25 * rgb[0] + 0.63 * rgb[1] + 0.12 * rgb[2] - 19) / 227) * 245 + 7,
        );
        color = '#' + value.toString(16).padStart(2, '0').repeat(3);
      }
      bed.stroke(pts, size * (side ? 1.22 : vine ? 0.94 : 1), opacity, color);
    },
  };
}
