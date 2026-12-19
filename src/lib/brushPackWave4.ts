import type { BrushSettings, Wave4BrushType } from '../types';

export interface Wave4BrushPoint {
  x: number;
  y: number;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
}

export interface Wave4BrushState {
  residualDist: number;
  stampIndex: number;
  arcLength: number;
  smoothAngle: number;
  hasSmoothAngle: boolean;
  seed: number;
}

export function createWave4BrushState(): Wave4BrushState {
  return {
    residualDist: 0,
    stampIndex: 0,
    arcLength: 0,
    smoothAngle: 0,
    hasSmoothAngle: false,
    seed: Math.random() * 10000,
  };
}

export function resetWave4BrushState(state: Wave4BrushState): void {
  state.residualDist = 0;
  state.stampIndex = 0;
  state.arcLength = 0;
  state.hasSmoothAngle = false;
  state.seed = Math.random() * 10000;
}

export const WAVE4_BRUSH_IDS: readonly Wave4BrushType[] = [
  // Classic & Procreate/Pigment Staples (10)
  'alcoholblender', 'chiselmarker', 'sumibrush', 'drybrush', 'tempera',
  'chalkpastel', 'crosshatch', 'colordodge', 'linocut', 'watercolorbloom',
  // Holiday Baking & Kitchen (12)
  'buttercream', 'royalicing', 'chocdrizzle', 'caramelglaze', 'cinnamonswirl',
  'flakypastry', 'whippedcream', 'peppermintswirl', 'cookiecrumb', 'jamglaze',
  'meringue', 'marshmallow',
  // Cute Couples, Portraits & Wardrobe (10)
  'skinvelvet', 'freckles', 'eyeshine', 'lipgloss', 'denim',
  'corduroy', 'tulle', 'shearling', 'boucle', 'leather',
  // Weenie Dogs, Hamsters & Critters (8)
  'sleekfur', 'plushfur', 'whiskers', 'pawprints', 'haynest',
  'knitribbing', 'nosesheen', 'tabby',
  // Christmas & Cozy Winter (10)
  'pinecone', 'poinsettia', 'sleighbells', 'wrappingbow', 'icicles',
  'birchbark', 'hearthstone', 'snowflake', 'candywrap', 'lantern',
  // 2000s Fall, 2000s Halloween & Nostalgia (12)
  'gelglitter', 'lisafoil', 'starstickers', 'checkerboard', 'plaidskirt',
  'pumpkinskin', 'jackoglow', 'candycorn', 'witchhat', 'autumnacorn',
  'vhssparkle', 'doodlehearts',
] as const;

const WAVE4_SET = new Set<string>(WAVE4_BRUSH_IDS);

export function isWave4Brush(type: string): type is Wave4BrushType {
  return WAVE4_SET.has(type);
}

// ─── COLOR, PRNG & CACHED SPRITE UTILITIES (ZERO SHADOWBLUR, 60FPS SAFE) ────

interface RGB {
  r: number;
  g: number;
  b: number;
}

const WHITE: RGB = { r: 255, g: 255, b: 255 };
const CREAM: RGB = { r: 252, g: 248, b: 240 };
const WARM_DARK: RGB = { r: 28, g: 20, b: 16 };
const COOL_SLATE: RGB = { r: 78, g: 102, b: 124 };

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
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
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

function hslToRgb(hDeg: number, s: number, l: number): RGB {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const sat = clamp(s, 0, 1);
  const lig = clamp(l, 0, 1);
  if (sat === 0) {
    const v = Math.round(lig * 255);
    return { r: v, g: v, b: v };
  }
  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(h + 1 / 3) * 255),
    g: Math.round(hue2rgb(h) * 255),
    b: Math.round(hue2rgb(h - 1 / 3) * 255),
  };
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

// Pre-baked soft radial sprite cache (zero per-dab gradient allocations!)
const SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
function getRadialSprite(c: RGB, mode: 'soft' | 'bloom' | 'glow' | 'rim', bloomAmount = 50): HTMLCanvasElement {
  const key = `${c.r},${c.g},${c.b},${mode},${bloomAmount}`;
  const hit = SPRITE_CACHE.get(key);
  if (hit) return hit;
  if (SPRITE_CACHE.size > 110) {
    const first = SPRITE_CACHE.keys().next().value;
    if (first) SPRITE_CACHE.delete(first);
  }
  const sz = 96;
  const half = sz / 2;
  const canvas = document.createElement('canvas');
  canvas.width = sz;
  canvas.height = sz;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    if (mode === 'bloom') {
      const strength = bloomAmount / 50;
      const edge = mixRgb(c, WARM_DARK, 0.28 * strength);
      g.addColorStop(0, rgbaStr(c, 0.45));
      g.addColorStop(0.62, rgbaStr(c, 0.56));
      g.addColorStop(0.86, rgbaStr(edge, Math.min(1, 0.36 + 0.49 * strength)));
      g.addColorStop(0.95, rgbaStr(c, 0.2));
      g.addColorStop(1, rgbaStr(c, 0));
    } else if (mode === 'glow') {
      const core = mixRgb(c, WHITE, 0.72);
      g.addColorStop(0, rgbaStr(core, 0.92));
      g.addColorStop(0.28, rgbaStr(c, 0.65));
      g.addColorStop(0.68, rgbaStr(c, 0.22));
      g.addColorStop(1, rgbaStr(c, 0));
    } else if (mode === 'rim') {
      const rim = mixRgb(c, WARM_DARK, 0.32);
      g.addColorStop(0, rgbaStr(c, 0.92));
      g.addColorStop(0.74, rgbaStr(c, 0.88));
      g.addColorStop(0.9, rgbaStr(rim, 0.48));
      g.addColorStop(1, rgbaStr(rim, 0));
    } else {
      g.addColorStop(0, rgbaStr(c, 0.88));
      g.addColorStop(0.45, rgbaStr(c, 0.58));
      g.addColorStop(0.78, rgbaStr(c, 0.18));
      g.addColorStop(1, rgbaStr(c, 0));
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, sz, sz);
  }
  SPRITE_CACHE.set(key, canvas);
  return canvas;
}

// Reuse one shaded tip across dabs with identical gradient stops.
let tubeSprite: HTMLCanvasElement | undefined;
let tubeKey = '';

function stampFeatheredTube(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  stops: Array<[number, RGB]>,
  alpha: number
): void {
  // Rasterize once along the Y axis. The stroke tangent sets the lighting direction.
  const key = stops.map(([pos, col]) => pos + ':' + rgbaStr(col, 1)).join('|');
  const c = 16;
  const radius = 14;
  if (!tubeSprite) {
    tubeSprite = document.createElement('canvas');
    tubeSprite.width = tubeSprite.height = c * 2;
  }
  if (tubeKey !== key) {
    const sc = tubeSprite.getContext('2d');
    if (!sc) return;
    const g = sc.createLinearGradient(c, c - radius, c, c + radius);
    for (const [pos, col] of stops) g.addColorStop(pos, rgbaStr(col, 1));
    sc.save();
    sc.fillStyle = g;
    sc.fillRect(0, 0, c * 2, c * 2);
    sc.globalCompositeOperation = 'destination-in';
    const mask = sc.createRadialGradient(c, c, radius * 0.42, c, c, radius);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.84, 'rgba(0,0,0,0.88)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    sc.fillStyle = mask;
    sc.fillRect(0, 0, c * 2, c * 2);
    sc.restore();
    tubeKey = key;
  }
  const extent = r * c / radius;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + (Math.cos(angle) > Math.sin(angle) ? Math.PI : 0));
  ctx.globalAlpha = clamp(alpha, 0.05, 1);
  ctx.drawImage(tubeSprite, -extent, -extent, extent * 2, extent * 2);
  ctx.restore();
}

