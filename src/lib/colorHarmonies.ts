import { hexToRgb, rgbToHex } from './brushEngine';

export interface ShadeStep {
  label: 'Highlight' | 'Light' | 'Base' | 'Deep' | 'Shadow';
  hex: string;
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    case bn:
      h = (rn - gn) / d + 4;
      break;
  }
  h /= 6;
  return { h, s, l };
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, tIn: number) => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Generates a natural 5-step Light-to-Dark shading strip (Highlight -> Light -> Base -> Deep -> Shadow)
 * tailored for casual coloring & effortless 3D shading.
 */
export function buildAutoShadeStrip(baseHex: string): ShadeStep[] {
  const normalized = baseHex.toUpperCase();
  const { r, g, b } = hexToRgb(normalized);
  const { h, s, l } = rgbToHsl(r, g, b);

  // Special case: near-white highlights produce warm snow/icing neutral shading tones
  if (l > 0.94 && s < 0.12) {
    return [
      { label: 'Highlight', hex: '#FFFFFF' },
      { label: 'Light', hex: '#F5F1E9' },
      { label: 'Base', hex: normalized },
      { label: 'Deep', hex: '#DDD6C9' },
      { label: 'Shadow', hex: '#B9B0A2' },
    ];
  }

  // Special case: near-black inks step smoothly up to soft charcoal highlights
  if (l < 0.12) {
    return [
      { label: 'Highlight', hex: '#6E6B66' },
      { label: 'Light', hex: '#4B4844' },
      { label: 'Base', hex: normalized },
      { label: 'Deep', hex: '#1B1917' },
      { label: 'Shadow', hex: '#0E0D0C' },
    ];
  }

  const makeStep = (dL: number, dS: number): string => {
    const nextL = clamp(l + dL, 0.08, 0.96);
    const nextS = clamp(s + dS, 0, 1);
    const rgb = hslToRgb(h, nextS, nextL);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  };

  // Scale lightness offsets proportionally so both pastel and deep colors get 5 distinct tones
  const upRoom = Math.max(0.08, 0.95 - l);
  const downRoom = Math.max(0.08, l - 0.1);

  return [
    { label: 'Highlight', hex: makeStep(upRoom * 0.68, -s * 0.12) },
    { label: 'Light', hex: makeStep(upRoom * 0.34, -s * 0.05) },
    { label: 'Base', hex: normalized },
    { label: 'Deep', hex: makeStep(-downRoom * 0.36, Math.min(0.08, (1 - s) * 0.2)) },
    { label: 'Shadow', hex: makeStep(-downRoom * 0.68, Math.min(0.12, (1 - s) * 0.25)) },
  ];
}
