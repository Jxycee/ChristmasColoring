/**
 * Extra 60 FPS Sprite-Cached Animated Light FX Brushes for ChristmasColoring
 * (iPad + Apple Pencil HTML5 Canvas2D).
 *
 * Implements 4 seamlessly looping (4.0s / phaseRad in [0, 2*PI)) animated brushes:
 *  - fairylights : Evergreen draped cord + twinkling glass teardrop bulbs & halos
 *  - snowfall    : Drifting snow crystals & frosted bokeh flakes with gentle sway
 *  - steam       : Cozy curling cocoa / chimney / cauldron vapor wisps rising softly
 *  - aurora      : Silky vertical Northern Lights ribbon curtains gliding in harmonic hues
 *
 * Performance guarantee:
 *  - Zero ctx.shadowBlur usage.
 *  - Zero per-frame createRadialGradient / createLinearGradient allocations inside render loops.
 *  - All gradients & complex shapes are pre-baked into a capped offscreen sprite cache (max 120).
 */


export type ExtraAnimatedFxType = 'fairylights' | 'snowfall' | 'steam' | 'aurora';


export interface ExtraFxNode {
  x: number;
  y: number;
  p: number;
  a: number;
  s: number;
}


export interface ExtraFxStroke {
  id: string;
  type: ExtraAnimatedFxType;
  color: string;
  size: number;
  opacity: number;
  seed: number;
  nodes: ExtraFxNode[];
}


const EXTRA_ANIMATED_FX_SET: ReadonlySet<string> = new Set<ExtraAnimatedFxType>([
  'fairylights',
  'snowfall',
  'steam',
  'aurora',
]);


export function isExtraAnimatedFxType(type: string): type is ExtraAnimatedFxType {
  return EXTRA_ANIMATED_FX_SET.has(type);
}


export function getExtraFxSpacing(type: ExtraAnimatedFxType, size: number): number {
  const radius = Math.max(2, size * 0.5);
  switch (type) {
    case 'fairylights':
      return Math.max(18, radius * 1.45);
    case 'snowfall':
      return Math.max(14, radius * 1.05);
    case 'steam':
      return Math.max(10, radius * 0.72);
    case 'aurora':
      return Math.max(8, radius * 0.52);
  }
}


// ── Math & Color Utilities ───────────────────────────────────────────────────


const TWO_PI = Math.PI * 2;


interface Rgb {
  r: number;
  g: number;
  b: number;
}


const PURE_WHITE: Rgb = { r: 255, g: 255, b: 255 };
const WARM_FILAMENT: Rgb = { r: 255, g: 249, b: 228 };
const WARM_GOLD: Rgb = { r: 255, g: 214, b: 120 };
const ICE_TINT: Rgb = { r: 235, g: 246, b: 255 };
const WARM_STEAM: Rgb = { r: 252, g: 248, b: 240 };
const AURORA_EMERALD: Rgb = { r: 64, g: 242, b: 176 };
const AURORA_TEAL: Rgb = { r: 58, g: 218, b: 236 };
const AURORA_VIOLET: Rgb = { r: 168, g: 108, b: 255 };


function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}


function hash(seed: number, salt: number): number {
  const s = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}


function hexToRgb(hex: string): Rgb {
  const clean = (hex || '').trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.slice(0, 6).padEnd(6, '0');
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 255, g: 224, b: 140 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}


