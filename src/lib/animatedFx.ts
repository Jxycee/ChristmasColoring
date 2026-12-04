import type {
  AnimatedFxBrushType,
  BrushType,
  FxStroke,
  FxStrokeNode,
} from '../types';
import {
  getExtraFxSpacing,
  isExtraAnimatedFxType,
  renderExtraAnimatedFxStroke,
  type ExtraFxStroke,
} from './animatedFxExtra';


export const ANIMATED_FX_LOOP_SECONDS = 4.0;
export const MAX_FX_LAYER_JSON_LEN = 180000;


const ANIMATED_FX_SET: ReadonlySet<BrushType> = new Set<BrushType>([
  'glitter',
  'sparkles',
  'glow',
  'fire',
  'water',
  'butterflies',
  'fairylights',
  'snowfall',
  'steam',
  'aurora',
]);


export function isAnimatedFxBrush(type: BrushType): type is AnimatedFxBrushType {
  return ANIMATED_FX_SET.has(type);
}


interface Rgb {
  r: number;
  g: number;
  b: number;
}


const PURE_WHITE: Rgb = { r: 255, g: 255, b: 255 };
const WARM_WHITE: Rgb = { r: 255, g: 251, b: 240 };


function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}


function hash(seed: number, salt: number): number {
  const s = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}


function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}


function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}


