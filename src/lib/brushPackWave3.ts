import { dabSurface } from './dabSurface';
import { BrushSettings, Wave3BrushType } from '../types';

export interface Wave3BrushPoint {
  x: number;
  y: number;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
}

export interface Wave3BrushState {
  residualDist: number;
  stampIndex: number;
  arcLength: number;
  smoothAngle: number;
  hasSmoothAngle: boolean;
  seed: number;
}

export function createWave3BrushState(): Wave3BrushState {
  return {
    residualDist: 0,
    stampIndex: 0,
    arcLength: 0,
    smoothAngle: 0,
    hasSmoothAngle: false,
    seed: Math.random() * 10000,
  };
}

export function resetWave3BrushState(state: Wave3BrushState): void {
  state.residualDist = 0;
  state.stampIndex = 0;
  state.arcLength = 0;
  state.hasSmoothAngle = false;
  state.seed = Math.random() * 10000;
}

const WAVE3_SET = new Set<string>([
  'wetbloom',
  'porcelainblush',
  'hairstrands',
  'cableknit',
  'waxseal',
  'goldemboss',
  'mistletoe',
  'eucalyptus',
  'frostedglass',
  'tinsel',
  'sugarfrost',
  'candlelight',
]);

export function isWave3Brush(type: string): type is Wave3BrushType {
  return WAVE3_SET.has(type);
}

// ─── COLOR & NOISE HELPERS (ZERO SHADOWBLUR, 60FPS SAFE) ────────────────────