function getSpacing(type: Wave4BrushType, radius: number): number {
  switch (type) {
    // Smooth ribbons & glazes
    case 'alcoholblender':
    case 'chiselmarker':
    case 'sumibrush':
    case 'tempera':
    case 'royalicing':
    case 'chocdrizzle':
    case 'caramelglaze':
    case 'jamglaze':
    case 'lipgloss':
    case 'nosesheen':
    case 'wrappingbow':
    case 'candywrap':
    case 'whiskers':
      return Math.max(1.3, radius * 0.16);
    case 'lisafoil':
    case 'candycorn':
      return Math.max(2.4, radius * 0.3);
    // Soft washes & glows
    case 'colordodge':
    case 'watercolorbloom':
    case 'skinvelvet':
    case 'jackoglow':
    case 'lantern':
      return Math.max(2.0, radius * 0.25);
    case 'marshmallow':
      return Math.max(6, radius * 1.85);
    // Textured dry media, fur & fabric weaves
    case 'drybrush':
    case 'chalkpastel':
    case 'crosshatch':
    case 'linocut':
    case 'buttercream':
    case 'cinnamonswirl':
    case 'flakypastry':
    case 'whippedcream':
    case 'meringue':
    case 'denim':
    case 'corduroy':
    case 'tulle':
    case 'shearling':
    case 'boucle':
    case 'leather':
    case 'sleekfur':
    case 'plushfur':
    case 'knitribbing':
    case 'tabby':
    case 'birchbark':
    case 'hearthstone':
    case 'checkerboard':
    case 'plaidskirt':
    case 'pumpkinskin':
      return Math.max(2.6, radius * 0.34);
    // Scattered flecks, crumbs & organic motifs
    case 'cookiecrumb':
    case 'freckles':
    case 'haynest':
    case 'gelglitter':
    case 'vhssparkle':
      return Math.max(3.4, radius * 0.48);
    case 'icicles':
      return Math.max(4, radius * 0.81);
    // Botanical & charm accents
    case 'peppermintswirl':
    case 'snowflake':
      return Math.max(8, radius * 1.85);
    case 'eyeshine':
    case 'pawprints':
    case 'poinsettia':
      return Math.max(10, radius * 2.22);
    case 'pinecone':
      return Math.max(4, radius * .61);
    case 'sleighbells':
      return Math.max(8, radius * 1.52);
    case 'starstickers':
    case 'witchhat':
    case 'autumnacorn':
    case 'doodlehearts':
      return Math.max(8, radius * 1.15);
  }
}

// ─── INDIVIDUAL WAVE 4 STAMP RENDERERS (62 BESPOKE BRUSHES) ─────────────────