function rgbToHsl(rgb: Rgb): { h: number; s: number; l: number } {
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


function hslToRgb(hIn: number, sIn: number, lIn: number): Rgb {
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


function luminousVariant(
  rgb: Rgb,
  hueShiftDeg: number,
  minLightness = 0.6,
  satBoost = 0.14
): Rgb {
  const hsl = rgbToHsl(rgb);
  const nextL = Math.max(minLightness, hsl.l);
  const nextS = hsl.s < 0.08 ? hsl.s : clamp(hsl.s + satBoost, 0.32, 1);
  return hslToRgb(hsl.h + hueShiftDeg / 360, nextS, nextL);
}


function rgba(c: Rgb, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${clamp(a, 0, 1).toFixed(3)})`;
}


function rgbKey(c: Rgb): string {
  return `${c.r},${c.g},${c.b}`;
}


// ── Offscreen Sprite Cache (eliminates per-frame gradient allocations) ────────


const MAX_SPRITE_CACHE_ENTRIES = 160;
const spriteCache = new Map<string, HTMLCanvasElement>();


function getCachedSprite(
  key: string,
  width: number,
  height: number,
  draw: (sctx: CanvasRenderingContext2D, w: number, h: number) => void
): HTMLCanvasElement | null {
  const existing = spriteCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;


  if (spriteCache.size >= MAX_SPRITE_CACHE_ENTRIES) {
    const oldestKey = spriteCache.keys().next().value;
    if (oldestKey !== undefined) {
      spriteCache.delete(oldestKey);
    }
  }


  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const sctx = canvas.getContext('2d');
  if (!sctx) return null;


  draw(sctx, width, height);
  spriteCache.set(key, canvas);
  return canvas;
}


function getSparkleHaloSprite(haloColor: Rgb): HTMLCanvasElement | null {
  const key = `sh_${rgbKey(haloColor)}`;
  return getCachedSprite(key, 64, 64, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = w * 0.5;
    const halo = sctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    halo.addColorStop(0, rgba(WARM_WHITE, 0.56));
    halo.addColorStop(0.3, rgba(haloColor, 0.36));
    halo.addColorStop(0.68, rgba(haloColor, 0.1));
    halo.addColorStop(1, rgba(haloColor, 0));
    sctx.fillStyle = halo;
    sctx.fillRect(0, 0, w, h);
  });
}


function getGlitterBedSprite(shimmerColor: Rgb): HTMLCanvasElement | null {
  const key = `gb_${rgbKey(shimmerColor)}`;
  return getCachedSprite(key, 64, 64, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = w * 0.5;
    const bed = sctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    bed.addColorStop(0, rgba(shimmerColor, 0.14));
    bed.addColorStop(1, rgba(shimmerColor, 0));
    sctx.fillStyle = bed;
    sctx.fillRect(0, 0, w, h);
  });
}


function traceSequinPath(sctx: CanvasRenderingContext2D, r: number, sides: 4 | 6): void {
  sctx.beginPath();
  if (sides === 4) {
    sctx.moveTo(0, -r * 1.15);
    sctx.lineTo(r * 0.78, 0);
    sctx.lineTo(0, r * 1.15);
    sctx.lineTo(-r * 0.78, 0);
  } else {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) sctx.moveTo(px, py);
      else sctx.lineTo(px, py);
    }
  }
  sctx.closePath();
}


function getSequinSprite(
  sides: 4 | 6,
  baseColor: Rgb,
  highlightColor: Rgb
): HTMLCanvasElement | null {
  const key = `sq_${sides}_${rgbKey(baseColor)}_${rgbKey(highlightColor)}`;
  return getCachedSprite(key, 48, 48, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = 17;
    sctx.save();
    sctx.translate(cx, cy);


    const grad = sctx.createLinearGradient(-r, -r, r, r);
    const brightEdge = mixRgb(highlightColor, PURE_WHITE, 0.38);
    const darkEdge = mixRgb(baseColor, { r: 30, g: 24, b: 36 }, 0.3);
    grad.addColorStop(0, rgba(brightEdge, 1));
    grad.addColorStop(0.46, rgba(baseColor, 0.94));
    grad.addColorStop(1, rgba(darkEdge, 0.92));


    sctx.fillStyle = grad;
    traceSequinPath(sctx, r, sides);
    sctx.fill();


    // Specular bevel rim
    sctx.strokeStyle = rgba(PURE_WHITE, 0.48);
    sctx.lineWidth = r * 0.16;
    sctx.stroke();


    // Base facet highlight triangle
    sctx.fillStyle = rgba(PURE_WHITE, 0.36);
    sctx.beginPath();
    sctx.moveTo(-r * 0.38, -r * 0.34);
    sctx.lineTo(r * 0.24, -r * 0.44);
    sctx.lineTo(-r * 0.08, r * 0.08);
    sctx.closePath();
    sctx.fill();


    sctx.restore();
  });
}


function getSequinFlashSprite(sides: 4 | 6): HTMLCanvasElement | null {
  const key = `sqf_${sides}`;
  return getCachedSprite(key, 48, 48, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = 17;
    sctx.save();
    sctx.translate(cx, cy);


    const grad = sctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, rgba(PURE_WHITE, 0.95));
    grad.addColorStop(0.55, rgba(PURE_WHITE, 0.42));
    grad.addColorStop(1, rgba(PURE_WHITE, 0.08));


    sctx.fillStyle = grad;
    traceSequinPath(sctx, r, sides);
    sctx.fill();


    sctx.strokeStyle = rgba(PURE_WHITE, 0.95);
    sctx.lineWidth = r * 0.18;
    sctx.stroke();


    sctx.fillStyle = rgba(PURE_WHITE, 0.92);
    sctx.beginPath();
    sctx.moveTo(-r * 0.38, -r * 0.34);
    sctx.lineTo(r * 0.24, -r * 0.44);
    sctx.lineTo(-r * 0.08, r * 0.08);
    sctx.closePath();
    sctx.fill();


    sctx.restore();
  });
}


function getGlowBloomSprite(innerCoreColor: Rgb, auraColor: Rgb): HTMLCanvasElement | null {
  const key = `gl_${rgbKey(innerCoreColor)}_${rgbKey(auraColor)}`;
  return getCachedSprite(key, 64, 64, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = w * 0.5;
    const g = sctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, rgba(innerCoreColor, 0.38));
    g.addColorStop(0.32, rgba(auraColor, 0.24));
    g.addColorStop(0.68, rgba(auraColor, 0.07));
    g.addColorStop(1, rgba(auraColor, 0));
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, w, h);
  });
}


function getFireHaloSprite(midFlame: Rgb, deepFlame: Rgb): HTMLCanvasElement | null {
  const key = `fh_${rgbKey(midFlame)}_${rgbKey(deepFlame)}`;
  return getCachedSprite(key, 64, 64, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = w * 0.5;
    const halo = sctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    halo.addColorStop(0, rgba(midFlame, 0.32));
    halo.addColorStop(0.45, rgba(deepFlame, 0.14));
    halo.addColorStop(1, rgba(deepFlame, 0));
    sctx.fillStyle = halo;
    sctx.fillRect(0, 0, w, h);
  });
}


/**
 * Pre-baked vertical teardrop flame tongue sprite.
 * Origin of the tongue base is at (cx = 32, baseY = 72), tip at (32, 8), half-width ~24.
 * Drawn with a horizontal shear transform so each node sways organically without per-frame gradients.
 */
function getFireTongueSprite(topColor: Rgb, bottomColor: Rgb): HTMLCanvasElement | null {
  const key = `ft_${rgbKey(topColor)}_${rgbKey(bottomColor)}`;
  return getCachedSprite(key, 64, 96, (sctx) => {
    const cx = 32;
    const baseY = 72;
    const w = 24;
    const h = 64;


    sctx.save();
    sctx.translate(cx, baseY);
    const grad = sctx.createLinearGradient(0, w * 0.65, 0, -h);
    grad.addColorStop(0, rgba(bottomColor, 1));
    grad.addColorStop(0.55, rgba(topColor, 0.92));
    grad.addColorStop(1, rgba(topColor, 0));


    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.moveTo(0, w * 0.6);
    sctx.bezierCurveTo(-w * 0.92, w * 0.2, -w * 0.64, -h * 0.56, 0, -h);
    sctx.bezierCurveTo(w * 0.62, -h * 0.54, w * 0.92, w * 0.2, 0, w * 0.6);
    sctx.closePath();
    sctx.fill();
    sctx.restore();
  });
}


function getWaterPoolSprite(midCurrent: Rgb, waterBody: Rgb): HTMLCanvasElement | null {
  const key = `wp_${rgbKey(midCurrent)}_${rgbKey(waterBody)}`;
  return getCachedSprite(key, 64, 64, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = w * 0.5;
    const pool = sctx.createRadialGradient(cx, cy, r * 0.13, cx, cy, r);
    pool.addColorStop(0, rgba(midCurrent, 0.34));
    pool.addColorStop(0.7, rgba(waterBody, 0.24));
    pool.addColorStop(1, rgba(waterBody, 0));
    sctx.fillStyle = pool;
    sctx.fillRect(0, 0, w, h);
  });
}


function getWaterCrestSprite(sunlitCrest: Rgb): HTMLCanvasElement | null {
  const key = `wc_${rgbKey(sunlitCrest)}`;
  return getCachedSprite(key, 96, 24, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const halfLen = 40;
    const amp = 6.5;


    sctx.save();
    sctx.translate(cx, cy);
    sctx.lineCap = 'round';


    const crestGrad = sctx.createLinearGradient(-halfLen, 0, halfLen, 0);
    crestGrad.addColorStop(0, rgba(sunlitCrest, 0));
    crestGrad.addColorStop(0.28, rgba(sunlitCrest, 0.42));
    crestGrad.addColorStop(0.55, rgba(PURE_WHITE, 0.58));
    crestGrad.addColorStop(0.82, rgba(sunlitCrest, 0.32));
    crestGrad.addColorStop(1, rgba(sunlitCrest, 0));


    sctx.strokeStyle = crestGrad;
    sctx.lineWidth = 4.6;
    sctx.beginPath();
    sctx.moveTo(-halfLen, 0);
    sctx.bezierCurveTo(
      -halfLen * 0.33,
      -amp * 0.75,
      halfLen * 0.33,
      amp * 0.65,
      halfLen,
      -amp * 0.1
    );
    sctx.stroke();
    sctx.restore();
  });
}


function getButterflyGlowSprite(wingCore: Rgb, wingColor: Rgb): HTMLCanvasElement | null {
  const key = `bg_${rgbKey(wingCore)}_${rgbKey(wingColor)}`;
  return getCachedSprite(key, 64, 64, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = w * 0.5;
    const g = sctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, rgba(wingCore, 0.32));
    g.addColorStop(0.5, rgba(wingColor, 0.14));
    g.addColorStop(1, rgba(wingColor, 0));
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, w, h);
  });
}


/**
 * Pre-baked right-half butterfly wing sprite (upper forewing + lower hindwing + pearl dots).
 * Body spine sits at x = 8, y = 48, normalized to unit radius R = 42.
 */
function getButterflyWingSprite(
  wingColor: Rgb,
  wingTip: Rgb,
  wingCore: Rgb
): HTMLCanvasElement | null {
  const key = `bw_${rgbKey(wingColor)}_${rgbKey(wingTip)}`;
  return getCachedSprite(key, 64, 96, (sctx) => {
    const ox = 8;
    const oy = 48;
    const radius = 42;


    sctx.save();
    sctx.translate(ox, oy);


    // Upper forewing
    const upGrad = sctx.createRadialGradient(
      radius * 0.24,
      -radius * 0.2,
      radius * 0.04,
      radius * 0.44,
      -radius * 0.26,
      radius * 0.9
    );
    upGrad.addColorStop(0, rgba(PURE_WHITE, 0.92));
    upGrad.addColorStop(0.35, rgba(wingColor, 0.88));
    upGrad.addColorStop(0.84, rgba(wingTip, 0.8));
    upGrad.addColorStop(1, rgba(wingTip, 0.45));


    sctx.fillStyle = upGrad;
    sctx.beginPath();
    sctx.moveTo(0, -radius * 0.08);
    sctx.bezierCurveTo(
      radius * 0.24,
      -radius * 0.9,
      radius * 1.06,
      -radius * 0.82,
      radius * 0.96,
      -radius * 0.18
    );
    sctx.bezierCurveTo(
      radius * 0.86,
      radius * 0.14,
      radius * 0.34,
      radius * 0.12,
      0,
      radius * 0.04
    );
    sctx.closePath();
    sctx.fill();


    sctx.strokeStyle = rgba(PURE_WHITE, 0.72);
    sctx.lineWidth = Math.max(0.7, radius * 0.04);
    sctx.stroke();


    // Lower hindwing
    const lowGrad = sctx.createRadialGradient(
      radius * 0.18,
      radius * 0.22,
      radius * 0.04,
      radius * 0.36,
      radius * 0.34,
      radius * 0.64
    );
    lowGrad.addColorStop(0, rgba(wingCore, 0.88));
    lowGrad.addColorStop(0.6, rgba(wingColor, 0.8));
    lowGrad.addColorStop(1, rgba(wingTip, 0.42));


    sctx.fillStyle = lowGrad;
    sctx.beginPath();
    sctx.moveTo(0, radius * 0.04);
    sctx.bezierCurveTo(
      radius * 0.56,
      radius * 0.06,
      radius * 0.72,
      radius * 0.54,
      radius * 0.38,
      radius * 0.74
    );
    sctx.bezierCurveTo(
      radius * 0.16,
      radius * 0.84,
      radius * 0.04,
      radius * 0.46,
      0,
      radius * 0.2
    );
    sctx.closePath();
    sctx.fill();


    sctx.strokeStyle = rgba(PURE_WHITE, 0.62);
    sctx.lineWidth = Math.max(0.6, radius * 0.032);
    sctx.stroke();


    // Delicate white pearl dots near wing margin
    sctx.fillStyle = rgba(PURE_WHITE, 0.88);
    sctx.beginPath();
    sctx.arc(radius * 0.68, -radius * 0.34, Math.max(0.8, radius * 0.055), 0, Math.PI * 2);
    sctx.arc(radius * 0.38, radius * 0.42, Math.max(0.7, radius * 0.044), 0, Math.PI * 2);
    sctx.fill();


    sctx.restore();
  });
}


// ── Per-Stroke Derived Palette Cache (avoids per-node RGB/HSL math) ──────────


interface GlitterBucket {
  base: Rgb;
  hi: Rgb;
}


interface ButterflyBucket {
  wingColor: Rgb;
  wingTip: Rgb;
  wingCore: Rgb;
}


interface ColorPalette {
  baseRgb: Rgb;
  // Glitter
  shimmerColor: Rgb;
  glitterBuckets: GlitterBucket[];
  // Sparkles
  sparkleHalos: Rgb[];
  // Glow
  auraColor: Rgb;
  innerCoreColor: Rgb;
  // Fire
  deepFlame: Rgb;
  midFlame: Rgb;
  brightCore: Rgb;
  // Water
  waterBody: Rgb;
  deepTrough: Rgb;
  midCurrent: Rgb;
  sunlitCrest: Rgb;
  // Butterflies
  butterflyBuckets: ButterflyBucket[];
}


interface StrokeCacheEntry {
  color: string;
  palette: ColorPalette;
}


const MAX_COLOR_PALETTE_ENTRIES = 64;
const colorPaletteCache = new Map<string, ColorPalette>();
const strokePaletteCache = new WeakMap<FxStroke, StrokeCacheEntry>();


function buildColorPalette(hex: string): ColorPalette {
  const baseRgb = hexToRgb(hex);
  const hsl = rgbToHsl(baseRgb);


  // Glitter: 5 hue-jittered buckets spanning [-20°, +20°]
  const shimmerColor = luminousVariant(baseRgb, 0, 0.64, 0.15);
  const glitterShifts = [-20, -10, 0, 10, 20];
  const glitterBuckets: GlitterBucket[] = glitterShifts.map((deg) => ({
    base: luminousVariant(baseRgb, deg, 0.55, 0.16),
    hi: luminousVariant(baseRgb, deg - 14, 0.84, 0.2),
  }));


  // Sparkles: 5 subtle hue-jittered halo buckets spanning [-14°, +14°]
  const sparkleShifts = [-14, -7, 0, 7, 14];
  const sparkleHalos: Rgb[] = sparkleShifts.map((deg) =>
    luminousVariant(baseRgb, deg, 0.68, 0.2)
  );


  // Glow
  const auraColor = luminousVariant(baseRgb, 0, 0.6, 0.22);
  const innerCoreColor = mixRgb(auraColor, PURE_WHITE, 0.72);


  // Fire
  const isCustomTint = hsl.s > 0.22 && hsl.h > 0.16 && hsl.h < 0.86;
  const deepFlame: Rgb = isCustomTint
    ? luminousVariant(baseRgb, -12, 0.44, 0.22)
    : { r: 224, g: 64, b: 14 };
  const midFlame: Rgb = isCustomTint
    ? luminousVariant(baseRgb, 10, 0.62, 0.2)
    : { r: 255, g: 146, b: 28 };
  const brightCore: Rgb = isCustomTint
    ? mixRgb(luminousVariant(baseRgb, 20, 0.85, 0.1), PURE_WHITE, 0.55)
    : { r: 255, g: 244, b: 196 };


  // Water
  const waterBody = luminousVariant(baseRgb, 0, 0.52, 0.1);
  const deepTrough = mixRgb(waterBody, { r: 14, g: 48, b: 74 }, 0.56);
  const midCurrent = mixRgb(waterBody, { r: 165, g: 224, b: 248 }, 0.28);
  const sunlitCrest = mixRgb(waterBody, PURE_WHITE, 0.78);


  // Butterflies: 4 hue-shifted buckets spanning [-15°, +15°]
  const butterflyShifts = [-15, -5, 5, 15];
  const butterflyBuckets: ButterflyBucket[] = butterflyShifts.map((deg) => {
    const wingColor = luminousVariant(baseRgb, deg, 0.58, 0.22);
    const wingTip = luminousVariant(baseRgb, deg + 26, 0.74, 0.2);
    const wingCore = mixRgb(wingColor, PURE_WHITE, 0.55);
    return { wingColor, wingTip, wingCore };
  });


  return {
    baseRgb,
    shimmerColor,
    glitterBuckets,
    sparkleHalos,
    auraColor,
    innerCoreColor,
    deepFlame,
    midFlame,
    brightCore,
    waterBody,
    deepTrough,
    midCurrent,
    sunlitCrest,
    butterflyBuckets,
  };
}


function getStrokePalette(stroke: FxStroke): ColorPalette {
  const cached = strokePaletteCache.get(stroke);
  if (cached && cached.color === stroke.color) {
    return cached.palette;
  }


  const key = stroke.color.toUpperCase();
  let palette = colorPaletteCache.get(key);
  if (!palette) {
    if (colorPaletteCache.size >= MAX_COLOR_PALETTE_ENTRIES) {
      const oldestKey = colorPaletteCache.keys().next().value;
      if (oldestKey !== undefined) {
        colorPaletteCache.delete(oldestKey);
      }
    }
    palette = buildColorPalette(key);
    colorPaletteCache.set(key, palette);
  }


  strokePaletteCache.set(stroke, { color: stroke.color, palette });
  return palette;
}


export interface FxRecorderState {
  distCarry: number;
  hasStarted: boolean;
  nodeIndex: number;
}


export function createFxRecorderState(): FxRecorderState {
  return { distCarry: 0, hasStarted: false, nodeIndex: 0 };
}


export function createFxStroke(
  type: AnimatedFxBrushType,
  color: string,
  size: number,
  opacity: number
): FxStroke {
  return {
    id: `fx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    color: color.toUpperCase(),
    size: Math.round(size * 10) / 10,
    opacity: Math.round(opacity * 100) / 100,
    seed: Math.round(Math.random() * 10000),
    nodes: [],
  };
}


