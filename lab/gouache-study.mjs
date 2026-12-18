import { oilBed } from './oil-study.mjs';

// Reuse the swept bristle footprint. Matte pigment has no specular lighting pass.
export function gouacheBed(ctx, style) {
  const flat = style === 1,
    dry = style === 2;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  return oilBed(ctx, 0, false, (data, p, rgb, opacity, edge, pressure, hair, tooth, t) => {
    const i = p * 4,
      old = data[i + 3] / 255;
    const surface = tooth / (1 + old * 0.6);
    const contact = dry
      ? 0.27 + 0.73 * clamp(0.47 + 0.56 * pressure - 0.33 * t + hair * 1.08 + surface * 0.6)
      : flat
        ? 1
        : clamp(0.71 + 0.24 * pressure + 0.13 * hair + 0.19 * surface);
    const coverage = clamp(
      0.5 + (edge + (flat ? -0.7 * hair : dry ? hair * 1.7 : 0)) / (flat ? 0.86 : 1.6),
    );
    const a = opacity * contact * coverage;
    if (!a) return;
    const alpha = a + old * (1 - a);
    const tone = flat ? surface * 5 : dry ? hair * 13 + tooth * 15 : hair * 6 + surface * 13;
    for (let c = 0; c < 3; c++) {
      const pigment = rgb[c] + tone;
      const chalk = flat ? 0.012 : dry ? 0.055 : 0.035;
      data[i + c] += ((pigment + (255 - pigment) * chalk - data[i + c]) * a) / alpha;
    }
    data[i + 3] = 255 * alpha;
  });
}
