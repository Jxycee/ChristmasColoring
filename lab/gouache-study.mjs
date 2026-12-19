import { oilBed } from './oil-study.mjs';

// Reuse the swept bristle footprint. Matte pigment has no specular lighting pass.
export function gouacheBed(ctx, style) {
  const flat = style === 1,
    dry = style === 2,
    refined = style === 3;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  return oilBed(
    ctx,
    0,
    false,
    (data, p, rgb, opacity, edge, pressure, hair, tooth, t, q, s, phase, size) => {
      const i = p * 4,
        old = data[i + 3] / 255;
      const surface = tooth / (1 + old * 0.6);
      // Neighboring bristles lose contact together as the load falls. Paper stays fixed.
      const bundle = refined
        ? 0.58 * Math.sin(0.83 * q + phase + 0.32 * Math.sin(s * 0.12)) +
          0.42 * Math.cos(0.39 * q - phase + s * 0.025)
        : 0;
      const drag = refined ? clamp(s / 45) * (0.25 + 0.75 * t) : 0;
      const contact = refined
        ? clamp(
            0.63 +
              0.46 * pressure -
              0.27 * drag +
              0.31 * bundle +
              (0.24 + 0.25 * drag) * hair +
              surface * (0.39 + 0.19 * drag),
          )
        : dry
          ? 0.27 + 0.73 * clamp(0.47 + 0.56 * pressure - 0.33 * t + hair * 1.08 + surface * 0.6)
          : flat
            ? 1
            : clamp(0.71 + 0.24 * pressure + 0.13 * hair + 0.19 * surface);
      const coverage = clamp(
        0.5 +
          (edge +
            (refined
              ? (bundle + hair) * Math.min(1.6, size * 0.14)
              : flat
                ? -0.7 * hair
                : dry
                  ? hair * 1.7
                  : 0)) /
            (flat ? 0.86 : 1.6),
      );
      const a = opacity * contact * coverage;
      if (!a) return;
      const alpha = a + old * (1 - a);
      const tone = refined
        ? bundle * 7 + hair * 9 + surface * 20
        : flat
          ? surface * 5
          : dry
            ? hair * 13 + tooth * 15
            : hair * 6 + surface * 13;
      for (let c = 0; c < 3; c++) {
        const pigment = rgb[c] + tone;
        const chalk = refined ? 0.042 : flat ? 0.012 : dry ? 0.055 : 0.035;
        data[i + c] += ((pigment + (255 - pigment) * chalk - data[i + c]) * a) / alpha;
      }
      data[i + 3] = 255 * alpha;
    },
  );
}