function getSpacingForFxType(type: AnimatedFxBrushType, size: number): number {
  const radius = Math.max(2, size / 2);
  switch (type) {
    case 'glitter':
      return Math.max(9, radius * 0.78);
    case 'sparkles':
      return Math.max(15, radius * 1.12);
    case 'glow':
      return Math.max(4.5, radius * 0.36);
    case 'fire':
      return Math.max(11, radius * 1.05);
    case 'water':
      return Math.max(5.5, radius * 0.36);
    case 'butterflies':
      return Math.max(36, radius * 2.25);
    case 'fairylights':
    case 'snowfall':
    case 'steam':
    case 'aurora':
      return getExtraFxSpacing(type, size);
  }
}


/**
 * Samples evenly spaced vector nodes along an Apple Pencil / touch segment
 * so 120Hz micro-movements never clump and every brush follows curved strokes organically.
 */
export function appendFxStrokeSegment(
  stroke: FxStroke,
  from: { x: number; y: number; pressure: number },
  to: { x: number; y: number; pressure: number },
  recorder: FxRecorderState
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const angle = dist > 0.2 ? Math.atan2(dy, dx) : 0;
  const spacing = getSpacingForFxType(stroke.type, stroke.size);
  let added = false;


  const pushNode = (x: number, y: number, p: number) => {
    const idx = recorder.nodeIndex++;
    stroke.nodes.push({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      p: Math.round(clamp(p, 0.15, 1) * 100) / 100,
      a: Math.round(angle * 100) / 100,
      s: Math.round((stroke.seed + idx * 19.37) * 10) / 10,
    });
    added = true;
  };


  if (!recorder.hasStarted) {
    pushNode(from.x, from.y, from.pressure);
    recorder.hasStarted = true;
    recorder.distCarry = 0;
    if (dist < 0.25) return added;
  }


  let nextDist = spacing - recorder.distCarry;
  while (nextDist <= dist) {
    const t = dist > 0 ? nextDist / dist : 1;
    pushNode(
      from.x + dx * t,
      from.y + dy * t,
      from.pressure + (to.pressure - from.pressure) * t
    );
    nextDist += spacing;
  }
  recorder.distCarry = Math.max(0, dist - (nextDist - spacing));
  return added;
}