function stampWave4(
  ctx: CanvasRenderingContext2D,
  type: Wave4BrushType,
  x: number,
  y: number,
  r: number,
  baseRadius: number,
  p: number,
  angle: number,
  arcLen: number,
  rgb: RGB,
  alpha: number,
  seed: number,
  idx: number,
  bloomAmount = 50
): void {
  const dark = mixRgb(rgb, WARM_DARK, 0.42);
  const deep = mixRgb(rgb, WARM_DARK, 0.62);
  const light = mixRgb(rgb, WHITE, 0.48);
  const creamHi = mixRgb(rgb, CREAM, 0.72);

  switch (type) {
    // ═══ 1. CLASSIC & PROCREATE / PIGMENT STAPLES (10) ═══
    case 'alcoholblender': {
      // Colorless/softening alcohol blender glaze that lifts & feathers edges gently
      const spr = getRadialSprite(mixRgb(rgb, CREAM, 0.78), 'soft');
      const rad = r * 1.3;
      ctx.save();
      ctx.globalAlpha = clamp(alpha * 0.14, 0.03, 0.24);
      ctx.drawImage(spr, x - rad, y - rad, rad * 2, rad * 2);
      ctx.restore();
      break;
    }

    case 'chiselmarker': {
      // Crisp -34° Copic chisel nib with multiply blending so lines stay crisp
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.6);
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.22);
      ctx.beginPath();
      ctx.roundRect(-r * 1.12, -r * 0.34, r * 2.24, r * 0.68, r * 0.22);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'sumibrush': {
      // Expressive tapered Japanese sumi-e ink brush with dry split-bristle edges at low pressure
      const bristles = clamp(Math.round(r * 0.5), 5, 11);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = rgbaStr(rgb, alpha * (0.72 + p * 0.26));
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.9, r * (0.45 + p * 0.45), 0, 0, Math.PI * 2);
      ctx.fill();
      // Subtle split-hair dry edges
      ctx.strokeStyle = rgbaStr(deep, alpha * 0.55);
      ctx.lineCap = 'round';
      for (let i = 0; i < bristles; i++) {
        const off = ((i / (bristles - 1)) * 2 - 1) * r * 0.82;
        if (hash1(seed + idx * 3 + i * 7) < 0.4 + p * 0.5) {
          ctx.lineWidth = Math.max(0.7, r * 0.08);
          ctx.beginPath();
          ctx.moveTo(-r * 0.75, off);
          ctx.lineTo(r * 0.75, off);
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }

    case 'drybrush': {
      // Skipped bristle streaks that catch cold-press paper tooth
      const hairs = clamp(Math.round(r * 0.65), 6, 14);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.lineCap = 'round';
      for (let i = 0; i < hairs; i++) {
        const t = (i / (hairs - 1)) * 2 - 1;
        const off = t * r * 0.92;
        const tooth = smoothNoise2D((x + off) * 0.18, (y + i * 3) * 0.18);
        if (tooth < 0.28 + p * 0.55) {
          ctx.strokeStyle = rgbaStr(i % 3 === 0 ? dark : rgb, alpha * (0.45 + tooth * 0.4));
          ctx.lineWidth = Math.max(0.8, r * 0.09);
          ctx.beginPath();
          ctx.moveTo(-r * 0.65, off);
          ctx.lineTo(r * 0.65, off);
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }

    case 'tempera': {
      // Rich matte opaque storybook gouache/tempera with warm paper tooth edge
      const spr = getRadialSprite(rgb, 'rim');
      const rad = r * 1.05;
      ctx.save();
      ctx.globalAlpha = clamp(alpha * 0.88, 0.15, 0.96);
      ctx.drawImage(spr, x - rad, y - rad, rad * 2, rad * 2);
      ctx.restore();
      break;
    }

    case 'chalkpastel': {
      // Powdery dusty pastel chalk catching heavy cotton paper grain
      const grains = clamp(Math.round(r * 1.8), 10, 28);
      const dusty = mixRgb(rgb, CREAM, 0.22);
      ctx.save();
      for (let i = 0; i < grains; i++) {
        const a = hash1(seed + idx * 11 + i * 3.7) * Math.PI * 2;
        const d = Math.sqrt(hash1(seed + idx * 17 + i * 5.3)) * r * 1.1;
        const gx = x + Math.cos(a) * d;
        const gy = y + Math.sin(a) * d;
        const n = smoothNoise2D(gx * 0.22, gy * 0.22);
        if (n > 0.34 - p * 0.18) {
          ctx.fillStyle = rgbaStr(i % 3 === 0 ? dusty : rgb, alpha * (0.28 + n * 0.35));
          const sz = Math.max(1.1, r * 0.11 * (0.6 + n * 0.7));
          ctx.fillRect(gx - sz * 0.5, gy - sz * 0.5, sz, sz);
        }
      }
      ctx.restore();
      break;
    }

    case 'crosshatch': {
      // World-space locked pen-and-ink crosshatching (baseRadius keeps line pitch steady)
      const pitch = Math.max(4.5, Math.round(baseRadius * 0.28));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = rgbaStr(rgb, alpha * 0.78);
      ctx.lineWidth = Math.max(0.8, baseRadius * 0.05);
      const minD = Math.floor((x - y - r * 2) / pitch) * pitch;
      const maxD = Math.ceil((x - y + r * 2) / pitch) * pitch;
      ctx.beginPath();
      for (let d = minD; d <= maxD; d += pitch) {
        ctx.moveTo(x - r, x - r - d);
        ctx.lineTo(x + r, x + r - d);
      }
      if (p > 0.58) {
        const minS = Math.floor((x + y - r * 2) / pitch) * pitch;
        const maxS = Math.ceil((x + y + r * 2) / pitch) * pitch;
        for (let s = minS; s <= maxS; s += pitch) {
          ctx.moveTo(x - r, s - (x - r));
          ctx.lineTo(x + r, s - (x + r));
        }
      }
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'colordodge': {
      // Luminous sunlit bloom glaze (safe on cream paper & vivid over dark fills)
      const spr = getRadialSprite(mixRgb(rgb, { r: 255, g: 236, b: 185 }, 0.32), 'glow');
      const rad = r * 1.4;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = clamp(alpha * 0.22, 0.04, 0.36);
      ctx.drawImage(spr, x - rad, y - rad, rad * 2, rad * 2);
      ctx.restore();
      break;
    }

    case 'linocut': {
      // Hand-carved woodblock/linocut print texture with crisp negative gouge lines
      const pitch = Math.max(4, Math.round(baseRadius * 0.26));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.92);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.strokeStyle = rgbaStr(CREAM, alpha * 0.85);
      ctx.lineWidth = Math.max(1.1, pitch * 0.28);
      const startY = Math.floor((y - r) / pitch) * pitch;
      ctx.beginPath();
      for (let gy = startY; gy <= y + r; gy += pitch) {
        const wave = Math.sin(x * 0.06 + gy * 0.12) * 1.8;
        ctx.moveTo(x - r, gy + wave);
        ctx.lineTo(x + r, gy - wave);
      }
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'watercolorbloom': {
      // Translucent wet watercolor bloom with delicate pigment backrun edge
      const spr = getRadialSprite(rgb, 'bloom', bloomAmount);
      const rx = r * (1.05 + hash1(seed + idx * 4.3) * 0.32);
      const ry = r * (0.9 + hash1(seed + idx * 6.7) * 0.28);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hash1(seed + idx * 9.1) * Math.PI);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = clamp(alpha * 0.26, 0.05, 0.42);
      ctx.drawImage(spr, -rx, -ry, rx * 2, ry * 2);
      ctx.restore();
      break;
    }

    // ═══ 2. HOLIDAY BAKING & KITCHEN (12) ═══
    case 'buttercream': {
      // Fluffy ridged star-tip piped buttercream with warm underside contrast rim
      const shadow = mixRgb(rgb, { r: 120, g: 98, b: 82 }, 0.36);
      const ridges = 5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      for (let i = 0; i < ridges; i++) {
        const t = (i / (ridges - 1)) * 2 - 1;
        const ryOff = t * r * 0.72;
        const ridgeCol = i === 0 ? shadow : i === ridges - 1 ? creamHi : i === 2 ? light : rgb;
        ctx.fillStyle = rgbaStr(ridgeCol, alpha * 0.92);
        ctx.beginPath();
        ctx.ellipse(0, ryOff, r * 0.44, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'royalicing': {
      // Smooth glossy cookie flood/piping icing with warm shadow lip so white icing pops on cream paper
      const edgeLip = mixRgb(rgb, { r: 138, g: 120, b: 102 }, 0.34);
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.88,
        angle,
        [
          [0, edgeLip],
          [0.18, rgb],
          [0.58, mixRgb(rgb, WHITE, 0.35)],
          [0.74, WHITE],
          [0.9, rgb],
          [1, edgeLip],
        ],
        alpha * 0.95
      );
      break;
    }

    case 'chocdrizzle': {
      // Glossy tempered dark/milk chocolate drizzle ribbon
      const choco = mixRgb(rgb, { r: 74, g: 38, b: 22 }, 0.55);
      const chocoDeep = mixRgb(choco, WARM_DARK, 0.55);
      const chocoSpec = mixRgb(choco, { r: 235, g: 205, b: 185 }, 0.65);
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.72,
        angle,
        [
          [0, chocoDeep],
          [0.24, choco],
          [0.64, chocoSpec],
          [0.76, WHITE],
          [0.88, choco],
          [1, chocoDeep],
        ],
        alpha * 0.96
      );
      break;
    }

    case 'caramelglaze': {
      // Translucent warm amber salted-caramel syrup ribbon
      const amber = mixRgb(rgb, { r: 196, g: 112, b: 36 }, 0.5);
      const amberDeep = mixRgb(amber, { r: 92, g: 42, b: 10 }, 0.5);
      const amberGold = mixRgb(amber, { r: 255, g: 222, b: 145 }, 0.65);
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.84,
        angle,
        [
          [0, amberDeep],
          [0.22, amber],
          [0.6, amberGold],
          [0.75, CREAM],
          [0.9, amber],
          [1, amberDeep],
        ],
        alpha * 0.82
      );
      break;
    }

    case 'cinnamonswirl': {
      // Warm spiced cinnamon-roll dough ribbon with alternating dark cinnamon sugar veins
      const dough = mixRgb(rgb, { r: 222, g: 184, b: 136 }, 0.45);
      const spice = mixRgb(rgb, { r: 110, g: 52, b: 24 }, 0.65);
      const phase = Math.sin(arcLen * 0.14);
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.95,
        angle,
        [
          [0, spice],
          [0.2, dough],
          [clamp(0.45 + phase * 0.12, 0.28, 0.62), spice],
          [0.72, dough],
          [0.86, CREAM],
          [1, spice],
        ],
        alpha * 0.92
      );
      break;
    }

    case 'flakypastry': {
      // Golden-brown laminated croissant/pie-crust layers locked to baseRadius
      const crust = mixRgb(rgb, { r: 214, g: 158, b: 84 }, 0.48);
      const toasted = mixRgb(crust, { r: 118, g: 64, b: 24 }, 0.52);
      const flakeHi = mixRgb(crust, CREAM, 0.55);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = rgbaStr(crust, alpha * 0.72);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.85, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const fy = (hash1(seed + idx * 7 + i * 3) - 0.5) * r * 1.1;
        ctx.fillStyle = rgbaStr(i % 2 === 0 ? toasted : flakeHi, alpha * 0.62);
        ctx.beginPath();
        ctx.ellipse((hash1(seed + idx + i * 5) - 0.5) * r * 0.5, fy, r * 0.46, r * 0.14, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'whippedcream': {
      // Billowy scalloped whipped cream peaks with soft warm-taupe underside so it reads on cream paper
      const puffBase = mixRgb(rgb, { r: 252, g: 249, b: 242 }, 0.75);
      const taupeShadow: RGB = { r: 154, g: 140, b: 126 };
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = rgbaStr(taupeShadow, alpha * 0.32);
      ctx.beginPath();
      ctx.arc(r * 0.1, r * 0.16, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbaStr(puffBase, alpha * 0.94);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbaStr(WHITE, alpha * 0.9);
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.22, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'peppermintswirl': {
      // Classic holiday pinwheel peppermint candy disc
      const mintRed = mixRgb(rgb, { r: 206, g: 36, b: 48 }, 0.35);
      const rimGray: RGB = { r: 150, g: 136, b: 132 };
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hash1(seed + idx * 5.3) * Math.PI * 2);
      ctx.fillStyle = rgbaStr(rimGray, alpha * 0.38);
      ctx.beginPath();
      ctx.arc(0.8, 1.0, r * 0.84, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbaStr(WHITE, alpha * 0.96);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbaStr(mintRed, alpha * 0.92);
      for (let k = 0; k < 6; k++) {
        const a0 = (k / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a0 + 0.35) * r * 0.5, Math.sin(a0 + 0.35) * r * 0.5, Math.cos(a0) * r * 0.8, Math.sin(a0) * r * 0.8);
        ctx.arc(0, 0, r * 0.8, a0, a0 + 0.42);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'cookiecrumb': {
      // Toasted graham/shortbread crumb scatter
      const crumbs = clamp(Math.round(r * 0.55), 5, 14);
      const toast = mixRgb(rgb, { r: 176, g: 122, b: 68 }, 0.45);
      ctx.save();
      for (let i = 0; i < crumbs; i++) {
        const a = hash1(seed + idx * 13 + i * 3.1) * Math.PI * 2;
        const d = Math.sqrt(hash1(seed + idx * 19 + i * 4.7)) * r * 1.05;
        const sz = Math.max(1.2, r * (0.09 + hash1(seed + idx + i * 7.1) * 0.11));
        ctx.fillStyle = rgbaStr(i % 2 === 0 ? toast : dark, alpha * 0.86);
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, sz, sz * 0.72, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'jamglaze': {
      // Jewel-toned translucent berry preserve with tiny fruit seeds
      const jewel = mixRgb(rgb, { r: 168, g: 24, b: 56 }, 0.3);
      const spr = getRadialSprite(jewel, 'rim');
      const rad = r * 1.05;
      ctx.save();
      ctx.globalAlpha = clamp(alpha * 0.42, 0.08, 0.62);
      ctx.drawImage(spr, x - rad, y - rad, rad * 2, rad * 2);
      if (idx % 2 === 0) {
        ctx.globalAlpha = clamp(alpha * 0.72, 0.2, 0.9);
        ctx.fillStyle = rgbaStr(mixRgb(jewel, WARM_DARK, 0.6), 0.85);
        ctx.beginPath();
        ctx.ellipse(
          x + (hash1(seed + idx * 3.7) - 0.5) * r * 0.9,
          y + (hash1(seed + idx * 7.3) - 0.5) * r * 0.9,
          Math.max(1, r * 0.08),
          Math.max(0.7, r * 0.05),
          hash1(seed + idx) * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'meringue': {
      // Toasted ivory meringue ribbon with golden caramelized crest
      const ivory = mixRgb(rgb, { r: 250, g: 244, b: 230 }, 0.7);
      const toastTip: RGB = { r: 184, g: 126, b: 68 };
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.9,
        angle,
        [
          [0, toastTip],
          [0.2, ivory],
          [0.65, WHITE],
          [0.88, ivory],
          [1, toastTip],
        ],
        alpha * 0.92
      );
      break;
    }

    case 'marshmallow': {
      // Soft pillowy marshmallow puffs with gentle warm-tan outline for cream paper visibility
      const pillow = mixRgb(rgb, { r: 253, g: 248, b: 244 }, 0.75);
      const rim: RGB = { r: 162, g: 146, b: 136 };
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle+(hash1(seed+idx)-.5)*.86);
      ctx.fillStyle = rgbaStr(rim, alpha * 0.34);
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, -r * 0.62 + 1, r * 1.56, r * 1.24, r * 0.48);
      ctx.fill();
      const foam=ctx.createLinearGradient(0,-r*.6,0,r*.6);
      foam.addColorStop(0,rgbaStr(WHITE,alpha));
      foam.addColorStop(.64,rgbaStr(pillow,alpha));
      foam.addColorStop(1,rgbaStr(mixRgb(pillow,rim,.27),alpha));
      ctx.fillStyle=foam;
      ctx.beginPath();
      ctx.roundRect(-r * 0.76, -r * 0.62, r * 1.52, r * 1.2, r * 0.46);
      ctx.fill();
      ctx.restore();
      break;
    }

    // ═══ 3. CUTE COUPLES, PORTRAITS & WARDROBE (10) ═══
    case 'skinvelvet': {
      // Ultra-soft poreless portrait skin shading glaze
      const spr = getRadialSprite(rgb, 'soft');
      const rad = r * 1.38;
      ctx.save();
      ctx.globalAlpha = clamp(alpha * (0.12 + p * 0.14), 0.04, 0.3);
      ctx.drawImage(spr, x - rad, y - rad, rad * 2, rad * 2);
      ctx.restore();
      break;
    }

    case 'freckles': {
      // Delicate sun-kissed portrait freckles in organic varied micro-dots
      const count = clamp(Math.round(r * 0.28), 3, 7);
      const freckleCol = mixRgb(rgb, { r: 146, g: 88, b: 56 }, 0.45);
      ctx.save();
      for (let i = 0; i < count; i++) {
        const a = hash1(seed + idx * 11 + i * 5.1) * Math.PI * 2;
        const d = Math.sqrt(hash1(seed + idx * 17 + i * 8.3)) * r * 1.05;
        const fr = Math.max(0.7, Math.min(2.6, r * (0.05 + hash1(seed + idx + i * 3.9) * 0.06)));
        ctx.fillStyle = rgbaStr(freckleCol, alpha * (0.38 + hash1(seed + i * 9) * 0.42));
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'eyeshine': {
      // Dual anime/storybook catchlight specular dots with soft iris rim
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = rgbaStr(COOL_SLATE, alpha * 0.25);
      ctx.beginPath();
      ctx.arc(0.6, 0.8, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbaStr(WHITE, alpha * 0.96);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.56, r * 0.52, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'lipgloss': {
      // Juicy wet-shine berry/rose lip glaze
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.85,
        angle,
        [
          [0, dark],
          [0.2, rgb],
          [0.6, light],
          [0.74, WHITE],
          [0.88, rgb],
          [1, dark],
        ],
        alpha * 0.72
      );
      break;
    }

    case 'denim': {
      // World-space diagonal 2/1 denim twill weave (locked to baseRadius!)
      const pitch = Math.max(4.5, Math.round(baseRadius * 0.26));
      const indigo = mixRgb(rgb, { r: 62, g: 88, b: 128 }, 0.35);
      const weft = mixRgb(indigo, CREAM, 0.55);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(indigo, alpha * 0.88);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.strokeStyle = rgbaStr(weft, alpha * 0.42);
      ctx.lineWidth = Math.max(0.9, pitch * 0.24);
      const minD = Math.floor((x - y - r * 2) / pitch) * pitch;
      const maxD = Math.ceil((x - y + r * 2) / pitch) * pitch;
      ctx.beginPath();
      for (let d = minD; d <= maxD; d += pitch) {
        ctx.moveTo(x - r, x - r - d);
        ctx.lineTo(x + r, x + r - d);
      }
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'corduroy': {
      // Cozy vertical wales (ribbed velvety ridges) locked in world-space
      const wale = Math.max(5, Math.round(baseRadius * 0.3));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.9);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      const startX = Math.floor((x - r) / wale) * wale;
      for (let wx = startX; wx <= x + r; wx += wale) {
        ctx.fillStyle = rgbaStr(dark, alpha * 0.45);
        ctx.fillRect(wx, y - r, Math.max(1.2, wale * 0.26), r * 2);
        ctx.fillStyle = rgbaStr(light, alpha * 0.34);
        ctx.fillRect(wx + wale * 0.35, y - r, Math.max(1, wale * 0.24), r * 2);
      }
      ctx.restore();
      break;
    }

    case 'tulle': {
      // Delicate sheer diamond-mesh bridal/holiday tulle
      const mesh = Math.max(6, Math.round(baseRadius * 0.36));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(light, alpha * 0.16);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.strokeStyle = rgbaStr(rgb, alpha * 0.48);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      const minD = Math.floor((x - y - r * 2) / mesh) * mesh;
      const maxD = Math.ceil((x - y + r * 2) / mesh) * mesh;
      for (let d = minD; d <= maxD; d += mesh) {
        ctx.moveTo(x - r, x - r - d);
        ctx.lineTo(x + r, x + r - d);
      }
      const minS = Math.floor((x + y - r * 2) / mesh) * mesh;
      const maxS = Math.ceil((x + y + r * 2) / mesh) * mesh;
      for (let s = minS; s <= maxS; s += mesh) {
        ctx.moveTo(x - r, s - (x - r));
        ctx.lineTo(x + r, s - (x + r));
      }
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'shearling': {
      // Curly lambskin collar fleece with warm-shadowed curls
      const fleece = mixRgb(rgb, CREAM, 0.52);
      const curlShadow = mixRgb(rgb, { r: 118, g: 102, b: 86 }, 0.45);
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const a = hash1(seed + idx * 7 + i * 3.3) * Math.PI * 2;
        const d = hash1(seed + idx * 13 + i * 5.7) * r * 0.72;
        const cx = x + Math.cos(a) * d;
        const cy = y + Math.sin(a) * d;
        const cr = r * (0.28 + hash1(seed + idx + i * 9) * 0.22);
        ctx.fillStyle = rgbaStr(fleece, alpha * 0.9);
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rgbaStr(curlShadow, alpha * 0.48);
        ctx.lineWidth = Math.max(0.8, cr * 0.22);
        ctx.beginPath();
        ctx.arc(cx, cy, cr * 0.78, a, a + Math.PI * 1.25);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'boucle': {
      // Looped Chanel-style nubby boucle wool tweed
      ctx.save();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.55);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = hash1(seed + idx * 9 + i * 4.1) * Math.PI * 2;
        const d = hash1(seed + idx * 15 + i * 6.3) * r * 0.78;
        ctx.strokeStyle = rgbaStr(i % 2 === 0 ? light : dark, alpha * 0.72);
        ctx.lineWidth = Math.max(1, r * 0.12);
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(1.5, r * 0.22), 0, Math.PI * 1.5);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'leather': {
      // Pebbled saddle leather grain locked in world-space
      const cell = Math.max(5.5, Math.round(baseRadius * 0.34));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.92);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      const minCx = Math.floor((x - r) / cell);
      const maxCx = Math.ceil((x + r) / cell);
      const minCy = Math.floor((y - r) / cell);
      const maxCy = Math.ceil((y + r) / cell);
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const px = (cx + 0.3 + hash2(cx, cy) * 0.4) * cell;
          const py = (cy + 0.3 + hash2(cx + 7, cy + 13) * 0.4) * cell;
          const pr = cell * 0.38;
          ctx.strokeStyle = rgbaStr(dark, alpha * 0.4);
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = rgbaStr(light, alpha * 0.22);
          ctx.beginPath();
          ctx.arc(px - pr * 0.22, py - pr * 0.22, pr * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      break;
    }

    // ═══ 4. WEENIE DOGS, HAMSTERS & CRITTERS (8) ═══
    case 'sleekfur': {
      // Smooth glossy dachshund short-coat directional fur with sheen
      const hairs = clamp(Math.round(r * 0.55), 6, 12);
      const sheen = Math.pow(Math.max(0, Math.sin(arcLen * 0.05 + 0.6)), 3);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.lineCap = 'round';
      for (let i = 0; i < hairs; i++) {
        const off = ((i / (hairs - 1)) * 2 - 1) * r * 0.85;
        const col = sheen > 0.35 && i % 3 === 1 ? light : i % 3 === 0 ? dark : rgb;
        ctx.strokeStyle = rgbaStr(col, alpha * 0.82);
        ctx.lineWidth = Math.max(0.8, r * 0.1);
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, off);
        ctx.lineTo(r * 0.55, off);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'plushfur': {
      // Fluffy hamster cheek & belly down with radiating soft tufts
      const tufts = clamp(Math.round(r * 0.6), 8, 16);
      ctx.save();
      ctx.translate(x, y);
      ctx.lineCap = 'round';
      for (let i = 0; i < tufts; i++) {
        const a = (i / tufts) * Math.PI * 2 + (hash1(seed + idx + i) - 0.5) * 0.4;
        const len = r * (0.65 + hash1(seed + idx * 3 + i * 5) * 0.45);
        ctx.strokeStyle = rgbaStr(i % 2 === 0 ? rgb : light, alpha * 0.72);
        ctx.lineWidth = Math.max(0.8, r * 0.08);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'whiskers': {
      // Ultra-crisp tapered fine critter whiskers
      ctx.save();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.94);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.55, r * 0.24 * (0.4 + p * 0.8)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'pawprints': {
      // Adorable tiny toe-bean paw print trail along stroke direction
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.translate(0, (idx%2 ? 1 : -1)*r*.46);
      ctx.rotate(Math.PI/2 + (hash1(seed+idx)-.5)*.28);
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.9);
      // Main pad
      ctx.beginPath();
      ctx.ellipse(0, r * 0.2, r * 0.44, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      // 4 toe beans
      const toes: Array<[number, number]> = [
        [-0.46, -0.18],
        [-0.18, -0.44],
        [0.18, -0.44],
        [0.46, -0.18],
      ];
      for (const [tx, ty] of toes) {
        ctx.beginPath();
        ctx.ellipse(tx * r, ty * r, r * 0.16, r * 0.21, tx * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'haynest': {
      // Cozy golden hamster bedding straw wisps
      const straw = mixRgb(rgb, { r: 218, g: 182, b: 102 }, 0.45);
      const strawDark = mixRgb(straw, { r: 128, g: 92, b: 42 }, 0.5);
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = hash1(seed + idx * 7 + i * 4.3) * Math.PI * 2;
        const ox = (hash1(seed + idx * 11 + i * 2.9) - 0.5) * r * 0.9;
        const oy = (hash1(seed + idx * 13 + i * 6.1) - 0.5) * r * 0.9;
        const len = r * (0.55 + hash1(seed + idx + i * 8) * 0.5);
        ctx.strokeStyle = rgbaStr(i % 2 === 0 ? straw : strawDark, alpha * 0.85);
        ctx.lineWidth = Math.max(1, r * 0.09);
        ctx.beginPath();
        ctx.moveTo(x + ox - Math.cos(a) * len * 0.5, y + oy - Math.sin(a) * len * 0.5);
        ctx.quadraticCurveTo(x + ox, y + oy + r * 0.14, x + ox + Math.cos(a) * len * 0.5, y + oy + Math.sin(a) * len * 0.5);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'knitribbing': {
      // Stretchy 1x1 sweater cuff ribbing for dog/hamster sweaters
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const ribs = 5;
      for (let i = 0; i < ribs; i++) {
        const off = ((i / (ribs - 1)) * 2 - 1) * r * 0.78;
        ctx.strokeStyle = rgbaStr(i % 2 === 0 ? rgb : dark, alpha * 0.86);
        ctx.lineWidth = Math.max(1.2, r * 0.18);
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, off);
        ctx.lineTo(r * 0.42, off);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'nosesheen': {
      // Wet puppy/hamster nose glossy highlight ribbon
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.8,
        angle,
        [
          [0, deep],
          [0.25, rgb],
          [0.62, light],
          [0.78, WHITE],
          [0.92, dark],
          [1, deep],
        ],
        alpha * 0.92
      );
      break;
    }

    case 'tabby': {
      // Organic mackerel tabby fur stripes driven by smooth world-space noise
      const stripe = Math.sin(x * 0.18 + smoothNoise2D(x * 0.05, y * 0.05) * 4.5);
      const col = stripe > 0.25 ? deep : stripe < -0.25 ? light : rgb;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = rgbaStr(col, alpha * 0.82);
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.lineWidth = Math.max(1, r * 0.14);
        ctx.beginPath();
        ctx.moveTo(-r * 0.65, i * r * 0.26);
        ctx.lineTo(r * 0.65, i * r * 0.26);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    // ═══ 5. CHRISTMAS & COZY WINTER (10) ═══
    case 'pinecone': {
      // Overlapping scalloped rustic pinecone scales
      const bark = mixRgb(rgb, { r: 122, g: 76, b: 46 }, 0.42);
      const barkTip = mixRgb(bark, CREAM, 0.42);
      const barkDeep = mixRgb(bark, WARM_DARK, 0.55);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      for (let row = -1; row <= 1; row++) {
        ctx.save();
        ctx.translate(-Math.abs(row)*r*.32,row*r*.41);
        ctx.rotate(row*.28);
        const length=r*(.86+.3*hash1(seed+idx*7+row));
        ctx.fillStyle=rgbaStr(barkDeep,alpha);
        ctx.beginPath();
        ctx.moveTo(-length*.65,0);
        ctx.quadraticCurveTo(length*.14,-r*.65,length*.68,-r*.2);
        ctx.quadraticCurveTo(length*.9,r*.42,-length*.65,0);
        ctx.fill();
        ctx.fillStyle=rgbaStr(bark,alpha);
        ctx.beginPath();
        ctx.ellipse(length*.29,-r*.08,length*.42,r*.24,-.1,0,Math.PI*2);
        ctx.fill();
        ctx.strokeStyle=rgbaStr(barkTip,alpha*.86);
        ctx.lineWidth=Math.max(.7,r*.075);
        ctx.beginPath();ctx.moveTo(length*.08,-r*.25);
        ctx.quadraticCurveTo(length*.55,-r*.45,length*.65,-r*.14);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case 'poinsettia': {
      // Festive crimson poinsettia blossom with golden berry center
      const petalCol = mixRgb(rgb, { r: 186, g: 28, b: 42 }, 0.3);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hash1(seed + idx * 5.7) * Math.PI * 2);
      for(let k=0;k<11;k++){
        ctx.save();
        const layer=k<6?1:.63;
        ctx.rotate(k*2.4+hash1(seed+idx*13+k)*.22);
        const tip=r*layer*(.86+hash1(seed+idx+k)*.29);
        ctx.fillStyle=rgbaStr(mixRgb(petalCol,k<6?WARM_DARK:CREAM,k<6?.34:.12),alpha);
        ctx.beginPath();ctx.moveTo(0,0);
        ctx.bezierCurveTo(tip*.3,-tip*.41,tip*.65,-tip*.17,tip,0);
        ctx.quadraticCurveTo(tip*.5,tip*.41,0,0);
        ctx.fill();
        ctx.strokeStyle=rgbaStr(creamHi,alpha*.46);
        ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(0,0);
        ctx.lineTo(tip*.84,0);ctx.stroke();ctx.restore();
      }
      ctx.fillStyle = rgbaStr({ r: 238, g: 192, b: 64 }, alpha * 0.96);
      for (let b = 0; b < 3; b++) {
        const a = (b / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.14, Math.sin(a) * r * 0.14, Math.max(1.2, r * 0.11), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'sleighbells': {
      // Polished brass jingle bells along a festive cord
      const brass = mixRgb(rgb, { r: 218, g: 176, b: 74 }, 0.45);
      const brassDark = mixRgb(brass, WARM_DARK, 0.55);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((hash1(seed+idx)-.5)*.65);
      ctx.strokeStyle=rgbaStr(brassDark,alpha);
      ctx.lineWidth=Math.max(1,r*.12);
      ctx.beginPath();ctx.ellipse(0,-r*.55,r*.15,r*.21,0,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle = rgbaStr(brassDark, alpha * 0.5);
      ctx.beginPath();
      ctx.arc(1, 1.2, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      const shine=ctx.createRadialGradient(-r*.2,-r*.24,0,0,0,r*.55);
      shine.addColorStop(0,rgbaStr(CREAM,alpha));
      shine.addColorStop(.45,rgbaStr(brass,alpha));
      shine.addColorStop(.88,rgbaStr(brassDark,alpha));
      shine.addColorStop(1,rgbaStr(brass,alpha));
      ctx.fillStyle=shine;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
      ctx.fill();
      // Keyhole chime slit
      ctx.strokeStyle = rgbaStr(brassDark, alpha * 0.9);
      ctx.lineWidth = Math.max(1, r * 0.11);
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, r * 0.12);
      ctx.quadraticCurveTo(0,r*.25,r*.28,r*.12);
      ctx.moveTo(0,r*.18);ctx.lineTo(0,r*.52);
      ctx.stroke();
      ctx.fillStyle = rgbaStr(WHITE, alpha * 0.88);
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.18, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'wrappingbow': {
      // Silky gift-wrap curling ribbon with crisp satin edge sheen
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.86,
        angle,
        [
          [0, deep],
          [0.14, rgb],
          [0.45, light],
          [0.58, WHITE],
          [0.72, rgb],
          [1, deep],
        ],
        alpha * 0.94
      );
      break;
    }

    case 'icicles': {
      // Hanging crystalline icicle drips with cool slate contrast rim for cream paper
      const ice = mixRgb(rgb, { r: 186, g: 226, b: 248 }, 0.58);
      const len = r * (.68 + hash1(seed + idx * 7.1) * 1.57);
      const w = Math.max(1.6, r * (.18+.25*hash1(seed+idx*33)));
      ctx.save();
      ctx.translate(x, y);
      const frost = ctx.createLinearGradient(-w,0,w,0);
      frost.addColorStop(0, rgbaStr(COOL_SLATE,alpha*.65));
      frost.addColorStop(.32, rgbaStr(WHITE,alpha*.98));
      frost.addColorStop(.6, rgbaStr(ice,alpha*.72));
      frost.addColorStop(1, rgbaStr(COOL_SLATE,alpha*.6));
      ctx.fillStyle = frost;
      ctx.beginPath();
      ctx.ellipse(0,0,r*.6,r*.14,angle,0,Math.PI*2);
      ctx.fill();
      ctx.strokeStyle = rgbaStr(COOL_SLATE, alpha * 0.42);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.lineTo(w, 0);
      ctx.quadraticCurveTo(w*.29,len*.38,w*.09,len);
      ctx.quadraticCurveTo(-w*.32,len*.34,-w,0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = rgbaStr(WHITE, alpha * 0.85);
      ctx.beginPath();
      ctx.moveTo(-w * 0.35, 1);
      ctx.lineTo(-w * 0.05, len * 0.72);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'birchbark': {
      // Nordic white-birch bark with horizontal charcoal lenticel dashes
      const barkPaper = mixRgb(rgb, { r: 242, g: 237, b: 226 }, 0.65);
      const lenticel: RGB = { r: 72, g: 64, b: 56 };
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(barkPaper, alpha * 0.92);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      const pitch = Math.max(5, Math.round(baseRadius * 0.32));
      const sy = Math.floor((y - r) / pitch) * pitch;
      ctx.strokeStyle = rgbaStr(lenticel, alpha * 0.65);
      ctx.lineCap = 'round';
      for (let gy = sy; gy <= y + r; gy += pitch) {
        if (hash2(Math.floor(x / 18), gy) > 0.38) {
          ctx.lineWidth = Math.max(0.9, pitch * 0.18);
          ctx.beginPath();
          ctx.moveTo(x - r * 0.75, gy);
          ctx.lineTo(x + r * 0.45, gy);
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }

    case 'hearthstone': {
      // Cozy irregular river-stone fireplace masonry locked in world-space
      const cell = Math.max(12, Math.round(baseRadius * 0.95));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      const mortar = mixRgb(rgb, WARM_DARK, 0.52);
      ctx.fillStyle = rgbaStr(mortar, alpha * 0.85);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      const minCy = Math.floor((y - r) / cell);
      const maxCy = Math.ceil((y + r) / cell);
      const minCx = Math.floor((x - r) / cell);
      const maxCx = Math.ceil((x + r) / cell);
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const sx = (cx + (cy % 2 ? 0.5 : 0)) * cell;
          const sy = cy * cell;
          const toneShift = (hash2(cx, cy) - 0.5) * 0.35;
          const stoneCol = toneShift > 0 ? mixRgb(rgb, CREAM, toneShift) : mixRgb(rgb, WARM_DARK, -toneShift);
          ctx.fillStyle = rgbaStr(stoneCol, alpha * 0.94);
          ctx.beginPath();
          ctx.roundRect(sx + 1.5, sy + 1.5, cell - 3, cell - 3, cell * 0.28);
          ctx.fill();
        }
      }
      ctx.restore();
      break;
    }

    case 'snowflake': {
      // Delicate 6-arm crystalline snowflake with cool-slate contrast rim for cream paper
      const snowCol = mixRgb(rgb, WHITE, 0.55);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hash1(seed + idx * 7.3) * Math.PI);
      ctx.lineCap = 'round';
      // Subtle slate shadow for visibility on cream paper
      ctx.strokeStyle = rgbaStr(COOL_SLATE, alpha * 0.36);
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
        ctx.stroke();
      }
      ctx.strokeStyle = rgbaStr(snowCol, alpha * 0.95);
      ctx.lineWidth = Math.max(1.0, r * 0.09);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const ex = Math.cos(a) * r * 0.82;
        const ey = Math.sin(a) * r * 0.82;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        const mx = Math.cos(a) * r * 0.48;
        const my = Math.sin(a) * r * 0.48;
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(a + 0.6) * r * 0.26, my + Math.sin(a + 0.6) * r * 0.26);
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(a - 0.6) * r * 0.26, my + Math.sin(a - 0.6) * r * 0.26);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'candywrap': {
      // Glossy iridescent cellophane candy wrapper sheen
      const sheenCol = hslToRgb((arcLen * 1.1) % 360, 0.72, 0.72);
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.9,
        angle,
        [
          [0, dark],
          [0.2, rgb],
          [0.52, mixRgb(rgb, sheenCol, 0.45)],
          [0.74, WHITE],
          [0.9, rgb],
          [1, dark],
        ],
        alpha * 0.86
      );
      break;
    }

    case 'lantern': {
      // Warm glowing paper-lantern amber halo (source-over safe on both cream & dark fills)
      const glow = mixRgb(rgb, { r: 255, g: 196, b: 92 }, 0.52);
      const spr = getRadialSprite(glow, 'glow');
      const rad = r * 1.55;
      ctx.save();
      ctx.globalAlpha = clamp(alpha * 0.3, 0.08, 0.48);
      ctx.drawImage(spr, x - rad, y - rad, rad * 2, rad * 2);
      ctx.restore();
      break;
    }

    // ═══ 6. 2000s FALL, 2000s HALLOWEEN & NOSTALGIA (12) ═══
    case 'gelglitter': {
      // 2000s sparkly gel-pen ink with tiny shimmering micro-flecks inside a vivid ink core
      ctx.save();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.88);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = hash1(seed + idx * 11 + i * 3.7) * Math.PI * 2;
        const d = hash1(seed + idx * 17 + i * 5.3) * r * 0.68;
        ctx.fillStyle = rgbaStr(i % 2 === 0 ? WHITE : creamHi, alpha * 0.94);
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(0.8, r * 0.13), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'lisafoil': {
      // Nostalgic 2000s holographic rainbow foil binder sheen (smooth arc-length driven!)
      const h = (arcLen * 0.95) % 360;
      const c1 = hslToRgb(h, 0.82, 0.56);
      const c2 = hslToRgb(h + 48, 0.86, 0.68);
      const cDeep = hslToRgb(h - 24, 0.78, 0.34);
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.92,
        angle,
        [
          [0, cDeep],
          [0.24, c1],
          [0.56, c2],
          [0.74, WHITE],
          [0.9, c1],
          [1, cDeep],
        ],
        alpha * 0.92
      );
      break;
    }

    case 'starstickers': {
      // Glossy puffy 2000s metallic notebook star stickers
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hash1(seed + idx * 9.3) * Math.PI * 2);
      ctx.fillStyle = rgbaStr(dark, alpha * 0.35);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 0.78 : r * 0.34;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad + 0.8, Math.sin(a) * rad + 1);
        else ctx.lineTo(Math.cos(a) * rad + 0.8, Math.sin(a) * rad + 1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.95);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 0.76 : r * 0.33;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgbaStr(WHITE, alpha * 0.78);
      ctx.beginPath();
      ctx.arc(-r * 0.12, -r * 0.14, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'checkerboard': {
      // 2000s skate-shoe / diner checkerboard pattern locked to baseRadius
      const cell = Math.max(7, Math.round(baseRadius * 0.55));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      const minCx = Math.floor((x - r) / cell);
      const maxCx = Math.ceil((x + r) / cell);
      const minCy = Math.floor((y - r) / cell);
      const maxCy = Math.ceil((y + r) / cell);
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const isEven = ((cx + cy) & 1) === 0;
          ctx.fillStyle = rgbaStr(isEven ? rgb : CREAM, alpha * 0.92);
          ctx.fillRect(cx * cell, cy * cell, cell, cell);
        }
      }
      ctx.restore();
      break;
    }

    case 'plaidskirt': {
      // Preppy Y2K autumn pleated-skirt tartan with crisp accent overcheck locked to baseRadius
      const pitch = Math.max(14, Math.round(baseRadius * 0.95));
      const accent = mixRgb(rgb, { r: 238, g: 196, b: 84 }, 0.55);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.85);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      const sx = Math.floor((x - r) / pitch) * pitch;
      const sy = Math.floor((y - r) / pitch) * pitch;
      for (let gx = sx; gx <= x + r; gx += pitch) {
        ctx.fillStyle = rgbaStr(deep, alpha * 0.48);
        ctx.fillRect(gx, y - r, pitch * 0.34, r * 2);
        ctx.fillStyle = rgbaStr(accent, alpha * 0.72);
        ctx.fillRect(gx + pitch * 0.55, y - r, Math.max(1.2, pitch * 0.09), r * 2);
      }
      for (let gy = sy; gy <= y + r; gy += pitch) {
        ctx.fillStyle = rgbaStr(deep, alpha * 0.42);
        ctx.fillRect(x - r, gy, r * 2, pitch * 0.34);
        ctx.fillStyle = rgbaStr(accent, alpha * 0.68);
        ctx.fillRect(x - r, gy + pitch * 0.55, r * 2, Math.max(1.2, pitch * 0.09));
      }
      ctx.restore();
      break;
    }

    case 'pumpkinskin': {
      // Ribbed autumn pumpkin gourd texture with subtle organic speckles
      const rib = Math.max(7, Math.round(baseRadius * 0.42));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(rgb, alpha * 0.92);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      const sx = Math.floor((x - r) / rib) * rib;
      for (let gx = sx; gx <= x + r; gx += rib) {
        ctx.fillStyle = rgbaStr(dark, alpha * 0.36);
        ctx.fillRect(gx, y - r, Math.max(1.5, rib * 0.2), r * 2);
        ctx.fillStyle = rgbaStr(light, alpha * 0.24);
        ctx.fillRect(gx + rib * 0.42, y - r, Math.max(1.5, rib * 0.25), r * 2);
      }
      ctx.restore();
      break;
    }

    case 'jackoglow': {
      // Warm carved pumpkin candlelit orange-gold glow
      const glow = mixRgb(rgb, { r: 255, g: 158, b: 36 }, 0.58);
      const spr = getRadialSprite(glow, 'glow');
      const rad = r * 1.5;
      ctx.save();
      ctx.globalAlpha = clamp(alpha * 0.34, 0.08, 0.52);
      ctx.drawImage(spr, x - rad, y - rad, rad * 2, rad * 2);
      ctx.restore();
      break;
    }

    case 'candycorn': {
      // Tri-band Halloween candy-corn ribbon (white tip → orange mid → golden base)
      const tip: RGB = { r: 254, g: 250, b: 242 };
      const mid: RGB = { r: 245, g: 130, b: 32 };
      const base: RGB = { r: 248, g: 198, b: 44 };
      stampFeatheredTube(
        ctx,
        x,
        y,
        r * 0.92,
        angle,
        [
          [0, base],
          [0.32, base],
          [0.36, mid],
          [0.68, mid],
          [0.72, tip],
          [1, tip],
        ],
        alpha * 0.95
      );
      break;
    }

    case 'witchhat': {
      // Cute miniature pointed Halloween witch-hat silhouettes with buckle band
      const hatCol = mixRgb(rgb, { r: 46, g: 32, b: 64 }, 0.38);
      const bandCol: RGB = { r: 235, g: 152, b: 42 };
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((hash1(seed + idx * 5.1) - 0.5) * 0.45);
      ctx.fillStyle = rgbaStr(hatCol, alpha * 0.94);
      // Brim
      ctx.beginPath();
      ctx.ellipse(0, r * 0.36, r * 0.85, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Pointed cone
      ctx.beginPath();
      ctx.moveTo(-r * 0.46, r * 0.32);
      ctx.quadraticCurveTo(-r * 0.08, -r * 0.35, r * 0.18, -r * 0.78);
      ctx.quadraticCurveTo(r * 0.3, -r * 0.25, r * 0.46, r * 0.32);
      ctx.closePath();
      ctx.fill();
      // Accent ribbon band
      ctx.strokeStyle = rgbaStr(bandCol, alpha * 0.95);
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, r * 0.22);
      ctx.lineTo(r * 0.4, r * 0.22);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'autumnacorn': {
      // Cozy fall oak acorn with crosshatched cap
      const nut = mixRgb(rgb, { r: 164, g: 98, b: 48 }, 0.42);
      const cap = mixRgb(nut, WARM_DARK, 0.48);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + (hash1(seed + idx * 4.3) - 0.5) * 0.5);
      ctx.fillStyle = rgbaStr(nut, alpha * 0.94);
      ctx.beginPath();
      ctx.ellipse(0, r * 0.14, r * 0.46, r * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbaStr(cap, alpha * 0.96);
      ctx.beginPath();
      ctx.arc(0, -r * 0.14, r * 0.52, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      // Tiny stem
      ctx.strokeStyle = rgbaStr(cap, alpha * 0.95);
      ctx.lineWidth = Math.max(1.4, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(r * 0.08, -r * 0.85);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'vhssparkle': {
      // Retro 2000s camcorder / anime 4-point chromatic star glints
      const cyan: RGB = { r: 108, g: 224, b: 255 };
      const magenta: RGB = { r: 255, g: 118, b: 196 };
      const count = 2;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const gx = x + (hash1(seed + idx * 7 + i * 3.1) - 0.5) * r * 1.1;
        const gy = y + (hash1(seed + idx * 11 + i * 5.7) - 0.5) * r * 1.1;
        const sr = r * (0.35 + hash1(seed + idx + i * 9) * 0.35);
        const drawStar = (ox: number, oy: number, col: RGB, a: number) => {
          ctx.fillStyle = rgbaStr(col, a);
          ctx.beginPath();
          ctx.moveTo(gx + ox, gy + oy - sr);
          ctx.quadraticCurveTo(gx + ox, gy + oy, gx + ox + sr, gy + oy);
          ctx.quadraticCurveTo(gx + ox, gy + oy, gx + ox, gy + oy + sr);
          ctx.quadraticCurveTo(gx + ox, gy + oy, gx + ox - sr, gy + oy);
          ctx.quadraticCurveTo(gx + ox, gy + oy, gx + ox, gy + oy - sr);
          ctx.fill();
        };
        drawStar(-1.4, 0, cyan, alpha * 0.55);
        drawStar(1.4, 0, magenta, alpha * 0.55);
        drawStar(0, 0, WHITE, alpha * 0.94);
      }
      ctx.restore();
      break;
    }

    case 'doodlehearts': {
      // Hand-drawn 2000s gel-pen notebook doodle hearts
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((hash1(seed + idx * 6.3) - 0.5) * 0.7);
      const s = r * 0.58;
      ctx.strokeStyle = rgbaStr(rgb, alpha * 0.94);
      ctx.fillStyle = rgbaStr(light, alpha * 0.38);
      ctx.lineWidth = Math.max(1.3, r * 0.12);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.78);
      ctx.bezierCurveTo(-s * 1.1, s * 0.1, -s * 0.95, -s * 0.85, 0, -s * 0.25);
      ctx.bezierCurveTo(s * 0.95, -s * 0.85, s * 1.1, s * 0.1, 0, s * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
  }
}

// ─── MAIN SEGMENT DISPATCHER ────────────────────────────────────────────────

export function renderWave4BrushSegment(
  ctx: CanvasRenderingContext2D,
  from: Wave4BrushPoint,
  to: Wave4BrushPoint,
  settings: BrushSettings,
  state: Wave4BrushState
): void {
  const type = settings.type as Wave4BrushType;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);

  const baseRadius = Math.max(1.5, settings.size / 2);
  const avgP = (from.pressure + to.pressure) * 0.5;
  const pScale = settings.pressureSensitivity ? 0.54 + avgP * 0.62 : 1;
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

  const shouldStampSingle = dist < 0.01 && state.stampIndex === 0;
  if (shouldStampSingle) {
    stampWave4(ctx, type, to.x, to.y, radius, baseRadius, to.pressure, state.smoothAngle, state.arcLength, rgb, alpha, state.seed, state.stampIndex, settings.bloomAmount);
    state.stampIndex += 1;
    return;
  }

  let pos = spacing - state.residualDist;
  if (pos < 0) pos = 0;

  while (pos <= dist) {
    const t = dist > 0 ? pos / dist : 1;
    const x = from.x + dx * t;
    const y = from.y + dy * t;
    const p = from.pressure + (to.pressure - from.pressure) * t;
    const r = Math.max(1.5, baseRadius * (settings.pressureSensitivity ? 0.54 + p * 0.62 : 1));

    stampWave4(ctx, type, x, y, r, baseRadius, p, state.smoothAngle, state.arcLength, rgb, alpha, state.seed, state.stampIndex, settings.bloomAmount);

    state.stampIndex += 1;
    state.arcLength += spacing;
    pos += spacing;
  }

  state.residualDist = dist - (pos - spacing);
  if (state.residualDist < 0) state.residualDist = 0;
}