interface RGB {
  r: number;
  g: number;
  b: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

function rgbaStr(c: RGB, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${clamp(a, 0, 1).toFixed(3)})`;
}

function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// Pre-baked soft radial sprite cache (zero per-dab gradient allocation!)
const SOFT_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
function getSoftGaussianSprite(c: RGB, innerAlpha = 0.85, edgeRing = -1): HTMLCanvasElement {
  const key = `${c.r},${c.g},${c.b},${innerAlpha.toFixed(2)},${edgeRing.toFixed(2)}`;
  const cached = SOFT_SPRITE_CACHE.get(key);
  if (cached) return cached;
  if (SOFT_SPRITE_CACHE.size > 96) {
    const firstKey = SOFT_SPRITE_CACHE.keys().next().value;
    if (firstKey) SOFT_SPRITE_CACHE.delete(firstKey);
  }
  const size = 96;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    if (edgeRing >= 0) {
      // Authentic watercolor edge-pooling profile: soft wash center, richer wet rim, feathered falloff
      grad.addColorStop(0, rgbaStr(c, innerAlpha * 0.58));
      grad.addColorStop(0.58, rgbaStr(c, innerAlpha * 0.66));
      grad.addColorStop(0.84, rgbaStr(mixRgb(c, { r: 30, g: 24, b: 22 }, 0.22 * edgeRing), Math.min(1, innerAlpha * (0.36 + edgeRing * 0.607))));
      grad.addColorStop(0.94, rgbaStr(c, innerAlpha * 0.22));
      grad.addColorStop(1, rgbaStr(c, 0));
    } else {
      grad.addColorStop(0, rgbaStr(c, innerAlpha));
      grad.addColorStop(0.35, rgbaStr(c, innerAlpha * 0.68));
      grad.addColorStop(0.7, rgbaStr(c, innerAlpha * 0.22));
      grad.addColorStop(1, rgbaStr(c, 0));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  SOFT_SPRITE_CACHE.set(key, canvas);
  return canvas;
}

// Reusable tiny scratch canvas for feathered cross-section brushes (waxseal)


function getSpacing(type: Wave3BrushType, radius: number): number {
  switch (type) {
    case 'wetbloom':
      return Math.max(2.2, radius * 0.3);
    case 'porcelainblush':
      return Math.max(1.8, radius * 0.22);
    case 'hairstrands':
      return Math.max(1.5, radius * 0.18);
    case 'cableknit':
      return Math.max(4.5, radius * 0.62);
    case 'waxseal':
      return Math.max(1.4, radius * 0.15);
    case 'goldemboss':
      return Math.max(1.2, radius * 0.14);
    case 'mistletoe':
      return Math.max(7, radius * 0.92);
    case 'eucalyptus':
      return Math.max(6.5, radius * 0.85);
    case 'frostedglass':
      return Math.max(4, radius * 0.45);
    case 'tinsel':
      return Math.max(2.4, radius * 0.28);
    case 'sugarfrost':
      return Math.max(3.5, radius * 0.44);
    case 'candlelight':
      return Math.max(2.6, radius * 0.32);
  }
}

// ─── INDIVIDUAL WAVE 3 STAMP RENDERERS ──────────────────────────────────────

function stampWetBloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number,
  bloomAmount: number
): void {
  const sprite = getSoftGaussianSprite(rgb, 0.72, bloomAmount / 50);
  const jitterX = (hash1(seed + idx * 3.1) - 0.5) * r * 0.24;
  const jitterY = (hash1(seed + idx * 5.7) - 0.5) * r * 0.24;
  const rx = r * (0.95 + hash1(seed + idx * 7.3) * 0.35);
  const ry = r * (0.85 + hash1(seed + idx * 9.1) * 0.32);
  const rot = hash1(seed + idx * 11.3) * Math.PI;

  ctx.save();
  ctx.translate(x + jitterX, y + jitterY);
  ctx.rotate(rot);
  ctx.globalAlpha = clamp(alpha * 0.28, 0.04, 0.48);
  ctx.drawImage(sprite, -rx, -ry, rx * 2, ry * 2);

  // Delicate cotton-paper granulation speckles inside wet wash
  const grainDark = mixRgb(rgb, { r: 28, g: 22, b: 18 }, 0.32);
  ctx.fillStyle = rgbaStr(grainDark, alpha * 0.16);
  const dots = Math.min(8, Math.max(3, Math.floor(r * 0.3)));
  for (let i = 0; i < dots; i++) {
    const a = hash1(seed + idx * 17 + i * 3.7) * Math.PI * 2;
    const d = Math.sqrt(hash1(seed + idx * 23 + i * 5.1)) * r * 0.82;
    const gx = Math.cos(a) * d;
    const gy = Math.sin(a) * d;
    if (smoothNoise2D((x + gx) * 0.14, (y + gy) * 0.14) > 0.52) {
      ctx.beginPath();
      ctx.arc(gx, gy, Math.max(0.7, r * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function stampPorcelainBlush(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  pressure: number,
  rgb: RGB,
  alpha: number
): void {
  // Subtle warm subsurface shift at lighter pressures for natural skin & rosy cheeks
  const warmPeach: RGB = { r: 255, g: 208, b: 192 };
  const deepRose = mixRgb(rgb, { r: 165, g: 62, b: 78 }, 0.2);
  const tint = pressure < 0.55 ? mixRgb(rgb, warmPeach, (0.55 - pressure) * 0.35) : mixRgb(rgb, deepRose, (pressure - 0.55) * 0.32);
  const sprite = getSoftGaussianSprite(tint, 0.62);
  const rad = r * 1.45;
  ctx.save();
  ctx.globalAlpha = clamp(alpha * (0.1 + pressure * 0.14), 0.03, 0.28);
  ctx.drawImage(sprite, x - rad, y - rad, rad * 2, rad * 2);
  ctx.restore();
}

function stampHairStrands(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  arcLength: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number
): void {
  const darkTone = mixRgb(rgb, { r: 18, g: 12, b: 10 }, 0.38);
  const midTone = rgb;
  const sheenTone = mixRgb(rgb, { r: 255, g: 248, b: 238 }, 0.58);
  // Anisotropic glossy hair highlight band modulated smoothly by arcLength
  const sheenWave = Math.pow(Math.max(0, Math.sin(arcLength * 0.045 + seed * 0.1)), 3);
  const strandCount = clamp(Math.round(r * 0.45), 5, 11);
  const halfLen = Math.max(4, r * 0.55);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';

  for (let i = 0; i < strandCount; i++) {
    const t = strandCount === 1 ? 0 : (i / (strandCount - 1)) * 2 - 1;
    const laneJitter = (hash1(seed + i * 19.3) - 0.5) * 0.18;
    const offsetY = (t + laneJitter) * r * 0.86;
    const curveWobble = Math.sin(arcLength * 0.06 + i * 1.3) * r * 0.08;
    const isDark = i % 3 === 0;
    const isHighlight = i % 3 === 1 && sheenWave > 0.25;

    ctx.strokeStyle = isHighlight
      ? rgbaStr(sheenTone, alpha * (0.28 + sheenWave * 0.45))
      : rgbaStr(isDark ? darkTone : midTone, alpha * (0.48 + (1 - Math.abs(t)) * 0.38));
    ctx.lineWidth = Math.max(0.7, r * (0.075 + (1 - Math.abs(t)) * 0.055));

    ctx.beginPath();
    ctx.moveTo(-halfLen, offsetY - curveWobble);
    ctx.quadraticCurveTo(0, offsetY + curveWobble, halfLen, offsetY - curveWobble * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function stampCableKnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  rgb: RGB,
  alpha: number,
  idx: number
): void {
  const shadow = mixRgb(rgb, { r: 22, g: 18, b: 16 }, 0.48);
  const yarnHi = mixRgb(rgb, { r: 255, g: 248, b: 238 }, 0.42);
  const flip = idx % 2 === 0 ? 1 : -1;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';

  // Soft knit backing band
  ctx.fillStyle = rgbaStr(shadow, alpha * 0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.58, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twisted S-rope strand #1 (under-strand)
  ctx.strokeStyle = rgbaStr(shadow, alpha * 0.72);
  ctx.lineWidth = Math.max(2, r * 0.38);
  ctx.beginPath();
  ctx.moveTo(-r * 0.48, -flip * r * 0.52);
  ctx.bezierCurveTo(-r * 0.1, -flip * r * 0.55, r * 0.1, flip * r * 0.55, r * 0.48, flip * r * 0.52);
  ctx.stroke();

  // Twisted S-rope strand #2 (over-strand main yarn)
  ctx.strokeStyle = rgbaStr(rgb, alpha * 0.94);
  ctx.lineWidth = Math.max(2, r * 0.34);
  ctx.beginPath();
  ctx.moveTo(-r * 0.48, flip * r * 0.52);
  ctx.bezierCurveTo(-r * 0.12, flip * r * 0.52, r * 0.12, -flip * r * 0.52, r * 0.48, -flip * r * 0.52);
  ctx.stroke();

  // Raised 3-ply wool highlight thread
  ctx.strokeStyle = rgbaStr(yarnHi, alpha * 0.65);
  ctx.lineWidth = Math.max(0.9, r * 0.11);
  ctx.beginPath();
  ctx.moveTo(-r * 0.36, flip * r * 0.42);
  ctx.bezierCurveTo(-r * 0.08, flip * r * 0.36, r * 0.08, -flip * r * 0.36, r * 0.36, -flip * r * 0.42);
  ctx.stroke();

  // Side purl ribs
  ctx.fillStyle = rgbaStr(rgb, alpha * 0.7);
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.74, r * 0.24, r * 0.11, 0, 0, Math.PI * 2);
  ctx.ellipse(0, r * 0.74, r * 0.24, r * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function stampWaxSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number
): void {
  // Feathered 3D poured-wax cross-section (mirrors chrome's seamless technique)
  const pad = Math.ceil(r * 2.4);
  const sc = dabSurface(pad);
  if (!sc) return;
  const sctx = sc.ctx;
  const cx = pad / 2;
  const cy = pad / 2;

  const deepRim = mixRgb(rgb, { r: 22, g: 10, b: 12 }, 0.5);
  const brightCrest = mixRgb(rgb, { r: 255, g: 238, b: 226 }, 0.48);
  const specWhite = mixRgb(rgb, { r: 255, g: 252, b: 248 }, 0.84);

  // Lock light normal to upper-left regardless of stroke direction
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const flip = nx * -0.7 + ny * -0.7 < 0 ? -1 : 1;
  const px = nx * flip * r;
  const py = ny * flip * r;

  sctx.save();
  const grad = sctx.createLinearGradient(cx - px, cy - py, cx + px, cy + py);
  grad.addColorStop(0, rgbaStr(deepRim, 1));
  grad.addColorStop(0.18, rgbaStr(rgb, 1));
  grad.addColorStop(0.55, rgbaStr(brightCrest, 1));
  grad.addColorStop(0.72, rgbaStr(specWhite, 1));
  grad.addColorStop(0.86, rgbaStr(rgb, 1));
  grad.addColorStop(1, rgbaStr(deepRim, 1));

  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, pad, pad);

  // Subtle metallic mica flecks inside wax
  if (idx % 3 === 0) {
    const mx = cx + (hash1(seed + idx * 7.1) - 0.5) * r * 1.1;
    const my = cy + (hash1(seed + idx * 13.7) - 0.5) * r * 1.1;
    sctx.fillStyle = rgbaStr({ r: 255, g: 242, b: 204 }, 0.55);
    sctx.beginPath();
    sctx.arc(mx, my, Math.max(0.8, r * 0.08), 0, Math.PI * 2);
    sctx.fill();
  }

  // Feathered radial mask
  sctx.globalCompositeOperation = 'destination-in';
  const mask = sctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.82, 'rgba(0,0,0,0.88)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = mask;
  sctx.fillRect(0, 0, pad, pad);
  sctx.restore();

  ctx.save();
  ctx.globalAlpha = clamp(alpha * 0.92, 0.1, 1);
  ctx.drawImage(sc.canvas, 0, 0, pad, pad, x - cx, y - cy, pad, pad);
  ctx.restore();
}

function stampGoldEmboss(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number
): void {
  // World-space gilded foil shimmer + 1px embossed bevel shadow
  const shimmer = 0.5 + 0.5 * Math.sin(x * 0.035 + y * 0.025);
  const goldBase = mixRgb(rgb, { r: 218, g: 174, b: 78 }, 0.35);
  const champagne = mixRgb(goldBase, { r: 255, g: 248, b: 220 }, 0.58 * shimmer);
  const umberShadow = mixRgb(goldBase, { r: 58, g: 38, b: 14 }, 0.65);

  const nibW = r * 1.15;
  const nibH = Math.max(1.4, r * 0.26);
  const italicAngle = (-38 * Math.PI) / 180;

  ctx.save();
  // 1px embossed drop-bevel
  ctx.translate(x + 1.1, y + 1.4);
  ctx.rotate(italicAngle);
  ctx.fillStyle = rgbaStr(umberShadow, alpha * 0.48);
  ctx.beginPath();
  ctx.ellipse(0, 0, nibW, nibH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main gilded italic stroke
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(italicAngle);
  ctx.fillStyle = rgbaStr(champagne, alpha * 0.96);
  ctx.beginPath();
  ctx.ellipse(0, 0, nibW, nibH, 0, 0, Math.PI * 2);
  ctx.fill();

  // Occasional pinpoint foil glint
  if (idx % 9 === 0 && shimmer > 0.72) {
    ctx.fillStyle = `rgba(255,253,242,${(alpha * 0.85).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc((hash1(seed + idx) - 0.5) * nibW * 0.6, 0, Math.max(0.8, r * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function stampMistletoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number
): void {
  const sageLeaf = mixRgb(rgb, { r: 92, g: 132, b: 96 }, 0.42);
  const leafDark = mixRgb(sageLeaf, { r: 34, g: 58, b: 40 }, 0.38);
  const leafVein = mixRgb(sageLeaf, { r: 224, g: 240, b: 218 }, 0.45);
  const berryShadow: RGB = { r: 120, g: 146, b: 134 };
  const berryPearl: RGB = { r: 248, g: 250, b: 246 };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Slender stem segment
  ctx.strokeStyle = rgbaStr(leafDark, alpha * 0.82);
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, 0);
  ctx.lineTo(r * 0.55, 0);
  ctx.stroke();

  // Paired obovate mistletoe leaves
  for (const side of [-1, 1]) {
    const spread = (0.58 + (hash1(seed + idx * 5 + side) - 0.5) * 0.2) * side;
    ctx.save();
    ctx.rotate(spread);
    ctx.fillStyle = rgbaStr(sageLeaf, alpha * 0.9);
    ctx.strokeStyle = rgbaStr(leafDark, alpha * 0.55);
    ctx.lineWidth = Math.max(0.7, r * 0.06);
    ctx.beginPath();
    ctx.ellipse(r * 0.46, side * r * 0.16, r * 0.52, r * 0.22, side * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft center vein
    ctx.strokeStyle = rgbaStr(leafVein, alpha * 0.5);
    ctx.beginPath();
    ctx.moveTo(r * 0.1, side * r * 0.08);
    ctx.lineTo(r * 0.78, side * r * 0.22);
    ctx.stroke();
    ctx.restore();
  }

  // Cluster of 2–3 pearlescent white berries (with cool-sage underside rim so they pop on cream paper!)
  const berryCount = idx % 2 === 0 ? 3 : 2;
  for (let b = 0; b < berryCount; b++) {
    const bx = (b - 0.5) * r * 0.24;
    const by = (b % 2 === 0 ? -1 : 1) * r * 0.16;
    const br = Math.max(1.8, r * 0.18);
    ctx.fillStyle = rgbaStr(berryShadow, alpha * 0.55);
    ctx.beginPath();
    ctx.arc(bx + 0.6, by + 0.8, br * 1.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgbaStr(berryPearl, alpha * 0.96);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.9).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function stampEucalyptus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number
): void {
  // Silvery-sage frosted coin leaves
  const silverBase = mixRgb(rgb, { r: 126, g: 162, b: 152 }, 0.45);
  const frostyDust = mixRgb(silverBase, { r: 226, g: 238, b: 234 }, 0.42);
  const stemWood = mixRgb(silverBase, { r: 78, g: 64, b: 56 }, 0.58);
  const side = idx % 2 === 0 ? 1 : -1;
  const coinR = r * (0.44 + hash1(seed + idx * 4.3) * 0.18);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Woody curved stem
  ctx.strokeStyle = rgbaStr(stemWood, alpha * 0.78);
  ctx.lineWidth = Math.max(1.2, r * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, 0);
  ctx.quadraticCurveTo(0, side * r * 0.08, r * 0.52, 0);
  ctx.stroke();

  // Alternating silver-dollar coin leaf
  const lx = (hash1(seed + idx * 8.1) - 0.5) * r * 0.18;
  const ly = side * (coinR * 0.92 + r * 0.08);
  ctx.fillStyle = rgbaStr(silverBase, alpha * 0.88);
  ctx.strokeStyle = rgbaStr(frostyDust, alpha * 0.75);
  ctx.lineWidth = Math.max(0.8, r * 0.07);
  ctx.beginPath();
  ctx.ellipse(lx, ly, coinR * 1.06, coinR * 0.94, side * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = rgbaStr(stemWood, alpha * .54);
  ctx.lineWidth = Math.max(.5, coinR*.09);
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.quadraticCurveTo(lx-coinR*.23,ly,lx+coinR*.22,ly+side*coinR*.76);
  ctx.stroke();
  // Soft powdery inner highlight
  ctx.fillStyle = rgbaStr(frostyDust, alpha * 0.34);
  ctx.beginPath();
  ctx.ellipse(lx - coinR * 0.15, ly - coinR * 0.15, coinR * 0.55, coinR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function stampFrostedGlass(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  baseRadius: number,
  rgb: RGB,
  alpha: number
): void {
  // World-space locked crystalline ice facets (pressure scales footprint, never tile pitch)
  const cell = Math.max(5, Math.round(baseRadius * 0.42));
  const minCx = Math.floor((x - r) / cell);
  const maxCx = Math.floor((x + r) / cell);
  const minCy = Math.floor((y - r) / cell);
  const maxCy = Math.floor((y + r) / cell);

  const iceTint = mixRgb(rgb, { r: 205, g: 230, b: 245 }, 0.55);
  const slateRim: RGB = { r: 86, g: 118, b: 142 };

  ctx.save();
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const px = (cx + 0.25 + hash2(cx, cy) * 0.5) * cell;
      const py = (cy + 0.25 + hash2(cx + 19, cy + 7) * 0.5) * cell;
      const dist = Math.hypot(px - x, py - y);
      if (dist > r) continue;
      const falloff = 1 - dist / r;
      const facetR = cell * (0.42 + hash2(cx + 3, cy + 11) * 0.22);
      const bright = hash2(cx + 31, cy + 5) > 0.52;

      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + hash2(cx, cy) * 0.4;
        const vx = px + Math.cos(a) * facetR;
        const vy = py + Math.sin(a) * facetR;
        if (k === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();

      const frost = hash2(cx+15,cy+12);
      if(frost>.58){
        ctx.strokeStyle=rgbaStr(iceTint, alpha*.55*falloff);
        ctx.lineWidth=.7;
        ctx.beginPath();
        for(let branch=0;branch<6;branch++){
          const angle=branch*Math.PI/3+frost;
          ctx.moveTo(px,py);
          ctx.lineTo(px+Math.cos(angle)*facetR*1.7,py+Math.sin(angle)*facetR*1.7);
        }
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = bright
        ? rgbaStr(mixRgb(iceTint, { r: 255, g: 255, b: 255 }, 0.45), alpha * 0.24 * falloff)
        : rgbaStr(iceTint, alpha * 0.2 * falloff);
      ctx.fill();

      // Subtle cool slate rim so frosted glass reads cleanly on unpainted cream paper
      ctx.strokeStyle = rgbaStr(slateRim, alpha * 0.22 * falloff);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function stampTinsel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number
): void {
  const coreDark = mixRgb(rgb, { r: 24, g: 22, b: 26 }, 0.55);
  const brightFoil = mixRgb(rgb, { r: 255, g: 252, b: 244 }, 0.55);
  const needles = clamp(Math.round(r * 0.6), 7, 15);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';

  // Twisted metallic core spine
  ctx.strokeStyle = rgbaStr(coreDark, alpha * 0.72);
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.beginPath();
  ctx.moveTo(-r * 0.25, 0);
  ctx.lineTo(r * 0.25, 0);
  ctx.stroke();

  // Radiating foil strips
  for (let i = 0; i < needles; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const sweep = side * (0.72 + hash1(seed + idx * 13 + i * 3.1) * 0.85);
    const len = r * (0.55 + hash1(seed + idx * 7 + i * 5.7) * 0.58);
    const isSpec = i % 3 === 0;
    const isMid = i % 3 === 1;
    ctx.strokeStyle = isSpec
      ? `rgba(255,253,246,${(alpha * 0.92).toFixed(2)})`
      : rgbaStr(isMid ? brightFoil : rgb, alpha * 0.84);
    ctx.lineWidth = isSpec ? Math.max(0.8, r * 0.06) : Math.max(1, r * 0.085);
    ctx.beginPath();
    ctx.moveTo((hash1(seed + i * 2.3) - 0.5) * r * 0.25, 0);
    ctx.lineTo(Math.cos(sweep) * len, Math.sin(sweep) * len);
    ctx.stroke();
  }
  ctx.restore();
}

function stampSugarFrost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number
): void {
  // Coarse sparkling bakery sugar crystals with warm underside shadow so they pop on cream & cocoa alike
  const count = clamp(Math.round(r * 0.35), 4, 10);
  const warmShadow: RGB = { r: 138, g: 118, b: 98 };
  const crystalTint = mixRgb(rgb, { r: 255, g: 252, b: 248 }, 0.78);

  ctx.save();
  for (let i = 0; i < count; i++) {
    const a = hash1(seed + idx * 11 + i * 4.7) * Math.PI * 2;
    const d = Math.sqrt(hash1(seed + idx * 19 + i * 6.3)) * r * 0.95;
    const gx = x + Math.cos(a) * d;
    const gy = y + Math.sin(a) * d;
    const sz = Math.max(1.4, Math.min(4.2, r * (0.09 + hash1(seed + idx + i * 9.1) * 0.08)));
    const rot = hash1(seed + idx * 3 + i * 8.3) * Math.PI;

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(rot);

    // Warm base shadow for contrast on white icing
    ctx.fillStyle = rgbaStr(warmShadow, alpha * 0.34);
    ctx.fillRect(-sz * 0.5 + 0.6, -sz * 0.5 + 0.7, sz, sz);

    // Translucent crystal body
    ctx.fillStyle = rgbaStr(crystalTint, alpha * 0.88);
    ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);

    // Top-left facet sparkle
    ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.95).toFixed(2)})`;
    ctx.fillRect(-sz * 0.45, -sz * 0.45, sz * 0.45, sz * 0.45);
    ctx.restore();
  }
  ctx.restore();
}

function stampCandlelight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  pressure: number,
  rgb: RGB,
  alpha: number
): void {
  // Cozy amber-gold hearth bounce light — safe on both unpainted paper and richly colored scenes
  const warmAmber: RGB = { r: 255, g: 186, b: 78 };
  const softGold: RGB = { r: 255, g: 224, b: 148 };
  const glowColor = mixRgb(mixRgb(rgb, warmAmber, 0.55), softGold, pressure * 0.35);
  const sprite = getSoftGaussianSprite(glowColor, 0.56);
  const rad = r * 1.65;

  ctx.save();
  ctx.globalAlpha = clamp(alpha * (0.14 + pressure * 0.14), 0.04, 0.32);
  ctx.drawImage(sprite, x - rad, y - rad, rad * 2, rad * 2);
  ctx.restore();
}

// ─── MAIN SEGMENT DISPATCHER ────────────────────────────────────────────────

export function renderWave3BrushSegment(
  ctx: CanvasRenderingContext2D,
  from: Wave3BrushPoint,
  to: Wave3BrushPoint,
  settings: BrushSettings,
  state: Wave3BrushState
): void {
  const type = settings.type as Wave3BrushType;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);

  const baseRadius = Math.max(1.5, settings.size / 2);
  const avgP = (from.pressure + to.pressure) * 0.5;
  const pScale = settings.pressureSensitivity ? 0.52 + avgP * 0.65 : 1;
  const radius = Math.max(1.5, baseRadius * pScale);
  const spacing = getSpacing(type, radius);
  const rgb = hexToRgb(settings.color);
  const alpha = clamp(settings.opacity * settings.flow, 0.05, 1);

  if (dist > 0.5) {
    const rawAngle = Math.atan2(dy, dx);
    if (!state.hasSmoothAngle) {
      state.smoothAngle = rawAngle;
      state.hasSmoothAngle = true;
    } else {
      let diff = rawAngle - state.smoothAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.smoothAngle += diff * 0.32;
    }
  }

  let traveled = state.residualDist;
  const steps = Math.max(1, Math.floor((dist + traveled) / spacing));
  const shouldStampSingle = dist < 0.01 && state.stampIndex === 0;

  if (shouldStampSingle) {
    dispatchWave3Stamp(ctx, type, to.x, to.y, radius, baseRadius, to.pressure, state.smoothAngle, state.arcLength, rgb, alpha, state.seed, state.stampIndex, settings.bloomAmount);
    state.stampIndex += 1;
    return;
  }

  let pos = spacing - traveled;
  if (pos < 0) pos = 0;

  while (pos <= dist && steps > 0) {
    const t = dist > 0 ? pos / dist : 1;
    const x = from.x + dx * t;
    const y = from.y + dy * t;
    const p = from.pressure + (to.pressure - from.pressure) * t;
    const r = Math.max(1.5, baseRadius * (settings.pressureSensitivity ? 0.52 + p * 0.65 : 1));

    dispatchWave3Stamp(ctx, type, x, y, r, baseRadius, p, state.smoothAngle, state.arcLength, rgb, alpha, state.seed, state.stampIndex, settings.bloomAmount);

    state.stampIndex += 1;
    state.arcLength += spacing;
    pos += spacing;
  }

  state.residualDist = dist - (pos - spacing);
  if (state.residualDist < 0) state.residualDist = 0;
}

function dispatchWave3Stamp(
  ctx: CanvasRenderingContext2D,
  type: Wave3BrushType,
  x: number,
  y: number,
  r: number,
  baseRadius: number,
  pressure: number,
  angle: number,
  arcLength: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number,
  bloomAmount = 50
): void {
  switch (type) {
    case 'wetbloom':
      stampWetBloom(ctx, x, y, r, rgb, alpha, seed, idx, bloomAmount);
      break;
    case 'porcelainblush':
      stampPorcelainBlush(ctx, x, y, r, pressure, rgb, alpha);
      break;
    case 'hairstrands':
      stampHairStrands(ctx, x, y, r, angle, arcLength, rgb, alpha, seed, idx);
      break;
    case 'cableknit':
      stampCableKnit(ctx, x, y, r, angle, rgb, alpha, idx);
      break;
    case 'waxseal':
      stampWaxSeal(ctx, x, y, r, angle, rgb, alpha, seed, idx);
      break;
    case 'goldemboss':
      stampGoldEmboss(ctx, x, y, r, rgb, alpha, seed, idx);
      break;
    case 'mistletoe':
      stampMistletoe(ctx, x, y, r, angle, rgb, alpha, seed, idx);
      break;
    case 'eucalyptus':
      stampEucalyptus(ctx, x, y, r, angle, rgb, alpha, seed, idx);
      break;
    case 'frostedglass':
      stampFrostedGlass(ctx, x, y, r, baseRadius, rgb, alpha);
      break;
    case 'tinsel':
      stampTinsel(ctx, x, y, r, angle, rgb, alpha, seed, idx);
      break;
    case 'sugarfrost':
      stampSugarFrost(ctx, x, y, r, rgb, alpha, seed, idx);
      break;
    case 'candlelight':
      stampCandlelight(ctx, x, y, r, pressure, rgb, alpha);
      break;
  }
}