/**
 * Removes or splits animated FX strokes intersecting the Soft Eraser radius.
 */
export function eraseFxStrokesAtSegment(
  strokes: FxStroke[],
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  eraserRadius: number
): { nextStrokes: FxStroke[]; changed: boolean } {
  if (strokes.length === 0) return { nextStrokes: strokes, changed: false };
  const dx = toX - fromX;
  const dy = toY - fromY;
  const lenSq = dx * dx + dy * dy;
  const hitR = Math.max(6, eraserRadius * 1.05);
  const hitRSq = hitR * hitR;


  let changed = false;
  const out: FxStroke[] = [];


  for (const stroke of strokes) {
    let anyRemoved = false;
    const keptRuns: FxStrokeNode[][] = [];
    let currentRun: FxStrokeNode[] = [];


    for (const node of stroke.nodes) {
      let t = 0;
      if (lenSq > 0.001) {
        t = clamp(((node.x - fromX) * dx + (node.y - fromY) * dy) / lenSq, 0, 1);
      }
      const px = fromX + dx * t;
      const py = fromY + dy * t;
      const dSq = (node.x - px) * (node.x - px) + (node.y - py) * (node.y - py);
      if (dSq <= hitRSq) {
        anyRemoved = true;
        if (currentRun.length > 0) {
          keptRuns.push(currentRun);
          currentRun = [];
        }
      } else {
        currentRun.push(node);
      }
    }
    if (currentRun.length > 0) keptRuns.push(currentRun);


    if (!anyRemoved) {
      out.push(stroke);
    } else {
      changed = true;
      keptRuns.forEach((run, runIdx) => {
        if (run.length === 0) return;
        out.push({
          ...stroke,
          id: runIdx === 0 ? stroke.id : `${stroke.id}_${runIdx}`,
          nodes: run,
        });
      });
    }
  }


  return { nextStrokes: changed ? out : strokes, changed };
}


export function cloneFxStrokes(strokes: FxStroke[]): FxStroke[] {
  return strokes.map((s) => ({
    ...s,
    nodes: s.nodes.map((n) => ({ ...n })),
  }));
}


export function serializeFxStrokes(
  strokes: FxStroke[],
  maxChars: number = MAX_FX_LAYER_JSON_LEN
): string {
  if (!strokes || strokes.length === 0) return '';
  let list = strokes;
  let encoded = JSON.stringify(list);
  // Gracefully thin oldest strokes only if approaching strict Firestore byte budget
  while (encoded.length > maxChars && list.length > 1) {
    list = list.slice(1);
    encoded = JSON.stringify(list);
  }
  return encoded.length <= maxChars ? encoded : '';
}


export function parseFxStrokes(json?: string): FxStroke[] {
  if (!json || typeof json !== 'string' || !json.trim()) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    const valid: FxStroke[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.type === 'string' &&
        isAnimatedFxBrush(item.type as BrushType) &&
        Array.isArray(item.nodes)
      ) {
        const nodes: FxStrokeNode[] = [];
        for (const n of item.nodes) {
          if (
            n &&
            typeof n.x === 'number' &&
            typeof n.y === 'number' &&
            Number.isFinite(n.x) &&
            Number.isFinite(n.y)
          ) {
            nodes.push({
              x: n.x,
              y: n.y,
              p: typeof n.p === 'number' ? clamp(n.p, 0.1, 1) : 0.72,
              a: typeof n.a === 'number' ? n.a : 0,
              s: typeof n.s === 'number' ? n.s : 1,
            });
          }
        }
        if (nodes.length > 0) {
          valid.push({
            id: typeof item.id === 'string' ? item.id : `fx_${valid.length}`,
            type: item.type as AnimatedFxBrushType,
            color: typeof item.color === 'string' ? item.color : '#F2C94C',
            size: typeof item.size === 'number' ? clamp(item.size, 4, 120) : 28,
            opacity: typeof item.opacity === 'number' ? clamp(item.opacity, 0.1, 1) : 0.92,
            seed: typeof item.seed === 'number' ? item.seed : 1,
            nodes,
          });
        }
      }
    }
    return valid;
  } catch {
    return [];
  }
}


export const deserializeFxStrokes = parseFxStrokes;


