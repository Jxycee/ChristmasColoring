import type { BrushSettings, BrushType } from '../types';

export interface FxRgb {
  r: number;
  g: number;
  b: number;
}

export interface FxStampState {
  fxDistCarry: number;
  fxStampIndex: number;
  fxHasStamped: boolean;
  fxSeed: number;
}

export interface FxStrokePoint {
  x: number;
  y: number;
  pressure: number;
  tiltX: number;
  tiltY: number;
  pointerType: string;
}

export const LIGHT_FX_BRUSH_TYPES: ReadonlySet<BrushType> = new Set<BrushType>([
  'glitter',
  'sparkles',
  'glow',
  'fire',
  'water',
  'butterflies',
]);

export function isLightFxBrush(type: BrushType): boolean {
  return LIGHT_FX_BRUSH_TYPES.has(type);
}

/** Deterministic PRNG in [0, 1) keyed by stroke seed, stamp index, and local salt */
function hashRand(seed: number, salt: number): number {
  const s = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function mixRgb(a: FxRgb, b: FxRgb, t: number): FxRgb {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

function rgbToHsl(rgb: FxRgb): { h: number; s: number; l: number } {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h / 6, s, l };
}

function hslToRgb(hIn: number, sIn: number, lIn: number): FxRgb {
  const h = ((hIn % 1) + 1) % 1;
  const s = clamp(sIn, 0, 1);
  const l = clamp(lIn, 0, 1);
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (tIn: number) => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(h + 1 / 3) * 255),
    g: Math.round(hue2rgb(h) * 255),
    b: Math.round(hue2rgb(h - 1 / 3) * 255),
  };
}

/** Shifts hue & boosts luminance/vibrancy so Light FX always shine brightly even from darker swatches */
function luminousVariant(
  rgb: FxRgb,
  hueShiftDeg: number,
  minLightness = 0.58,
  satBoost = 0.14
): FxRgb {
  const hsl = rgbToHsl(rgb);
  const nextL = Math.max(minLightness, hsl.l);
  const nextS = hsl.s < 0.08 ? hsl.s : clamp(hsl.s + satBoost, 0.35, 1);
  return hslToRgb(hsl.h + hueShiftDeg / 360, nextS, nextL);
}