function quantizeRgb(c: Rgb): Rgb {
  return {
    r: c.r & 0xfc,
    g: c.g & 0xfc,
    b: c.b & 0xfc,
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
  const l = (max + min) * 0.5;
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
  const hue2rgb = (tIn: number): number => {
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


function shiftLuminousRgb(
  rgb: Rgb,
  hueShiftDeg: number,
  minLightness = 0.58,
  satBoost = 0.16
): Rgb {
  const hsl = rgbToHsl(rgb);
  const nextL = Math.max(minLightness, Math.min(0.82, hsl.l));
  const nextS = hsl.s < 0.08 ? hsl.s : clamp(hsl.s + satBoost, 0.36, 1);
  return hslToRgb(hsl.h + hueShiftDeg / 360, nextS, nextL);
}


function rgba(c: Rgb, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${clamp(a, 0, 1).toFixed(3)})`;
}


function rgbKey(c: Rgb): string {
  return `${c.r},${c.g},${c.b}`;
}


// ── Capped Offscreen Sprite Cache (Max 120 Entries) ──────────────────────────


const MAX_SPRITE_CACHE_ENTRIES = 120;
const spriteCache = new Map<string, HTMLCanvasElement>();


function getCachedSprite(
  key: string,
  width: number,
  height: number,
  bake: (sctx: CanvasRenderingContext2D, w: number, h: number) => void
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


  bake(sctx, width, height);
  spriteCache.set(key, canvas);
  return canvas;
}


// ── 1. Fairy Lights Sprites & Renderer ───────────────────────────────────────


function getFairyHaloSprite(bulbColor: Rgb): HTMLCanvasElement | null {
  const q = quantizeRgb(bulbColor);
  const key = `fl_h_${rgbKey(q)}`;
  return getCachedSprite(key, 96, 96, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = w * 0.5;
    const grad = sctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, rgba(WARM_FILAMENT, 0.88));
    grad.addColorStop(0.18, rgba(mixRgb(q, WARM_FILAMENT, 0.45), 0.62));
    grad.addColorStop(0.46, rgba(q, 0.28));
    grad.addColorStop(0.76, rgba(q, 0.08));
    grad.addColorStop(1, rgba(q, 0));
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, w, h);


    // Subtle crisp 4-point incandescent glint inside the halo
    sctx.save();
    sctx.translate(cx, cy);
    sctx.fillStyle = rgba(WARM_FILAMENT, 0.46);
    for (let i = 0; i < 2; i++) {
      sctx.beginPath();
      sctx.ellipse(0, 0, r * 0.52, r * 0.045, i * (Math.PI * 0.5), 0, TWO_PI);
      sctx.fill();
    }
    sctx.restore();
  });
}


function getFairyBulbSprite(bulbColor: Rgb): HTMLCanvasElement | null {
  const q = quantizeRgb(bulbColor);
  const key = `fl_b_${rgbKey(q)}`;
  return getCachedSprite(key, 64, 64, (sctx, w) => {
    const cx = w * 0.5;


    // Evergreen socket collar at top (socket attaches at y = 10)
    sctx.fillStyle = '#1b3626';
    sctx.beginPath();
    sctx.roundRect(cx - 5.5, 9, 11, 9, 2.5);
    sctx.fill();


    // Subtle brass rim ring beneath socket
    sctx.fillStyle = '#6f8562';
    sctx.fillRect(cx - 5, 16.5, 10, 2);


    // Teardrop glass bulb path (hanging from y = 18 down to y = 55)
    sctx.beginPath();
    sctx.moveTo(cx - 4.5, 18.5);
    sctx.bezierCurveTo(cx - 12.5, 25, cx - 15.5, 38.5, cx - 9.5, 49);
    sctx.bezierCurveTo(cx - 5.5, 55.2, cx + 5.5, 55.2, cx + 9.5, 49);
    sctx.bezierCurveTo(cx + 15.5, 38.5, cx + 12.5, 25, cx + 4.5, 18.5);
    sctx.closePath();


    const glassCore = mixRgb(q, WARM_FILAMENT, 0.72);
    const glassRim = mixRgb(q, { r: 28, g: 18, b: 14 }, 0.24);
    const glassGrad = sctx.createRadialGradient(cx, 35, 2, cx, 38, 20);
    glassGrad.addColorStop(0, rgba(WARM_FILAMENT, 0.98));
    glassGrad.addColorStop(0.28, rgba(glassCore, 0.95));
    glassGrad.addColorStop(0.72, rgba(q, 0.94));
    glassGrad.addColorStop(1, rgba(glassRim, 0.96));
    sctx.fillStyle = glassGrad;
    sctx.fill();


    // Fine glass rim contour
    sctx.strokeStyle = rgba(mixRgb(q, PURE_WHITE, 0.35), 0.55);
    sctx.lineWidth = 1;
    sctx.stroke();


    // Warm filament inner spark
    const filGrad = sctx.createRadialGradient(cx, 34, 0.5, cx, 34, 7.5);
    filGrad.addColorStop(0, rgba(PURE_WHITE, 0.96));
    filGrad.addColorStop(0.55, rgba(WARM_FILAMENT, 0.5));
    filGrad.addColorStop(1, rgba(WARM_FILAMENT, 0));
    sctx.fillStyle = filGrad;
    sctx.beginPath();
    sctx.arc(cx, 34, 7.5, 0, TWO_PI);
    sctx.fill();


    // Crisp specular glass reflection arc on upper-left cheek
    sctx.strokeStyle = rgba(PURE_WHITE, 0.78);
    sctx.lineWidth = 2.1;
    sctx.lineCap = 'round';
    sctx.beginPath();
    sctx.moveTo(cx - 7.2, 29.5);
    sctx.quadraticCurveTo(cx - 9.4, 37.5, cx - 5.2, 44.5);
    sctx.stroke();
  });
}


function buildFairyBulbPalette(baseRgb: Rgb): [Rgb, Rgb, Rgb] {
  const hsl = rgbToHsl(baseRgb);
  if (hsl.s < 0.14) {
    // Near-white / neutral active color -> warm classic champagne fairy lights
    return [
      WARM_GOLD,
      mixRgb(WARM_FILAMENT, WARM_GOLD, 0.52),
      { r: 255, g: 194, b: 112 },
    ];
  }
  const primary = shiftLuminousRgb(baseRgb, 0, 0.56, 0.16);
  const warmTwin = mixRgb(primary, WARM_GOLD, 0.38);
  const harmonicTwin = shiftLuminousRgb(baseRgb, 26, 0.6, 0.18);
  return [primary, warmTwin, harmonicTwin];
}


function renderFairyLightsStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ExtraFxStroke,
  normPhase: number
): void {
  const nodes = stroke.nodes;
  const count = nodes.length;
  if (count === 0) return;


  const baseRadius = Math.max(4, stroke.size * 0.5);
  const strokeAlpha = clamp(stroke.opacity, 0.08, 1);
  const baseRgb = hexToRgb(stroke.color);
  const palette = buildFairyBulbPalette(baseRgb);


  // Pre-fetch cached bulb & halo sprites outside the inner loop
  const bulbSprites = [
    getFairyBulbSprite(palette[0]),
    getFairyBulbSprite(palette[1]),
    getFairyBulbSprite(palette[2]),
  ];
  const haloSprites = [
    getFairyHaloSprite(palette[0]),
    getFairyHaloSprite(palette[1]),
    getFairyHaloSprite(palette[2]),
  ];


  // 1. Delicate continuous dark evergreen wire connecting stroke nodes
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';


  const wireWidth = clamp(baseRadius * 0.15, 1.35, 3.6);
  if (count >= 2) {
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < count - 1; i++) {
      const curr = nodes[i];
      const next = nodes[i + 1];
      const midX = (curr.x + next.x) * 0.5;
      const midY = (curr.y + next.y) * 0.5;
      ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
    }
    const last = nodes[count - 1];
    ctx.lineTo(last.x, last.y);


    ctx.strokeStyle = `rgba(20, 44, 30, ${(strokeAlpha * 0.92).toFixed(3)})`;
    ctx.lineWidth = wireWidth;
    ctx.stroke();


    // Fine twisted evergreen highlight thread
    ctx.strokeStyle = `rgba(68, 114, 82, ${(strokeAlpha * 0.42).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.7, wireWidth * 0.42);
    ctx.stroke();
  } else {
    // Single-tap fairy light stub
    const n0 = nodes[0];
    ctx.fillStyle = `rgba(20, 44, 30, ${(strokeAlpha * 0.9).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(n0.x, n0.y, wireWidth * 0.85, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();


  // 2. Spaced glass teardrop bulbs + asynchronous twinkling incandescent halos
  for (let i = 0; i < count; i++) {
    const node = nodes[i];
    const pressure = clamp(node.p || 0.7, 0.25, 1);
    const bulbSize = Math.max(10, baseRadius * (0.95 + pressure * 0.52));


    const colorIdx = Math.floor(hash(node.s, 1.3) * 3) % 3;
    const bulbSprite = bulbSprites[colorIdx];
    const haloSprite = haloSprites[colorIdx];


    const phaseOffset = hash(node.s, 2.7) * TWO_PI;
    const freqRoll = hash(node.s, 3.9);
    const twinkleFreq = freqRoll < 0.35 ? 1 : freqRoll < 0.8 ? 2 : 3;
    const wave = 0.5 + 0.5 * Math.sin(normPhase * twinkleFreq + phaseOffset);
    const twinkle = 0.34 + 0.66 * wave * wave;


    // Gentle alternating dangle angle off the wire + subtle sway
    const sideSign = i % 2 === 0 ? 1 : -1;
    const baseTilt = sideSign * (0.22 + hash(node.s, 4.5) * 0.32);
    const sway = Math.sin(normPhase + phaseOffset) * 0.055;
    const angle = baseTilt + sway;


    // Bulb sprite socket is at (32, 10) in a 64x64 sprite; filament center is at (32, 35)
    const scale = bulbSize / 34;
    const drawW = 64 * scale;
    const drawH = 64 * scale;


    if (bulbSprite) {
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = strokeAlpha * (0.82 + 0.18 * twinkle);
      ctx.drawImage(bulbSprite, -drawW * 0.5, -10 * scale, drawW, drawH);
      ctx.restore();
    }


    if (haloSprite) {
      // Transform filament center into world coordinates without extra save/rotate cost
      const filDist = 25 * scale;
      const fx = node.x - Math.sin(angle) * filDist;
      const fy = node.y + Math.cos(angle) * filDist;
      const haloR = bulbSize * (1.25 + 0.78 * twinkle);


      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = strokeAlpha * (0.34 + 0.64 * twinkle);
      ctx.drawImage(haloSprite, fx - haloR, fy - haloR, haloR * 2, haloR * 2);
      ctx.restore();
    }
  }
}


// ── 2. Drifting Snowfall Sprites & Renderer ──────────────────────────────────


function getSnowCrystalSprite(tintColor: Rgb): HTMLCanvasElement | null {
  const q = quantizeRgb(tintColor);
  const key = `sn_c_${rgbKey(q)}`;
  return getCachedSprite(key, 64, 64, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;


    // Soft icy aura behind crystal so it stays legible on both dark & pastel skies
    const aura = sctx.createRadialGradient(cx, cy, 2, cx, cy, 29);
    aura.addColorStop(0, rgba(PURE_WHITE, 0.55));
    aura.addColorStop(0.45, rgba(q, 0.24));
    aura.addColorStop(1, rgba(q, 0));
    sctx.fillStyle = aura;
    sctx.fillRect(0, 0, w, h);


    // Crisp 6-pointed snow crystal with delicate side chevrons
    sctx.save();
    sctx.translate(cx, cy);
    sctx.strokeStyle = rgba(PURE_WHITE, 0.96);
    sctx.lineCap = 'round';


    const armLen = 20;
    for (let i = 0; i < 6; i++) {
      sctx.save();
      sctx.rotate((i * Math.PI) / 3);


      // Primary branch
      sctx.lineWidth = 2.1;
      sctx.beginPath();
      sctx.moveTo(0, 0);
      sctx.lineTo(0, -armLen);
      sctx.stroke();


      // Inner chevron
      sctx.lineWidth = 1.5;
      sctx.beginPath();
      sctx.moveTo(-4.5, -13);
      sctx.lineTo(0, -9.5);
      sctx.lineTo(4.5, -13);
      sctx.stroke();


      // Outer chevron
      sctx.lineWidth = 1.25;
      sctx.beginPath();
      sctx.moveTo(-3.4, -18.2);
      sctx.lineTo(0, -15.2);
      sctx.lineTo(3.4, -18.2);
      sctx.stroke();


      sctx.restore();
    }


    // Frosted center hex core
    sctx.fillStyle = rgba(PURE_WHITE, 0.98);
    sctx.beginPath();
    sctx.arc(0, 0, 3.2, 0, TWO_PI);
    sctx.fill();
    sctx.restore();
  });
}


function getSnowBokehSprite(tintColor: Rgb): HTMLCanvasElement | null {
  const q = quantizeRgb(tintColor);
  const key = `sn_b_${rgbKey(q)}`;
  return getCachedSprite(key, 64, 64, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const grad = sctx.createRadialGradient(cx, cy, 1, cx, cy, 29);
    grad.addColorStop(0, rgba(PURE_WHITE, 0.94));
    grad.addColorStop(0.38, rgba(mixRgb(PURE_WHITE, q, 0.35), 0.72));
    grad.addColorStop(0.68, rgba(q, 0.28));
    grad.addColorStop(1, rgba(q, 0));
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, w, h);
  });
}


function renderSnowfallStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ExtraFxStroke,
  normPhase: number
): void {
  const nodes = stroke.nodes;
  const count = nodes.length;
  if (count === 0) return;


  const tNorm = normPhase / TWO_PI;
  const baseRadius = Math.max(4, stroke.size * 0.5);
  const strokeAlpha = clamp(stroke.opacity, 0.08, 1);
  const baseRgb = hexToRgb(stroke.color);
  const snowTint = mixRgb(baseRgb, ICE_TINT, 0.68);


  const crystalSprite = getSnowCrystalSprite(snowTint);
  const bokehSprite = getSnowBokehSprite(snowTint);
  if (!crystalSprite && !bokehSprite) return;


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';


  for (let i = 0; i < count; i++) {
    const node = nodes[i];
    const pressure = clamp(node.p || 0.7, 0.25, 1);


    // Emit 2 layered flakes per node (1 crisp crystal/bokeh foreground + 1 dreamy background bokeh)
    for (let layer = 0; layer < 2; layer++) {
      const saltBase = layer * 17.3;
      const offset = hash(node.s, 1.1 + saltBase);
      const u = (tNorm + offset) % 1;


      // Smooth fade-in and fade-out at u=0 and u=1 for seamless 4.0s looping
      const fade = Math.pow(Math.sin(u * Math.PI), 0.82);
      if (fade < 0.02) continue;


      const spreadX = (hash(node.s, 2.3 + saltBase) - 0.5) * baseRadius * 2.1;
      const spreadY = (hash(node.s, 3.7 + saltBase) - 0.5) * baseRadius * 1.1;


      const driftDist = baseRadius * (layer === 0 ? 3.2 : 2.1) * (0.75 + hash(node.s, 4.9 + saltBase) * 0.55);
      const swayFreq = hash(node.s, 5.7 + saltBase) > 0.5 ? 2 : 1;
      const swayPhase = hash(node.s, 6.4 + saltBase) * TWO_PI;
      const swayAmp = baseRadius * (0.28 + hash(node.s, 7.2 + saltBase) * 0.36);


      const fx = node.x + spreadX + Math.sin(normPhase * swayFreq + swayPhase) * swayAmp;
      const fy = node.y + spreadY + (u - 0.32) * driftDist;


      const isCrystal = layer === 0 && hash(node.s, 8.6) > 0.36;
      const sprite = isCrystal ? crystalSprite : bokehSprite;
      if (!sprite) continue;


      const sizeMult = layer === 0
        ? 0.42 + hash(node.s, 9.1) * 0.52
        : 0.34 + hash(node.s, 9.8) * 0.44;
      const flakeR = Math.max(3.5, baseRadius * sizeMult * (0.7 + pressure * 0.4));


      const alpha = strokeAlpha * fade * (layer === 0 ? 0.92 : 0.58);


      if (isCrystal) {
        const rotDir = hash(node.s, 10.4) > 0.5 ? 1 : -1;
        const rot = hash(node.s, 11.2) * TWO_PI + normPhase * rotDir;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, -flakeR, -flakeR, flakeR * 2, flakeR * 2);
        ctx.restore();
      } else {
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, fx - flakeR, fy - flakeR, flakeR * 2, flakeR * 2);
      }
    }
  }


  ctx.restore();
}


// ── 3. Cozy Cocoa Steam Sprites & Renderer ───────────────────────────────────


function getSteamPuffSprite(steamColor: Rgb): HTMLCanvasElement | null {
  const q = quantizeRgb(steamColor);
  const key = `st_p_${rgbKey(q)}`;
  return getCachedSprite(key, 96, 96, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;


    // Multi-lobed organic translucent wisp puff (4 soft offset lobes)
    const lobes: ReadonlyArray<[number, number, number, number]> = [
      [0, 2, 34, 0.38],
      [-11, -6, 26, 0.28],
      [12, -4, 24, 0.26],
      [2, -14, 22, 0.22],
    ];
    for (let i = 0; i < lobes.length; i++) {
      const [ox, oy, r, a] = lobes[i];
      const lx = cx + ox;
      const ly = cy + oy;
      const grad = sctx.createRadialGradient(lx, ly, 0, lx, ly, r);
      grad.addColorStop(0, rgba(q, a));
      grad.addColorStop(0.5, rgba(q, a * 0.48));
      grad.addColorStop(1, rgba(q, 0));
      sctx.fillStyle = grad;
      sctx.beginPath();
      sctx.arc(lx, ly, r, 0, TWO_PI);
      sctx.fill();
    }
  });
}


function getSteamCurlSprite(steamColor: Rgb): HTMLCanvasElement | null {
  const q = quantizeRgb(steamColor);
  const key = `st_c_${rgbKey(q)}`;
  return getCachedSprite(key, 96, 96, (sctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;


    // Soft S-curved vapor wisp built from overlapping elliptical puffs along a curl
    const knots: ReadonlyArray<[number, number, number, number]> = [
      [-6, 18, 22, 0.26],
      [4, 4, 26, 0.34],
      [-5, -10, 24, 0.28],
      [5, -22, 18, 0.18],
    ];
    for (let i = 0; i < knots.length; i++) {
      const [ox, oy, r, a] = knots[i];
      const lx = cx + ox;
      const ly = cy + oy;
      const grad = sctx.createRadialGradient(lx, ly, 0, lx, ly, r);
      grad.addColorStop(0, rgba(q, a));
      grad.addColorStop(0.55, rgba(q, a * 0.42));
      grad.addColorStop(1, rgba(q, 0));
      sctx.fillStyle = grad;
      sctx.beginPath();
      sctx.arc(lx, ly, r, 0, TWO_PI);
      sctx.fill();
    }
  });
}


function renderSteamStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ExtraFxStroke,
  normPhase: number
): void {
  const nodes = stroke.nodes;
  const count = nodes.length;
  if (count === 0) return;


  const tNorm = normPhase / TWO_PI;
  const baseRadius = Math.max(5, stroke.size * 0.5);
  const strokeAlpha = clamp(stroke.opacity, 0.08, 1);
  const baseRgb = hexToRgb(stroke.color);
  const steamTint = mixRgb(baseRgb, WARM_STEAM, 0.56);


  const puffSprite = getSteamPuffSprite(steamTint);
  const curlSprite = getSteamCurlSprite(steamTint);
  if (!puffSprite && !curlSprite) return;


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';


  for (let i = 0; i < count; i++) {
    const node = nodes[i];
    const pressure = clamp(node.p || 0.7, 0.25, 1);


    // Root a faint continuous trail at the painted surface. The expanding
    // particles follow it upward, so a pause never leaves disconnected fog.
    const drift = normPhase + hash(node.s, 4.5) * TWO_PI;
    const reach = baseRadius * (2.65 + .63 * pressure);
    const sway = baseRadius * .44;
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(steamTint, strokeAlpha * .16);
    ctx.lineWidth = Math.max(.8, baseRadius * .105);
    ctx.beginPath();
    ctx.moveTo(node.x, node.y);
    for(let k=1;k<=12;k++){
      const t=k/12;
      ctx.lineTo(node.x+sway*Math.sin(t*7.8-drift)*t, node.y-reach*t);
    }
    ctx.stroke();

    // 2 staggered rising wisp puffs per node for a continuous silky curl
    for (let wIdx = 0; wIdx < 2; wIdx++) {
      const salt = wIdx * 13.7;
      const offset = (hash(node.s, 1.4 + salt) + wIdx * 0.5) % 1;
      const u = (tNorm + offset) % 1;


      // Smooth bell-curve fade: 0 at u=0 and u=1, peaking gently near u=0.45
      const bell = Math.sin(u * Math.PI);
      const fade = bell * bell;
      if (fade < 0.015) continue;


      const riseDist = baseRadius * (2.6 + hash(node.s, 2.8 + salt) * 1.6);
      const curlPhase = hash(node.s, 3.6 + salt) * TWO_PI;
      const curlAmp = baseRadius * (0.42 + hash(node.s, 4.2 + salt) * 0.46) * (0.35 + u * 0.9);
      const driftX = (hash(node.s, 5.1 + salt) - 0.5) * baseRadius * 0.7;


      const wx =
        node.x +
        driftX +
        Math.sin(u * TWO_PI + curlPhase) * curlAmp +
        Math.sin(normPhase + curlPhase) * baseRadius * 0.12;
      const wy = node.y - u * riseDist;


      // Subtle expansion as steam rises and disperses
      const expand = 0.38 + u * 0.94;
      const wispR = baseRadius * expand * (0.85 + pressure * 0.42);


      const sprite = wIdx === 0 ? curlSprite || puffSprite : puffSprite || curlSprite;
      if (!sprite) continue;


      const rot = (hash(node.s, 6.9 + salt) - 0.5) * 0.8 + Math.sin(u * TWO_PI + curlPhase) * 0.28;
      const alpha = strokeAlpha * fade * (0.48 + pressure * 0.2);


      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, -wispR, -wispR * 1.15, wispR * 2, wispR * 2.3);
      ctx.restore();
    }
  }


  ctx.restore();
}


// ── 4. Northern Lights (Aurora) Sprites & Renderer ───────────────────────────


function getAuroraRibbonSprite(lowerColor: Rgb, upperColor: Rgb): HTMLCanvasElement | null {
  const ql = quantizeRgb(lowerColor);
  const qu = quantizeRgb(upperColor);
  const key = `au_r_${rgbKey(ql)}_${rgbKey(qu)}`;
  return getCachedSprite(key, 64, 96, (sctx, w, h) => {
    // 1. Vertical curtain gradient (bright lower edge fading upward into ethereal upper hue)
    const vGrad = sctx.createLinearGradient(0, h, 0, 0);
    vGrad.addColorStop(0, rgba(ql, 0));
    vGrad.addColorStop(0.14, rgba(mixRgb(ql, PURE_WHITE, 0.24), 0.72));
    vGrad.addColorStop(0.32, rgba(ql, 0.56));
    vGrad.addColorStop(0.64, rgba(qu, 0.28));
    vGrad.addColorStop(0.88, rgba(qu, 0.08));
    vGrad.addColorStop(1, rgba(qu, 0));
    sctx.fillStyle = vGrad;
    sctx.fillRect(0, 0, w, h);


    // 2. Subtle vertical luminous curtain striations
    const rays: ReadonlyArray<[number, number, number]> = [
      [w * 0.34, 4.5, 0.22],
      [w * 0.5, 6.0, 0.3],
      [w * 0.66, 4.0, 0.2],
    ];
    for (let i = 0; i < rays.length; i++) {
      const [rx, rw, ra] = rays[i];
      const rayGrad = sctx.createLinearGradient(0, h * 0.9, 0, h * 0.08);
      rayGrad.addColorStop(0, rgba(ql, 0));
      rayGrad.addColorStop(0.18, rgba(mixRgb(ql, PURE_WHITE, 0.4), ra));
      rayGrad.addColorStop(0.55, rgba(qu, ra * 0.45));
      rayGrad.addColorStop(1, rgba(qu, 0));
      sctx.fillStyle = rayGrad;
      sctx.fillRect(rx - rw * 0.5, 0, rw, h);
    }


    // 3. Soft horizontal feathering mask so adjacent ribbons blend seamlessly
    sctx.globalCompositeOperation = 'destination-in';
    const hMask = sctx.createLinearGradient(0, 0, w, 0);
    hMask.addColorStop(0, 'rgba(255,255,255,0)');
    hMask.addColorStop(0.24, 'rgba(255,255,255,0.68)');
    hMask.addColorStop(0.5, 'rgba(255,255,255,1)');
    hMask.addColorStop(0.76, 'rgba(255,255,255,0.68)');
    hMask.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = hMask;
    sctx.fillRect(0, 0, w, h);
  });
}


function buildAuroraPalette(baseRgb: Rgb): [Rgb, Rgb, Rgb] {
  const hsl = rgbToHsl(baseRgb);
  if (hsl.s < 0.14) {
    // Classic Northern Lights emerald -> teal -> violet when active color is white/neutral
    return [AURORA_EMERALD, AURORA_TEAL, AURORA_VIOLET];
  }
  const emeraldShift = mixRgb(shiftLuminousRgb(baseRgb, -22, 0.54, 0.22), AURORA_EMERALD, 0.34);
  const tealShift = mixRgb(shiftLuminousRgb(baseRgb, 14, 0.56, 0.24), AURORA_TEAL, 0.3);
  const violetShift = mixRgb(shiftLuminousRgb(baseRgb, 64, 0.56, 0.22), AURORA_VIOLET, 0.36);
  return [emeraldShift, tealShift, violetShift];
}


function renderAuroraStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ExtraFxStroke,
  normPhase: number
): void {
  const nodes = stroke.nodes;
  const count = nodes.length;
  if (count === 0) return;


  const baseRadius = Math.max(6, stroke.size * 0.5);
  const strokeAlpha = clamp(stroke.opacity, 0.08, 1);
  const baseRgb = hexToRgb(stroke.color);
  const [colEmerald, colTeal, colViolet] = buildAuroraPalette(baseRgb);


  const ribbons = [
    getAuroraRibbonSprite(colEmerald, colTeal),
    getAuroraRibbonSprite(colTeal, colViolet),
    getAuroraRibbonSprite(colEmerald, colViolet),
  ];


  const strokePhase = hash(stroke.seed || 1, 7.3) * TWO_PI;


  ctx.save();
  ctx.globalCompositeOperation = 'lighter';


  for (let i = 0; i < count; i++) {
    const node = nodes[i];
    const pressure = clamp(node.p || 0.72, 0.28, 1);


    // Soft end-cap taper so aurora ribbons feather gracefully at stroke start/end
    const endTaper =
      count <= 2
        ? 1
        : Math.min(1, Math.min(i + 1, count - i) / Math.min(4, count * 0.35));


    const nodePhase = hash(node.s, 2.1) * TWO_PI;
    const wave = Math.sin(normPhase - i * 0.38 + strokePhase);
    const ripple = Math.sin(normPhase * 2 + i * 0.74 + nodePhase);


    // Harmoniously cycle ribbon color band along the stroke and over phaseRad
    const bandValue = 0.5 + 0.5 * Math.sin(normPhase + i * 0.26 + strokePhase);
    // Blend neighboring bands continuously to avoid a sudden color switch.
    const band = Math.min(1, Math.floor(bandValue * 2));
    const blend = bandValue * 2 - band;


    const ribbonW = baseRadius * (1.75 + pressure * 0.65);
    const ribbonH = baseRadius * (2.9 + pressure * 1.15 + wave * 0.55 + ripple * 0.24);


    const ax = node.x + ripple * baseRadius * 0.18;
    const ay = node.y + wave * baseRadius * 0.32;
    const tilt = Math.sin(normPhase + i * 0.24 + strokePhase) * 0.11;


    const shimmer = 0.26 + 0.34 * (0.5 + 0.5 * wave) + 0.12 * (0.5 + 0.5 * ripple);
    const alpha = strokeAlpha * endTaper * shimmer;


    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(tilt);
    for (let offset = 0; offset <= 1; offset++) {
      const sprite = ribbons[band + offset];
      if (!sprite) continue;
      ctx.globalAlpha = alpha * (offset ? blend : 1 - blend);
      ctx.drawImage(sprite, -ribbonW * 0.5, -ribbonH * 0.78, ribbonW, ribbonH);
    }
    ctx.restore();
  }


  ctx.restore();
}


// ── Public Unified Dispatcher ────────────────────────────────────────────────


/**
 * Renders a single Extra Animated FX stroke at loop phase `phaseRad` in [0, 2*PI).
 */
export function renderExtraAnimatedFxStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ExtraFxStroke,
  phaseRad: number
): void {
  if (!stroke || !stroke.nodes || stroke.nodes.length === 0) return;
  const normPhase = ((phaseRad % TWO_PI) + TWO_PI) % TWO_PI;


  switch (stroke.type) {
    case 'fairylights':
      renderFairyLightsStroke(ctx, stroke, normPhase);
      break;
    case 'snowfall':
      renderSnowfallStroke(ctx, stroke, normPhase);
      break;
    case 'steam':
      renderSteamStroke(ctx, stroke, normPhase);
      break;
    case 'aurora':
      renderAuroraStroke(ctx, stroke, normPhase);
      break;
  }
}