// ── Shared Optical Drawing Primitives ─────────────────────────────────────────


function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  armLength: number,
  waistRatio: number,
  angleRad: number,
  haloColor: Rgb,
  alpha: number,
  eightPoint = false
): void {
  if (armLength < 1.3 || alpha <= 0.02) return;


  // Soft optical bloom via cached radial sprite
  const haloR = armLength * 1.45;
  const haloSprite = getSparkleHaloSprite(haloColor);
  if (haloSprite) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.drawImage(haloSprite, x - haloR, y - haloR, haloR * 2, haloR * 2);
    ctx.restore();
  }


  const drawFourRays = (len: number, waist: number, rot: number, rayAlpha: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(PURE_WHITE, rayAlpha);
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.quadraticCurveTo(waist * 0.28, -waist * 0.28, len, 0);
    ctx.quadraticCurveTo(waist * 0.28, waist * 0.28, 0, len);
    ctx.quadraticCurveTo(-waist * 0.28, waist * 0.28, -len, 0);
    ctx.quadraticCurveTo(-waist * 0.28, -waist * 0.28, 0, -len);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };


  drawFourRays(armLength, armLength * waistRatio, angleRad, alpha);
  if (eightPoint) {
    drawFourRays(
      armLength * 0.58,
      armLength * waistRatio * 0.72,
      angleRad + Math.PI / 4,
      alpha * 0.78
    );
  }


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(PURE_WHITE, Math.min(1, alpha * 1.05));
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.85, armLength * 0.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}


function drawFacetedSequin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  sides: 4 | 6,
  baseColor: Rgb,
  highlightColor: Rgb,
  alpha: number,
  catchFlash: number
): void {
  const sprite = getSequinSprite(sides, baseColor, highlightColor);
  const drawHalf = (r / 17) * 24;


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = 'source-over';


  if (sprite) {
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.drawImage(sprite, -drawHalf, -drawHalf, drawHalf * 2, drawHalf * 2);


    if (catchFlash > 0.06) {
      const flashSprite = getSequinFlashSprite(sides);
      if (flashSprite) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(alpha * catchFlash * 0.85, 0, 1);
        ctx.drawImage(flashSprite, -drawHalf, -drawHalf, drawHalf * 2, drawHalf * 2);
      }
    }
  } else {
    // Non-DOM fallback
    ctx.fillStyle = rgba(baseColor, alpha * 0.94);
    traceSequinPath(ctx, r, sides);
    ctx.fill();
    ctx.strokeStyle = rgba(PURE_WHITE, alpha * (0.45 + catchFlash * 0.5));
    ctx.lineWidth = Math.max(0.55, r * 0.16);
    ctx.stroke();
  }


  ctx.restore();
}


// ── 1. Diamond Glitter (Steady rich foil + asynchronous subtle facet glints) ──


function renderGlitterStroke(
  ctx: CanvasRenderingContext2D,
  stroke: FxStroke,
  phaseRad: number,
  palette: ColorPalette
): void {
  const baseRadius = Math.max(3, stroke.size / 2);
  const bedSprite = getGlitterBedSprite(palette.shimmerColor);
  const buckets = palette.glitterBuckets;
  const bucketCount = buckets.length;


  // 1. Subtle steady metallic shimmer bed (batched under single lighter state)
  if (bedSprite) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let ni = 0; ni < stroke.nodes.length; ni++) {
      const node = stroke.nodes[ni];
      const radius = baseRadius * (0.46 + node.p * 0.62);
      const alpha = clamp(stroke.opacity * (0.76 + node.p * 0.24), 0.2, 1);
      const bedR = radius * 1.05;
      ctx.globalAlpha = alpha;
      ctx.drawImage(bedSprite, node.x - bedR, node.y - bedR, bedR * 2, bedR * 2);
    }
    ctx.restore();
  }


  // 2. 7 faceted sequins per node — steady base, only ~18% glint softly at any instant
  for (let ni = 0; ni < stroke.nodes.length; ni++) {
    const node = stroke.nodes[ni];
    const radius = baseRadius * (0.46 + node.p * 0.62);
    const alpha = clamp(stroke.opacity * (0.76 + node.p * 0.24), 0.2, 1);


    const count = 7;
    for (let i = 0; i < count; i++) {
      const salt = i * 31 + 11;
      const distR = radius * Math.pow(hash(node.s, salt), 0.68) * 1.12;
      const theta = hash(node.s, salt + 1) * Math.PI * 2;
      const fx = node.x + Math.cos(theta) * distR;
      const fy = node.y + Math.sin(theta) * distR;


      const sizeFactor = 0.14 + hash(node.s, salt + 2) * 0.21;
      const seqR = Math.max(1.5, radius * sizeFactor);
      const rot = hash(node.s, salt + 3) * Math.PI;
      const sides: 4 | 6 = hash(node.s, salt + 4) > 0.45 ? 6 : 4;
      const bucketIdx = Math.min(
        bucketCount - 1,
        Math.floor(hash(node.s, salt + 5) * bucketCount)
      );
      const bucket = buckets[bucketIdx];


      // Staggered integer harmonic (1 or 2 cycles per 4s loop) -> 100% seamless loop
      const harmonic = hash(node.s, salt + 6) > 0.5 ? 2 : 1;
      const offset = hash(node.s, salt + 7) * Math.PI * 2;
      const wave = 0.5 + 0.5 * Math.sin(phaseRad * harmonic + offset);
      // High exponent creates crisp, brief, jewel-like glints rather than frantic flashing
      const glint = Math.pow(wave, 11);


      drawFacetedSequin(
        ctx,
        fx,
        fy,
        seqR,
        rot,
        sides,
        bucket.base,
        bucket.hi,
        alpha * (0.76 + hash(node.s, salt + 8) * 0.24),
        glint
      );


      // Needle-sharp white diamond star only when this facet catches the light
      if (glint > 0.24) {
        const starLen = Math.max(3.2, seqR * (1.5 + glint * 2.2));
        drawSparkleStar(
          ctx,
          fx,
          fy,
          starLen,
          0.14,
          rot * 0.35,
          bucket.hi,
          alpha * clamp((glint - 0.2) * 1.25, 0, 0.96),
          false
        );
      }
    }
  }
}


// ── 2. Starlight Sparkles (Delicate breathing 4- & 8-point lens-flare stars) ──