function rgba(c: FxRgb, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${clamp(a, 0, 1).toFixed(3)})`;
}

const PURE_WHITE: FxRgb = { r: 255, g: 255, b: 255 };
const WARM_WHITE: FxRgb = { r: 255, g: 252, b: 242 };

/**
 * Draws a razor-sharp tapered concave 4-point diamond star (lens-flare glint)
 * with a glowing optical halo behind it so it genuinely sparkles over dark or light paint.
 */
function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  armLength: number,
  waistRatio: number,
  angleRad: number,
  haloColor: FxRgb,
  alpha: number,
  eightPoint = false
): void {
  if (armLength < 1.5) return;

  // 1. Soft luminous halo bloom behind star ('lighter' brightens underlying paint optically)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const haloR = armLength * 1.45;
  const halo = ctx.createRadialGradient(x, y, 0, x, y, haloR);
  halo.addColorStop(0, rgba(WARM_WHITE, alpha * 0.62));
  halo.addColorStop(0.28, rgba(haloColor, alpha * 0.44));
  halo.addColorStop(0.65, rgba(haloColor, alpha * 0.14));
  halo.addColorStop(1, rgba(haloColor, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Concave needle-sharp diamond rays ('source-over' guarantees crisp pure-white brilliance)
  const drawFourRays = (len: number, waist: number, rot: number, rayAlpha: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(PURE_WHITE, rayAlpha);
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.quadraticCurveTo(waist, -waist, len, 0);
    ctx.quadraticCurveTo(waist, waist, 0, len);
    ctx.quadraticCurveTo(-waist, waist, -len, 0);
    ctx.quadraticCurveTo(-waist, -waist, 0, -len);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (eightPoint) {
    drawFourRays(armLength * 0.62, Math.max(0.55, armLength * waistRatio * 0.72), angleRad + Math.PI / 4, alpha * 0.85);
  }
  drawFourRays(armLength, Math.max(0.65, armLength * waistRatio), angleRad, Math.min(1, alpha * 0.98));

  // 3. Hot specular pinhole core
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const coreR = Math.max(0.9, armLength * 0.16);
  ctx.fillStyle = rgba(PURE_WHITE, Math.min(1, alpha));
  ctx.beginPath();
  ctx.arc(x, y, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a faceted metallic/holographic glitter sequin (diamond or hexagon)
 * with directional foil reflection gradient and a crisp bright catchlight rim.
 */
function drawGlitterFacet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angleRad: number,
  sides: 4 | 6,
  baseColor: FxRgb,
  highlightColor: FxRgb,
  alpha: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.globalCompositeOperation = 'source-over';

  const grad = ctx.createLinearGradient(-size, -size, size, size);
  grad.addColorStop(0, rgba(PURE_WHITE, Math.min(1, alpha)));
  grad.addColorStop(0.32, rgba(highlightColor, Math.min(1, alpha * 0.96)));
  grad.addColorStop(0.75, rgba(baseColor, Math.min(1, alpha * 0.92)));
  grad.addColorStop(1, rgba(mixRgb(baseColor, PURE_WHITE, 0.35), Math.min(1, alpha * 0.88)));

  ctx.beginPath();
  if (sides === 4) {
    // Elongated jewel diamond facet
    ctx.moveTo(0, -size * 1.15);
    ctx.lineTo(size * 0.82, 0);
    ctx.lineTo(0, size * 1.15);
    ctx.lineTo(-size * 0.82, 0);
  } else {
    // Classic craft-foil hexagon sequin
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const px = Math.cos(a) * size;
      const py = Math.sin(a) * size;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Razor-thin specular edge glint on upper facets
  ctx.strokeStyle = rgba(PURE_WHITE, alpha * 0.72);
  ctx.lineWidth = Math.max(0.45, size * 0.14);
  ctx.stroke();
  ctx.restore();
}

/**
 * 1. DIAMOND GLITTER — Truly shiny, holographic, faceted foil sequins + needle-sharp star glints
 *    with luminous optical glow that illuminates dark coloring without ever clumping into mud.
 */
function stampDiamondGlitter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: FxRgb,
  stampSeed: number
): void {
  const brightBase = luminousVariant(baseRgb, 0, 0.56, 0.2);
  const iridWarm = luminousVariant(baseRgb, 28, 0.7, 0.22);
  const iridCool = luminousVariant(baseRgb, -30, 0.72, 0.22);
  const champagne = mixRgb(brightBase, PURE_WHITE, 0.68);

  // Subtle luminous light-catch veil underneath ('screen' gently brightens dark paint without muddying)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const veilR = radius * 1.25;
  const veil = ctx.createRadialGradient(x, y, 0, x, y, veilR);
  veil.addColorStop(0, rgba(champagne, opacity * 0.24));
  veil.addColorStop(0.55, rgba(brightBase, opacity * 0.1));
  veil.addColorStop(1, rgba(brightBase, 0));
  ctx.fillStyle = veil;
  ctx.beginPath();
  ctx.arc(x, y, veilR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Faceted foil sequins (diamonds & hexagons catching light at varied angles)
  const facetCount = clamp(Math.round(radius * 0.55), 5, 16);
  for (let i = 0; i < facetCount; i++) {
    const r1 = hashRand(stampSeed, i * 11 + 1);
    const r2 = hashRand(stampSeed, i * 11 + 2);
    const r3 = hashRand(stampSeed, i * 11 + 3);
    const r4 = hashRand(stampSeed, i * 11 + 4);

    const ang = r1 * Math.PI * 2;
    const dist = Math.sqrt(r2) * radius * 1.08;
    const sx = x + Math.cos(ang) * dist;
    const sy = y + Math.sin(ang) * dist;
    const facetSize = clamp(radius * 0.12, 1.3, 4.2) * (0.58 + r3 * 0.72);
    const facetRot = r4 * Math.PI;
    const sides: 4 | 6 = r3 > 0.45 ? 4 : 6;

    // Pick iridescent foil tone — zero dark/muddy shades!
    let facetColor = brightBase;
    let hiColor = champagne;
    if (r4 > 0.76) {
      facetColor = champagne;
      hiColor = PURE_WHITE;
    } else if (r4 > 0.5) {
      facetColor = iridWarm;
      hiColor = mixRgb(iridWarm, PURE_WHITE, 0.65);
    } else if (r4 > 0.24) {
      facetColor = iridCool;
      hiColor = mixRgb(iridCool, PURE_WHITE, 0.65);
    }

    drawGlitterFacet(ctx, sx, sy, facetSize, facetRot, sides, facetColor, hiColor, opacity * (0.8 + r3 * 0.2));
  }

  // Tiny pinpoint mirror-dust micro-sparkles
  const dustCount = clamp(Math.round(radius * 0.45), 4, 12);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (let d = 0; d < dustCount; d++) {
    const a = hashRand(stampSeed, 200 + d * 7) * Math.PI * 2;
    const rd = Math.sqrt(hashRand(stampSeed, 201 + d * 7)) * radius * 1.2;
    const dx = x + Math.cos(a) * rd;
    const dy = y + Math.sin(a) * rd;
    const pr = 0.65 + hashRand(stampSeed, 202 + d * 7) * 1.05;
    ctx.fillStyle = rgba(PURE_WHITE, opacity * 0.94);
    ctx.beginPath();
    ctx.arc(dx, dy, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Standout razor-sharp 4-point & 8-point lens-flare star glints!
  const glintCount = radius >= 18 ? 2 : 1;
  for (let g = 0; g < glintCount; g++) {
    const gr1 = hashRand(stampSeed, 500 + g * 13);
    const gr2 = hashRand(stampSeed, 501 + g * 13);
    const gr3 = hashRand(stampSeed, 502 + g * 13);
    const ga = gr1 * Math.PI * 2;
    const gd = Math.sqrt(gr2) * radius * 0.85;
    const gx = x + Math.cos(ga) * gd;
    const gy = y + Math.sin(ga) * gd;
    const arm = clamp(radius * (0.34 + gr3 * 0.34), 4.5, 24);
    const tilt = (gr3 - 0.5) * 0.38;
    const haloTint = g === 0 ? iridWarm : iridCool;
    drawSparkleStar(ctx, gx, gy, arm, 0.14, tilt, haloTint, opacity, gr3 > 0.72);
  }
}

/**
 * 2. STARLIGHT SPARKLES — Radiant fairy-light stars, glowing bokeh halos, and magical stardust.
 */
function stampStarlightSparkles(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: FxRgb,
  stampSeed: number
): void {
  const glowTint = luminousVariant(baseRgb, 0, 0.62, 0.25);
  const altTint = luminousVariant(baseRgb, 24, 0.7, 0.2);

  // Hero twinkling star with slight organic offset
  const jAng = hashRand(stampSeed, 1) * Math.PI * 2;
  const jDist = hashRand(stampSeed, 2) * radius * 0.38;
  const hx = x + Math.cos(jAng) * jDist;
  const hy = y + Math.sin(jAng) * jDist;
  const heroArm = radius * (0.72 + hashRand(stampSeed, 3) * 0.52);
  const heroRot = (hashRand(stampSeed, 4) - 0.5) * 0.35;
  const isEight = hashRand(stampSeed, 5) > 0.42;

  drawSparkleStar(ctx, hx, hy, heroArm, 0.125, heroRot, glowTint, opacity, isEight);

  // Soft translucent bokeh orbs around the star
  const bokehCount = 2 + Math.floor(hashRand(stampSeed, 9) * 2);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let b = 0; b < bokehCount; b++) {
    const ba = hashRand(stampSeed, 20 + b * 5) * Math.PI * 2;
    const bd = (0.35 + hashRand(stampSeed, 21 + b * 5) * 0.95) * radius;
    const bx = x + Math.cos(ba) * bd;
    const by = y + Math.sin(ba) * bd;
    const br = Math.max(2, radius * (0.12 + hashRand(stampSeed, 22 + b * 5) * 0.22));
    const grad = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    grad.addColorStop(0, rgba(WARM_WHITE, opacity * 0.42));
    grad.addColorStop(0.55, rgba(altTint, opacity * 0.26));
    grad.addColorStop(1, rgba(altTint, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Companion mini-stars & twinkling stardust pinpoints
  const miniCount = 3 + Math.floor(hashRand(stampSeed, 40) * 3);
  for (let m = 0; m < miniCount; m++) {
    const ma = hashRand(stampSeed, 50 + m * 7) * Math.PI * 2;
    const md = (0.3 + hashRand(stampSeed, 51 + m * 7) * 1.15) * radius;
    const mx = x + Math.cos(ma) * md;
    const my = y + Math.sin(ma) * md;
    const mr = hashRand(stampSeed, 52 + m * 7);
    if (m < 2) {
      drawSparkleStar(ctx, mx, my, Math.max(3.2, radius * (0.24 + mr * 0.22)), 0.16, mr * 0.6, altTint, opacity * 0.92, false);
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba(PURE_WHITE, opacity * (0.75 + mr * 0.25));
      ctx.beginPath();
      ctx.arc(mx, my, 0.8 + mr * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * 3. LIGHT GLOW — Silky radiant fairy-light / luminance pen with colored optical bloom
 *    and a glowing white incandescent filament core (highlights dark areas effortlessly).
 */
function stampLightGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: FxRgb
): void {
  const auraColor = luminousVariant(baseRgb, 0, 0.55, 0.25);
  const innerTint = mixRgb(auraColor, PURE_WHITE, 0.55);

  // Outer optical light bloom
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const outerR = radius * 1.85;
  const outer = ctx.createRadialGradient(x, y, 0, x, y, outerR);
  outer.addColorStop(0, rgba(innerTint, opacity * 0.22));
  outer.addColorStop(0.35, rgba(auraColor, opacity * 0.14));
  outer.addColorStop(0.7, rgba(auraColor, opacity * 0.045));
  outer.addColorStop(1, rgba(auraColor, 0));
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(x, y, outerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bright luminous filament core
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const coreR = Math.max(1.2, radius * 0.42);
  const core = ctx.createRadialGradient(x, y, 0, x, y, coreR);
  core.addColorStop(0, rgba(PURE_WHITE, Math.min(1, opacity * 0.92)));
  core.addColorStop(0.58, rgba(mixRgb(auraColor, PURE_WHITE, 0.78), opacity * 0.58));
  core.addColorStop(1, rgba(auraColor, 0));
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws an organic flame teardrop shape pointing upward (before rotation).
 */
function traceFlameTeardrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sway: number
): void {
  ctx.beginPath();
  ctx.moveTo(0, height * 0.35);
  ctx.bezierCurveTo(
    width * 0.85,
    height * 0.25,
    width * 0.72 + sway * 0.35,
    -height * 0.25,
    sway,
    -height * 0.85
  );
  ctx.bezierCurveTo(
    -width * 0.55 + sway * 0.35,
    -height * 0.28,
    -width * 0.85,
    height * 0.25,
    0,
    height * 0.35
  );
  ctx.closePath();
}

/**
 * 4. HEARTH FIRE & EMBERS — Radiant warm firelight bloom, licking layered flames,
 *    incandescent yellow-white core, and rising sparks/embers.
 */
function stampHearthFire(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: FxRgb,
  stampSeed: number
): void {
  // Derive fire palette from selected color (warm orange -> gold -> cream white by default,
  // or enchanted blue/violet flames if the user chooses cool hues!)
  const outerFlame = luminousVariant(baseRgb, -14, 0.5, 0.3);
  const midFlame = luminousVariant(baseRgb, 22, 0.62, 0.3);
  const hotCore = mixRgb(luminousVariant(baseRgb, 36, 0.84, 0.25), WARM_WHITE, 0.72);

  // 1. Warm ambient firelight glow ('lighter' illuminates hearth, logs, mugs, and dark shading!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloomR = radius * 1.75;
  const bloom = ctx.createRadialGradient(x, y - radius * 0.15, 0, x, y - radius * 0.15, bloomR);
  bloom.addColorStop(0, rgba(midFlame, opacity * 0.32));
  bloom.addColorStop(0.45, rgba(outerFlame, opacity * 0.16));
  bloom.addColorStop(1, rgba(outerFlame, 0));
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(x, y - radius * 0.15, bloomR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Layered licking flame wisps
  const wispCount = 2;
  for (let w = 0; w < wispCount; w++) {
    const r1 = hashRand(stampSeed, 10 + w * 9);
    const r2 = hashRand(stampSeed, 11 + w * 9);
    const r3 = hashRand(stampSeed, 12 + w * 9);

    const ox = (r1 - 0.5) * radius * 0.55;
    const oy = (r2 - 0.5) * radius * 0.35;
    const wWidth = radius * (0.48 + r3 * 0.34);
    const wHeight = radius * (0.95 + r1 * 0.65);
    const sway = (r2 - 0.5) * radius * 0.55;
    const tilt = (r3 - 0.5) * 0.35;

    ctx.save();
    ctx.translate(x + ox, y + oy);
    ctx.rotate(tilt);

    // Outer vivid flame tongue
    ctx.globalCompositeOperation = 'screen';
    const outerGrad = ctx.createLinearGradient(0, wHeight * 0.35, sway, -wHeight * 0.85);
    outerGrad.addColorStop(0, rgba(outerFlame, opacity * 0.75));
    outerGrad.addColorStop(0.55, rgba(midFlame, opacity * 0.62));
    outerGrad.addColorStop(1, rgba(outerFlame, 0.05));
    ctx.fillStyle = outerGrad;
    traceFlameTeardrop(ctx, wWidth, wHeight, sway);
    ctx.fill();

    // Inner incandescent yellow-white core
    ctx.globalCompositeOperation = 'source-over';
    const innerGrad = ctx.createRadialGradient(0, wHeight * 0.06, 0, 0, -wHeight * 0.1, wHeight * 0.6);
    innerGrad.addColorStop(0, rgba(WARM_WHITE, opacity * 0.92));
    innerGrad.addColorStop(0.45, rgba(hotCore, opacity * 0.72));
    innerGrad.addColorStop(1, rgba(midFlame, 0));
    ctx.fillStyle = innerGrad;
    traceFlameTeardrop(ctx, wWidth * 0.54, wHeight * 0.6, sway * 0.45);
    ctx.fill();

    ctx.restore();
  }

  // 3. Rising glowing embers / sparks drifting upward
  const emberCount = 2 + Math.floor(hashRand(stampSeed, 60) * 3);
  for (let e = 0; e < emberCount; e++) {
    const er1 = hashRand(stampSeed, 70 + e * 6);
    const er2 = hashRand(stampSeed, 71 + e * 6);
    const er3 = hashRand(stampSeed, 72 + e * 6);
    const ex = x + (er1 - 0.5) * radius * 1.9;
    const ey = y - (0.35 + er2 * 1.45) * radius;
    const emberR = 0.85 + er3 * clamp(radius * 0.09, 1.0, 2.6);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, emberR * 3.2);
    eg.addColorStop(0, rgba(WARM_WHITE, opacity * 0.95));
    eg.addColorStop(0.4, rgba(midFlame, opacity * 0.55));
    eg.addColorStop(1, rgba(outerFlame, 0));
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, ey, emberR * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draws a single glossy 3D translucent water droplet with contact rim,
 * refracted bottom caustic glow, and razor-sharp white specular catchlights.
 */
function drawSingleWaterDrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rotRad: number,
  tint: FxRgb,
  opacity: number
): void {
  const glassTint = luminousVariant(tint, 0, 0.72, 0.18);
  const deepRim = mixRgb(tint, { r: 22, g: 54, b: 82 }, 0.52);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotRad);

  // 1. Subtle lower-right cast shadow arc for crisp 3D volume on both light & colored areas
  ctx.globalCompositeOperation = 'source-over';
  const shadowGrad = ctx.createRadialGradient(rx * 0.22, ry * 0.26, rx * 0.2, rx * 0.18, ry * 0.24, Math.max(rx, ry) * 1.18);
  shadowGrad.addColorStop(0, rgba(deepRim, 0));
  shadowGrad.addColorStop(0.78, rgba(deepRim, opacity * 0.22));
  shadowGrad.addColorStop(1, rgba(deepRim, 0));
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(rx * 0.14, ry * 0.16, rx * 1.08, ry * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Translucent crystal body with soft glassy edge
  const bodyGrad = ctx.createRadialGradient(-rx * 0.3, -ry * 0.3, 0, 0, 0, Math.max(rx, ry) * 1.05);
  bodyGrad.addColorStop(0, rgba(PURE_WHITE, opacity * 0.22));
  bodyGrad.addColorStop(0.62, rgba(glassTint, opacity * 0.14));
  bodyGrad.addColorStop(0.9, rgba(deepRim, opacity * 0.32));
  bodyGrad.addColorStop(1, rgba(glassTint, opacity * 0.12));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Luminous refracted caustic glow crescent on lower-right curve ('screen' highlights paint underneath!)
  ctx.globalCompositeOperation = 'screen';
  const caustic = ctx.createRadialGradient(rx * 0.24, ry * 0.32, 0, rx * 0.2, ry * 0.28, Math.max(rx, ry) * 0.72);
  caustic.addColorStop(0, rgba(PURE_WHITE, opacity * 0.85));
  caustic.addColorStop(0.45, rgba(glassTint, opacity * 0.55));
  caustic.addColorStop(1, rgba(glassTint, 0));
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.ellipse(rx * 0.16, ry * 0.2, rx * 0.68, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. Fine glassy outer rim highlight
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(mixRgb(glassTint, PURE_WHITE, 0.7), opacity * 0.55);
  ctx.lineWidth = Math.max(0.65, Math.min(rx, ry) * 0.08);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 5. Crisp pure-white curved specular catchlight on upper-left curve (iconic glossy wet look!)
  ctx.fillStyle = rgba(PURE_WHITE, Math.min(1, opacity * 0.98));
  ctx.beginPath();
  ctx.ellipse(-rx * 0.34, -ry * 0.34, rx * 0.28, ry * 0.16, -0.55, 0, Math.PI * 2);
  ctx.fill();

  // Secondary micro specular glint dot
  ctx.fillStyle = rgba(PURE_WHITE, Math.min(1, opacity * 0.88));
  ctx.beginPath();
  ctx.arc(-rx * 0.1, -ry * 0.52, Math.max(0.75, Math.min(rx, ry) * 0.09), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * 5. WATER DROPLETS — Glossy 3D dewdrops & satellite micro-droplets with caustic glow and white shine.
 */
function stampWaterDroplets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: FxRgb,
  stampSeed: number
): void {
  const rx = radius * (0.44 + hashRand(stampSeed, 1) * 0.3);
  const ry = rx * (0.86 + hashRand(stampSeed, 2) * 0.34);
  const rot = (hashRand(stampSeed, 3) - 0.5) * 0.9;
  const jx = (hashRand(stampSeed, 4) - 0.5) * radius * 0.45;
  const jy = (hashRand(stampSeed, 5) - 0.5) * radius * 0.45;

  drawSingleWaterDrop(ctx, x + jx, y + jy, rx, ry, rot, baseRgb, opacity);

  // 1-2 crisp satellite micro-droplets around the main dewdrop
  const microCount = 1 + Math.floor(hashRand(stampSeed, 8) * 2);
  for (let m = 0; m < microCount; m++) {
    const ma = hashRand(stampSeed, 20 + m * 6) * Math.PI * 2;
    const md = radius * (0.68 + hashRand(stampSeed, 21 + m * 6) * 0.58);
    const mrx = Math.max(2.2, radius * (0.14 + hashRand(stampSeed, 22 + m * 6) * 0.16));
    const mry = mrx * (0.88 + hashRand(stampSeed, 23 + m * 6) * 0.25);
    drawSingleWaterDrop(
      ctx,
      x + Math.cos(ma) * md,
      y + Math.sin(ma) * md,
      mrx,
      mry,
      hashRand(stampSeed, 24 + m * 6) * Math.PI,
      baseRgb,
      opacity * 0.92
    );
  }
}

/**
 * 6. LUMINOUS BUTTERFLIES — Delicate glowing butterflies with iridescent wings,
 *    white highlight veins & edge shimmer dots, plus trailing fairy dust.
 */
function stampLuminousButterflies(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strokeAngle: number,
  opacity: number,
  baseRgb: FxRgb,
  stampSeed: number
): void {
  const wingBase = luminousVariant(baseRgb, 0, 0.58, 0.24);
  const wingTip = luminousVariant(baseRgb, 32, 0.72, 0.28);
  const wingHighlight = mixRgb(wingTip, PURE_WHITE, 0.76);
  const bodyColor = mixRgb(baseRgb, { r: 42, g: 30, b: 28 }, 0.72);

  const scale = (radius / 22) * (0.76 + hashRand(stampSeed, 1) * 0.48);
  // Orient butterfly gracefully along flight direction (+π/2 since butterfly head points -Y)
  const flutterJitter = (hashRand(stampSeed, 2) - 0.5) * 0.85;
  const heading = strokeAngle + Math.PI / 2 + flutterJitter;
  const jx = (hashRand(stampSeed, 3) - 0.5) * radius * 0.45;
  const jy = (hashRand(stampSeed, 4) - 0.5) * radius * 0.45;
  const bx = x + jx;
  const by = y + jy;

  // 1. Soft luminous fairy aura behind butterfly ('lighter' glows warmly over dark colors)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auraR = 26 * scale;
  const aura = ctx.createRadialGradient(bx, by, 0, bx, by, auraR);
  aura.addColorStop(0, rgba(wingHighlight, opacity * 0.42));
  aura.addColorStop(0.48, rgba(wingBase, opacity * 0.22));
  aura.addColorStop(1, rgba(wingBase, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(bx, by, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Symmetrical forewings & scalloped hindwings
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(heading);
  ctx.scale(scale, scale);
  ctx.globalCompositeOperation = 'source-over';

  const wingGrad = ctx.createRadialGradient(0, -2, 2, 0, 0, 22);
  wingGrad.addColorStop(0, rgba(PURE_WHITE, Math.min(1, opacity * 0.96)));
  wingGrad.addColorStop(0.32, rgba(wingTip, opacity * 0.92));
  wingGrad.addColorStop(0.78, rgba(wingBase, opacity * 0.88));
  wingGrad.addColorStop(1, rgba(wingHighlight, opacity * 0.92));

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);

    // Upper forewing
    ctx.beginPath();
    ctx.moveTo(1.2, -2);
    ctx.bezierCurveTo(7, -17, 22, -16, 20, -3.5);
    ctx.bezierCurveTo(18.5, 3, 10, 4.2, 1.5, 1.8);
    ctx.closePath();
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = rgba(PURE_WHITE, opacity * 0.85);
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Lower scalloped hindwing
    ctx.beginPath();
    ctx.moveTo(1.4, 1.4);
    ctx.bezierCurveTo(11, 2.5, 16, 9, 11.5, 14.2);
    ctx.bezierCurveTo(7.5, 18.2, 2.2, 13.5, 1.1, 6.2);
    ctx.closePath();
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = rgba(PURE_WHITE, opacity * 0.78);
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Delicate glowing white veins & luminous wing-tip shimmer dots
    ctx.strokeStyle = rgba(PURE_WHITE, opacity * 0.65);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(2, -1.5);
    ctx.quadraticCurveTo(10, -8, 16, -8.5);
    ctx.moveTo(2, 0.2);
    ctx.quadraticCurveTo(9, -2, 15, -1.5);
    ctx.moveTo(2, 2.8);
    ctx.quadraticCurveTo(7, 7.5, 9.2, 11.2);
    ctx.stroke();

    ctx.fillStyle = rgba(PURE_WHITE, Math.min(1, opacity * 0.96));
    ctx.beginPath();
    ctx.arc(14.5, -6.5, 1.5, 0, Math.PI * 2);
    ctx.arc(15.2, -2.5, 1.05, 0, Math.PI * 2);
    ctx.arc(8.8, 10.5, 1.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Slender body + curled antennae
  ctx.fillStyle = rgba(bodyColor, opacity * 0.92);
  ctx.beginPath();
  ctx.ellipse(0, 1.5, 1.35, 7.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny white body highlight
  ctx.fillStyle = rgba(PURE_WHITE, opacity * 0.75);
  ctx.beginPath();
  ctx.ellipse(-0.35, -1, 0.45, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Antennae
  ctx.strokeStyle = rgba(wingHighlight, opacity * 0.85);
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-0.5, -5.2);
  ctx.quadraticCurveTo(-3.2, -10.5, -5.5, -11.2);
  ctx.moveTo(0.5, -5.2);
  ctx.quadraticCurveTo(3.2, -10.5, 5.5, -11.2);
  ctx.stroke();

  ctx.restore();

  // 3. Trailing fairy-dust glints behind the butterfly
  const trailCount = 3;
  for (let t = 0; t < trailCount; t++) {
    const tr1 = hashRand(stampSeed, 90 + t * 5);
    const tr2 = hashRand(stampSeed, 91 + t * 5);
    const backDist = radius * (0.45 + tr1 * 0.85);
    const sideOff = (tr2 - 0.5) * radius * 0.85;
    const tx = bx - Math.cos(strokeAngle) * backDist - Math.sin(strokeAngle) * sideOff;
    const ty = by - Math.sin(strokeAngle) * backDist + Math.cos(strokeAngle) * sideOff;
    if (t === 0) {
      drawSparkleStar(ctx, tx, ty, Math.max(3, radius * 0.2), 0.16, tr1, wingTip, opacity * 0.9, false);
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba(PURE_WHITE, opacity * 0.9);
      ctx.beginPath();
      ctx.arc(tx, ty, 0.9 + tr2 * 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * Returns optimal distance spacing (in canvas px) per Light FX brush so stamps
 * never clump on 120Hz Apple Pencil drags and always look crisp and intentional.
 */
function getFxStampSpacing(type: BrushType, baseRadius: number): number {
  switch (type) {
    case 'glitter':
      return Math.max(6, baseRadius * 0.62);
    case 'sparkles':
      return Math.max(12, baseRadius * 1.18);
    case 'glow':
      return Math.max(1.5, baseRadius * 0.18);
    case 'fire':
      return Math.max(5, baseRadius * 0.44);
    case 'water':
      return Math.max(10, baseRadius * 1.12);
    case 'butterflies':
      return Math.max(20, baseRadius * 1.75);
    default:
      return Math.max(6, baseRadius * 0.6);
  }
}

/**
 * Renders any Light FX brush segment using accurate stroke-distance accumulation.
 */
export function renderLightFxSegment(
  ctx: CanvasRenderingContext2D,
  from: FxStrokePoint,
  to: FxStrokePoint,
  settings: BrushSettings,
  baseRgb: FxRgb,
  resolvePressureFn: (p: FxStrokePoint, enabled: boolean) => number,
  state: FxStampState
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const baseRadius = Math.max(2, settings.size / 2);
  const spacing = getFxStampSpacing(settings.type, baseRadius);
  const strokeAngle = dist > 0.25 ? Math.atan2(dy, dx) : -Math.PI / 4;

  const pStart = resolvePressureFn(from, settings.pressureSensitivity);
  const pEnd = resolvePressureFn(to, settings.pressureSensitivity);

  const emitStamp = (sx: number, sy: number, pressure: number) => {
    const radius = Math.max(2, baseRadius * (0.45 + pressure * 0.65));
    const opacity = clamp(settings.opacity * (0.72 + pressure * 0.28), 0.12, 1);
    const stampSeed = state.fxSeed + state.fxStampIndex * 19.37;
    state.fxStampIndex += 1;

    switch (settings.type) {
      case 'glitter':
        stampDiamondGlitter(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'sparkles':
        stampStarlightSparkles(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'glow':
        stampLightGlow(ctx, sx, sy, radius, opacity, baseRgb);
        break;
      case 'fire':
        stampHearthFire(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'water':
        stampWaterDroplets(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'butterflies':
        stampLuminousButterflies(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb, stampSeed);
        break;
      default:
        break;
    }
  };

  ctx.save();

  // Ensure an immediate crisp stamp on initial tap / pointerdown
  if (!state.fxHasStamped) {
    emitStamp(from.x, from.y, pStart);
    state.fxHasStamped = true;
    state.fxDistCarry = 0;
    if (dist < 0.25) {
      ctx.restore();
      return;
    }
  }

  let nextDist = spacing - state.fxDistCarry;
  while (nextDist <= dist) {
    const t = dist > 0 ? nextDist / dist : 1;
    const sx = from.x + dx * t;
    const sy = from.y + dy * t;
    const p = pStart + (pEnd - pStart) * t;
    emitStamp(sx, sy, p);
    nextDist += spacing;
  }

  state.fxDistCarry = Math.max(0, dist - (nextDist - spacing));

  ctx.restore();
}