function renderSparklesStroke(
  ctx: CanvasRenderingContext2D,
  stroke: FxStroke,
  phaseRad: number,
  palette: ColorPalette
): void {
  const baseRadius = Math.max(4, stroke.size / 2);
  const halos = palette.sparkleHalos;
  const haloCount = halos.length;


  for (let ni = 0; ni < stroke.nodes.length; ni++) {
    const node = stroke.nodes[ni];
    const radius = baseRadius * (0.48 + node.p * 0.62);
    const alpha = clamp(stroke.opacity * (0.78 + node.p * 0.22), 0.22, 1);


    const offsetX = (hash(node.s, 1) - 0.5) * radius * 0.7;
    const offsetY = (hash(node.s, 2) - 0.5) * radius * 0.7;
    const cx = node.x + offsetX;
    const cy = node.y + offsetY;


    // Gentle breathing respiration (1 cycle per 4s loop)
    const phase = hash(node.s, 3) * Math.PI * 2;
    const breath = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(phaseRad + phase));


    const armLen = radius * (0.58 + hash(node.s, 4) * 0.5) * (0.86 + breath * 0.2);
    const tilt = (hash(node.s, 5) - 0.5) * 0.32;
    const eightPt = hash(node.s, 6) > 0.62;
    const haloIdx = Math.min(haloCount - 1, Math.floor(hash(node.s, 7) * haloCount));
    const haloColor = halos[haloIdx];


    drawSparkleStar(ctx, cx, cy, armLen, 0.16, tilt, haloColor, alpha * breath, eightPt);


    // 2 delicate companion micro-stars with offset breathing phase
    for (let i = 0; i < 2; i++) {
      const salt = 40 + i * 17;
      const distR = radius * (0.62 + hash(node.s, salt) * 0.88);
      const ang = hash(node.s, salt + 1) * Math.PI * 2;
      const subPhase = hash(node.s, salt + 2) * Math.PI * 2;
      const subBreath = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(phaseRad * 2 + subPhase));
      const subArm = armLen * (0.28 + hash(node.s, salt + 3) * 0.24) * (0.8 + subBreath * 0.28);
      drawSparkleStar(
        ctx,
        node.x + Math.cos(ang) * distR,
        node.y + Math.sin(ang) * distR,
        subArm,
        0.18,
        tilt + 0.35,
        haloColor,
        alpha * 0.85 * subBreath,
        false
      );
    }
  }
}


// ── 3. Light Glow (Warm fairy-light filament with calm radial breathing) ──────


function renderGlowStroke(
  ctx: CanvasRenderingContext2D,
  stroke: FxStroke,
  phaseRad: number,
  palette: ColorPalette
): void {
  const nodes = stroke.nodes;
  if (nodes.length === 0) return;


  const baseRadius = Math.max(3, stroke.size / 2);
  const { auraColor, innerCoreColor } = palette;
  const strokePhase = hash(stroke.seed, 9) * Math.PI * 2;
  // Restrained ±10% warm incandescent breathing
  const breath = 0.92 + 0.1 * Math.sin(phaseRad + strokePhase);


  // Outer optical bloom ribbon via cached radial sprite
  const bloomSprite = getGlowBloomSprite(innerCoreColor, auraColor);
  if (bloomSprite) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const r = baseRadius * (0.52 + n.p * 0.56) * breath;
      const outerR = r * 2.15;
      const alpha = clamp(stroke.opacity * (0.72 + n.p * 0.28), 0.18, 1);
      ctx.globalAlpha = alpha;
      ctx.drawImage(bloomSprite, n.x - outerR, n.y - outerR, outerR * 2, outerR * 2);
    }
    ctx.restore();
  }


  // Smooth continuous incandescent core filament
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (nodes.length === 1) {
    const n = nodes[0];
    const coreR = Math.max(1.5, baseRadius * 0.34);
    ctx.fillStyle = rgba(WARM_WHITE, stroke.opacity * 0.9);
    ctx.beginPath();
    ctx.arc(n.x, n.y, coreR, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = rgba(innerCoreColor, stroke.opacity * 0.58);
    ctx.lineWidth = Math.max(2.2, baseRadius * 0.58);
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length; i++) {
      ctx.lineTo(nodes[i].x, nodes[i].y);
    }
    ctx.stroke();


    ctx.strokeStyle = rgba(WARM_WHITE, stroke.opacity * 0.88);
    ctx.lineWidth = Math.max(1.2, baseRadius * 0.28);
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length; i++) {
      ctx.lineTo(nodes[i].x, nodes[i].y);
    }
    ctx.stroke();
  }
  ctx.restore();
}


// ── 4. Candle & Hearth Fire (Organic swaying tongues + hearthlight + embers) ──


function renderFireStroke(
  ctx: CanvasRenderingContext2D,
  stroke: FxStroke,
  phaseRad: number,
  palette: ColorPalette
): void {
  const baseRadius = Math.max(4, stroke.size / 2);
  const { deepFlame, midFlame, brightCore } = palette;


  const haloSprite = getFireHaloSprite(midFlame, deepFlame);
  const outerTongueSprite = getFireTongueSprite(deepFlame, midFlame);
  const midTongueSprite = getFireTongueSprite(midFlame, brightCore);
  const coreTongueSprite = getFireTongueSprite(brightCore, PURE_WHITE);


  const stampTongue = (
    sprite: HTMLCanvasElement | null,
    ox: number,
    oy: number,
    w: number,
    h: number,
    tipBend: number,
    a: number
  ) => {
    if (!sprite || a <= 0.01) return;
    // Sprite geometry: 64x96, base anchor at (32, 72), unit half-width 24, unit height 64
    const scaleX = w / 24;
    const scaleY = h / 64;
    const shearX = -tipBend / Math.max(1, h);


    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = clamp(a, 0, 1);
    // Translate to (ox, oy), apply horizontal sway shear around base, then scale sprite
    ctx.transform(scaleX, 0, shearX * scaleY, scaleY, ox, oy);
    ctx.drawImage(sprite, -32, -72);
    ctx.restore();
  };


  // Continuous glowing hearth ember base ribbon connecting all flame nodes smoothly
  if (stroke.nodes.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(stroke.nodes[0].x, stroke.nodes[0].y);
    for (let i = 1; i < stroke.nodes.length; i++) {
      const prev = stroke.nodes[i - 1];
      const curr = stroke.nodes[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
    }
    const last = stroke.nodes[stroke.nodes.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.strokeStyle = `rgba(${deepFlame.r},${deepFlame.g},${deepFlame.b},${(stroke.opacity * 0.42).toFixed(3)})`;
    ctx.lineWidth = Math.max(6, baseRadius * 1.45);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${midFlame.r},${midFlame.g},${midFlame.b},${(stroke.opacity * 0.55).toFixed(3)})`;
    ctx.lineWidth = Math.max(3, baseRadius * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  for (let ni = 0; ni < stroke.nodes.length; ni++) {
    const node = stroke.nodes[ni];
    // Organic height & width variance so flames lick naturally instead of marching like uniform candles
    const plumeScale = 0.76 + hash(node.s, 7) * 0.68;
    const radius = baseRadius * (0.52 + node.p * 0.54) * plumeScale;
    const alpha = clamp(stroke.opacity * (0.76 + node.p * 0.24), 0.22, 1);
    const p1 = hash(node.s, 1) * Math.PI * 2;
    const p2 = hash(node.s, 2) * Math.PI * 2;


    // Gentle multi-harmonic candle draft sway (seamless over 4s loop)
    const sway =
      Math.sin(phaseRad * 2 + p1) * 0.11 +
      Math.sin(phaseRad * 3 + p2) * 0.055;
    const heightBreath =
      1.0 +
      Math.sin(phaseRad * 2 + p2) * 0.08 +
      Math.cos(phaseRad * 4 + p1) * 0.035;
    const haloBreath = 0.92 + 0.08 * Math.sin(phaseRad * 2 + p1);


    // 1. Soft breathing hearthlight halo via cached radial sprite
    if (haloSprite) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      const haloR = radius * 2.15 * haloBreath;
      ctx.drawImage(
        haloSprite,
        node.x - haloR,
        node.y - radius * 0.25 - haloR,
        haloR * 2,
        haloR * 2
      );
      ctx.restore();
    }


    // 2. Sculpted organic swaying flame tongues (cached sprites + shear sway)
    const flameH = radius * (1.35 + hash(node.s, 4) * 0.45) * heightBreath;
    const flameW = radius * (0.58 + hash(node.s, 5) * 0.2);
    const tipBend = flameW * sway * 3.1;


    // Outer deep amber flame
    stampTongue(
      outerTongueSprite,
      node.x,
      node.y + radius * 0.12,
      flameW * 1.08,
      flameH,
      tipBend,
      alpha * 0.8
    );
    // Warm golden mid flame
    stampTongue(
      midTongueSprite,
      node.x + tipBend * 0.14,
      node.y + radius * 0.14,
      flameW * 0.74,
      flameH * 0.78,
      tipBend * 0.85,
      alpha * 0.88
    );
    // Luminous ivory-gold heart
    stampTongue(
      coreTongueSprite,
      node.x + tipBend * 0.18,
      node.y + radius * 0.16,
      flameW * 0.38,
      flameH * 0.46,
      tipBend * 0.45,
      alpha * 0.95
    );


    // 3. Sparse delicate rising embers (only on ~38% of nodes so it feels refined, not noisy)
    if (hash(node.s, 12) > 0.62) {
      const cycleOffset = hash(node.s, 13);
      const tNorm = ((phaseRad / (Math.PI * 2)) + cycleOffset) % 1;
      // Smooth bell alpha: fades in gently above flame, drifts upward, fades out cleanly
      const emberAlpha = Math.sin(tNorm * Math.PI) * alpha * 0.82;
      const ex =
        node.x +
        (hash(node.s, 14) - 0.5) * radius * 0.9 +
        Math.sin(tNorm * Math.PI * 2 + p1) * radius * 0.26;
      const ey = node.y - radius * 0.55 - tNorm * radius * 1.95;
      const er = Math.max(0.85, radius * (0.065 + (1 - tNorm) * 0.045));


      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(brightCore, emberAlpha);
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}


// ── 5. Water Ripples & Sheen (Continuous translucent liquid surface + drifting sunlit waves) ─


function renderWaterStroke(
  ctx: CanvasRenderingContext2D,
  stroke: FxStroke,
  phaseRad: number,
  palette: ColorPalette
): void {
  const nodes = stroke.nodes;
  if (nodes.length === 0) return;


  const baseRadius = Math.max(4, stroke.size / 2);
  const strokeAlpha = clamp(stroke.opacity, 0.16, 1);
  const { waterBody, deepTrough, midCurrent, sunlitCrest } = palette;


  const traceSmoothWaterPath = () => {
    ctx.beginPath();
    if (nodes.length === 1) {
      ctx.arc(nodes[0].x, nodes[0].y, baseRadius * 0.85, 0, Math.PI * 2);
      return;
    }
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length - 1; i++) {
      const mx = (nodes[i].x + nodes[i + 1].x) * 0.5;
      const my = (nodes[i].y + nodes[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, mx, my);
    }
    const last = nodes[nodes.length - 1];
    ctx.lineTo(last.x, last.y);
  };


  // 1. Continuous translucent liquid glaze (reads as unified water surface, never isolated dots)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'source-over';
  if (nodes.length === 1) {
    const n = nodes[0];
    const r = baseRadius * (0.95 + n.p * 0.25);
    const poolSprite = getWaterPoolSprite(midCurrent, waterBody);
    if (poolSprite) {
      const rx = r * 1.15;
      const ry = r * 0.78;
      ctx.globalAlpha = strokeAlpha;
      ctx.drawImage(poolSprite, n.x - rx, n.y - ry, rx * 2, ry * 2);
    } else {
      ctx.fillStyle = rgba(waterBody, strokeAlpha * 0.28);
      ctx.beginPath();
      ctx.ellipse(n.x, n.y, r * 1.15, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    traceSmoothWaterPath();
    ctx.strokeStyle = rgba(waterBody, strokeAlpha * 0.26);
    ctx.lineWidth = stroke.size * 1.02;
    ctx.stroke();


    // Soft deeper translucent core current
    traceSmoothWaterPath();
    ctx.strokeStyle = rgba(midCurrent, strokeAlpha * 0.16);
    ctx.lineWidth = stroke.size * 0.62;
    ctx.stroke();
  }
  ctx.restore();


  // 2. Flowing animated liquid ripple bands (paired cool wave troughs + drifting sunlit crests)
  const crestSprite = getWaterCrestSprite(sunlitCrest);
  const waveStride = 3;
  for (let ni = 0; ni < nodes.length; ni += waveStride) {
    const node = nodes[ni];
    const r = baseRadius * (0.58 + node.p * 0.48);
    const a = strokeAlpha * (0.72 + node.p * 0.28);
    const seed = node.s;
    const wavePhase = hash(seed, 1) * Math.PI * 2;
    const gentleTilt = (hash(seed, 2) - 0.5) * 0.16; // Horizontal water-plane bias


    // Draw 2 staggered horizontal wave ribbons per sample band
    for (let b = 0; b < 2; b++) {
      const salt = b * 17 + 5;
      const laneOffsetY = (b === 0 ? -0.28 : 0.28) * r + (hash(seed, salt) - 0.5) * r * 0.26;
      const laneOffsetX = (hash(seed, salt + 1) - 0.5) * r * 0.45;
      const drift = Math.sin(phaseRad + wavePhase + b * 2.1) * r * 0.36;
      const waveLen = r * (0.9 + hash(seed, salt + 2) * 0.65);
      const waveAmp = Math.max(1.1, r * 0.11);
      const shimmer = 0.58 + 0.42 * Math.sin(phaseRad + wavePhase * 1.4 + b * 1.7);


      const cx = node.x + laneOffsetX + drift;
      const cy = node.y + laneOffsetY;


      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(gentleTilt);
      ctx.lineCap = 'round';


      // Cool underside trough shadow (gives instant 3D liquid surface read even when zoomed out)
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba(deepTrough, a * 0.24 * (0.75 + 0.25 * shimmer));
      ctx.lineWidth = Math.max(1.3, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(-waveLen * 0.55, waveAmp * 0.9);
      ctx.bezierCurveTo(
        -waveLen * 0.18,
        waveAmp * 1.55,
        waveLen * 0.18,
        waveAmp * 0.15,
        waveLen * 0.55,
        waveAmp * 0.85
      );
      ctx.stroke();


      // Translucent luminous sunlit wave crest gliding along the ripple via cached sprite
      if (crestSprite) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(a * shimmer, 0, 1);
        const drawW = waveLen * 1.32;
        const drawH = Math.max(4.5, waveAmp * 3.6);
        ctx.drawImage(crestSprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      }


      ctx.restore();
    }
  }


  // 3. Subtle expanding elliptical pond ripples (calm liquid rings, never glitter or stickers)
  const ringStride = Math.max(4, Math.round(nodes.length / 4));
  const tNorm = phaseRad / (Math.PI * 2);
  for (let ni = 0; ni < nodes.length; ni += ringStride) {
    const node = nodes[ni];
    const r = baseRadius * (0.72 + node.p * 0.35);
    const cycleOffset = hash(node.s, 41);
    const progress = (tNorm + cycleOffset) % 1; // 0 -> 1 seamlessly over 4s loop
    const ringAlpha = Math.sin(progress * Math.PI) * strokeAlpha * 0.44;
    if (ringAlpha <= 0.02) continue;


    const rx = r * (0.28 + progress * 0.82);
    const ry = rx * 0.36; // Perspective water-surface oval


    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = rgba(deepTrough, ringAlpha * 0.42);
    ctx.lineWidth = Math.max(0.9, r * 0.065 * (1 - progress * 0.45));
    ctx.beginPath();
    ctx.ellipse(0, 1.0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();


    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(sunlitCrest, ringAlpha * 0.88);
    ctx.lineWidth = Math.max(0.85, r * 0.06 * (1 - progress * 0.4));
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}


// ── 6. Fluttering Butterflies (Graceful slow wing fold + whisper hover) ───────


function renderButterfliesStroke(
  ctx: CanvasRenderingContext2D,
  stroke: FxStroke,
  phaseRad: number,
  palette: ColorPalette
): void {
  const baseRadius = Math.max(8, stroke.size / 2);
  const buckets = palette.butterflyBuckets;
  const bucketCount = buckets.length;


  for (let ni = 0; ni < stroke.nodes.length; ni++) {
    const node = stroke.nodes[ni];
    const radius = baseRadius * (0.55 + node.p * 0.52);
    const alpha = clamp(stroke.opacity * (0.8 + node.p * 0.2), 0.3, 1);


    const phase = hash(node.s, 1) * Math.PI * 2;
    const flapFreq = hash(node.s, 2) > 0.5 ? 2 : 3; // 2–3 calm wingbeats per 4 seconds
    // Smooth 3D wing foreshortening (never flattens to 0 or snaps sharply)
    const wingSpread = 0.38 + 0.62 * Math.abs(Math.cos(phaseRad * flapFreq * 0.5 + phase));
    // Gentle 1.5px whisper hover along body axis
    const hoverY = Math.sin(phaseRad + phase) * 2.2;
    const hoverX = Math.cos(phaseRad + phase * 0.7) * 1.1;


    const tilt = (hash(node.s, 3) - 0.5) * 0.75 + Math.sin(phaseRad + phase) * 0.05;
    const bucketIdx = Math.min(
      bucketCount - 1,
      Math.floor(hash(node.s, 4) * bucketCount)
    );
    const { wingColor, wingTip, wingCore } = buckets[bucketIdx];


    const bx = node.x + hoverX;
    const by = node.y + hoverY;


    // Soft fairy glow behind butterfly via cached radial sprite
    const glowSprite = getButterflyGlowSprite(wingCore, wingColor);
    if (glowSprite) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      const glowR = radius * 1.4;
      ctx.drawImage(glowSprite, bx - glowR, by - glowR, glowR * 2, glowR * 2);
      ctx.restore();
    }


    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tilt);


    // Mirrored left & right wings from a single pre-baked wing sprite (unit radius = 42, spine at x=8, y=48)
    const wingSprite = getButterflyWingSprite(wingColor, wingTip, wingCore);
    if (wingSprite) {
      const wingScale = radius / 42;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = alpha;


      // Left wing
      ctx.save();
      ctx.scale(-wingSpread * wingScale, wingScale);
      ctx.drawImage(wingSprite, -8, -48);
      ctx.restore();


      // Right wing
      ctx.save();
      ctx.scale(wingSpread * wingScale, wingScale);
      ctx.drawImage(wingSprite, -8, -48);
      ctx.restore();
    }


    // Delicate body & curved antennae
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgba(WARM_WHITE, alpha * 0.94);
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.04, Math.max(1.0, radius * 0.06), radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();


    ctx.strokeStyle = rgba(WARM_WHITE, alpha * 0.84);
    ctx.lineWidth = Math.max(0.65, radius * 0.032);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.03, -radius * 0.26);
    ctx.quadraticCurveTo(-radius * 0.16, -radius * 0.54, -radius * 0.28, -radius * 0.58);
    ctx.moveTo(radius * 0.03, -radius * 0.26);
    ctx.quadraticCurveTo(radius * 0.16, -radius * 0.54, radius * 0.28, -radius * 0.58);
    ctx.stroke();


    ctx.restore();
  }
}


/**
 * Renders the complete Animated Light FX vector layer for a given timestamp `timeSec`.
 * Uses exact periodic harmonics over ANIMATED_FX_LOOP_SECONDS (4.0s) so live preview
 * and exported looping videos repeat seamlessly with zero jump.
 */
export function renderAnimatedFxLayer(
  ctx: CanvasRenderingContext2D,
  strokes: FxStroke[],
  timeSec: number,
  scale = 1
): void {
  if (!strokes || strokes.length === 0) return;


  const tNorm =
    (((timeSec % ANIMATED_FX_LOOP_SECONDS) + ANIMATED_FX_LOOP_SECONDS) %
      ANIMATED_FX_LOOP_SECONDS) /
    ANIMATED_FX_LOOP_SECONDS;
  const phaseRad = tNorm * Math.PI * 2;


  ctx.save();
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }


  for (let i = 0; i < strokes.length; i++) {
    const stroke = strokes[i];
    if (!stroke.nodes || stroke.nodes.length === 0) continue;
    const palette = getStrokePalette(stroke);


    switch (stroke.type) {
      case 'glitter':
        renderGlitterStroke(ctx, stroke, phaseRad, palette);
        break;
      case 'sparkles':
        renderSparklesStroke(ctx, stroke, phaseRad, palette);
        break;
      case 'glow':
        renderGlowStroke(ctx, stroke, phaseRad, palette);
        break;
      case 'fire':
        renderFireStroke(ctx, stroke, phaseRad, palette);
        break;
      case 'water':
        renderWaterStroke(ctx, stroke, phaseRad, palette);
        break;
      case 'butterflies':
        renderButterfliesStroke(ctx, stroke, phaseRad, palette);
        break;
      default:
        if (isExtraAnimatedFxType(stroke.type)) {
          renderExtraAnimatedFxStroke(ctx, stroke as ExtraFxStroke, phaseRad);
        }
        break;
    }
  }


  ctx.restore();
}