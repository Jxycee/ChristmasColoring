/**
 * High-Craft Brush Expansion Pack — Wave 2 (16 Studio-Grade Procedural Brushes)
 * Self-contained, zero-dependency HTML5 Canvas2D module for iPad + Apple Pencil.
 *
 * Celebrates Christmas, Holiday Baking, Cozy Pets, and 2000s Fall/Halloween:
 *   1. highlighter    — Crisp angled translucent chisel marker (clean layering, zero muddy dots)
 *   2. stipple        — Fine storybook pointillism dot clusters scaled by pressure & tilt
 *   3. splatter       — Expressive directional watercolor droplets & fine mist spray
 *   4. rainbowpencil  — Multicolor magic pencil cycling 4 harmonious pastel/rainbow tones + paper tooth
 *   5. neonmarker     — Classic 2000s Jelly Roll milky neon gel stroke with outer glow & white filament
 *   6. rosegold       — Warm champagne-rose metallic sheen with curved specular highlight & micro-glint
 *   7. copper         — Burnished reddish-bronze metallic sheen with warm dark patina rim
 *   8. sequins        — Overlapping circular shimmering paillettes with specular crescents & contact rim
 *   9. brick          — Staggered rustic hearth brick aligned to world-space grid with mortar & terracotta
 *  10. cobblestone    — Organic rounded stone pavers with soft mortar shadow gaps
 *  11. flannel        — Authentic 2000s woven tartan plaid (world-space warp/weft bands + shadow threads)
 *  12. sherpa         — Fluffy curling shearling fleece tufts with soft shadow dimples
 *  13. holly          — Detailed scalloped evergreen holly leaf pairs + glossy 3-berry red clusters
 *  14. gingerbread    — Warm porous baked-cookie crumb texture with toasted edge speckles
 *  15. spookyweb      — Delicate gossamer radial & curved silk spiderweb filaments
 *  16. bats           — Scattered soaring stylized bat silhouettes with wingspan & tilt variation
 */


export type Wave2BrushType =
  | 'highlighter'
  | 'stipple'
  | 'splatter'
  | 'rainbowpencil'
  | 'neonmarker'
  | 'rosegold'
  | 'copper'
  | 'sequins'
  | 'brick'
  | 'cobblestone'
  | 'flannel'
  | 'sherpa'
  | 'holly'
  | 'gingerbread'
  | 'spookyweb'
  | 'bats';


export interface Wave2BrushPoint {
  x: number;
  y: number;
  pressure: number;
  tiltX: number;
  tiltY: number;
  pointerType: string;
}


export interface Wave2BrushState {
  distCarry: number;
  stampIndex: number;
  hasStamped: boolean;
  seed: number;
  smoothAngle: number;
  angleInit: boolean;
}


interface Rgb {
  r: number;
  g: number;
  b: number;
}


interface Hsl {
  h: number; // [0, 1)
  s: number; // [0, 1]
  l: number; // [0, 1]
}


const WAVE2_BRUSH_SET: ReadonlySet<string> = new Set<Wave2BrushType>([
  'highlighter',
  'stipple',
  'splatter',
  'rainbowpencil',
  'neonmarker',
  'rosegold',
  'copper',
  'sequins',
  'brick',
  'cobblestone',
  'flannel',
  'sherpa',
  'holly',
  'gingerbread',
  'spookyweb',
  'bats',
]);


export function isWave2Brush(type: string): type is Wave2BrushType {
  return WAVE2_BRUSH_SET.has(type);
}


// ── MATH, HASHING & COLOR UTILITIES ─────────────────────────────────────────


const TAU = Math.PI * 2;
const WHITE: Rgb = { r: 255, g: 255, b: 255 };


function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}


function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}


function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}


function hashSeed(seed: number, salt: number): number {
  const s = Math.sin(seed * 91.3458 + salt * 47.453) * 43758.5453123;
  return s - Math.floor(s);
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
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}


function hexToRgb(hex: string): Rgb {
  const raw = hex.startsWith('#') ? hex.slice(1) : hex;
  const clean =
    raw.length === 3
      ? raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2]
      : raw.padEnd(6, '0').slice(0, 6);
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) {
    return { r: 220, g: 80, b: 80 };
  }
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


function rgbToHsl(rgb: Rgb): Hsl {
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


function shiftHsl(rgb: Rgb, dhDeg: number, ds: number, dl: number): Rgb {
  const hsl = rgbToHsl(rgb);
  return hslToRgb(
    hsl.h + dhDeg / 360,
    clamp(hsl.s + ds, 0, 1),
    clamp(hsl.l + dl, 0.04, 0.98)
  );
}


function rgba(c: Rgb, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${clamp(a, 0, 1).toFixed(3)})`;
}


// ── APPLE PENCIL PRESSURE, TILT & ANGLE SMOOTHING ───────────────────────────


function resolvePressure(p: Wave2BrushPoint, enabled: boolean): number {
  if (!enabled) return 0.78;
  if (p.pointerType === 'pen') {
    return clamp(p.pressure > 0 ? p.pressure : 0.5, 0.08, 1);
  }
  const raw = p.pressure > 0 && p.pressure !== 0.5 ? p.pressure : 0.72;
  return clamp(raw, 0.15, 1);
}


function resolveTiltMag(p: Wave2BrushPoint): number {
  return clamp(Math.hypot(p.tiltX, p.tiltY) / 60, 0, 1);
}


function resolveTiltAngle(p: Wave2BrushPoint, fallback: number): number {
  const mag = Math.hypot(p.tiltX, p.tiltY);
  if (mag < 3) return fallback;
  return Math.atan2(p.tiltY, p.tiltX);
}


function wrapAngleDiff(target: number, current: number): number {
  let d = target - current;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}


function updateSmoothAngle(
  state: Wave2BrushState,
  dx: number,
  dy: number,
  dist: number
): number {
  if (dist > 0.35) {
    const raw = Math.atan2(dy, dx);
    if (!state.angleInit) {
      state.smoothAngle = raw;
      state.angleInit = true;
    } else {
      const diff = wrapAngleDiff(raw, state.smoothAngle);
      state.smoothAngle += diff * 0.32;
    }
  } else if (!state.angleInit) {
    state.smoothAngle = -0.35;
  }
  return state.smoothAngle;
}


// ── 1. HIGHLIGHTER — CRISP ANGLED TRANSLUCENT CHISEL MARKER ─────────────────


function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  hw: number,
  hh: number,
  cr: number
): void {
  const r = Math.min(cr, hw, hh);
  ctx.beginPath();
  ctx.moveTo(-hw + r, -hh);
  ctx.lineTo(hw - r, -hh);
  ctx.quadraticCurveTo(hw, -hh, hw, -hh + r);
  ctx.lineTo(hw, hh - r);
  ctx.quadraticCurveTo(hw, hh, hw - r, hh);
  ctx.lineTo(-hw + r, hh);
  ctx.quadraticCurveTo(-hw, hh, -hw, hh - r);
  ctx.lineTo(-hw, -hh + r);
  ctx.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  ctx.closePath();
}


function renderHighlighterSegment(
  ctx: CanvasRenderingContext2D,
  from: Wave2BrushPoint,
  to: Wave2BrushPoint,
  baseRadius: number,
  opacity: number,
  flow: number,
  baseRgb: Rgb,
  pressureSensitivity: boolean,
  state: Wave2BrushState
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);


  const p0 = resolvePressure(from, pressureSensitivity);
  const p1 = resolvePressure(to, pressureSensitivity);
  const pMid = (p0 + p1) * 0.5;
  const tiltMag = (resolveTiltMag(from) + resolveTiltMag(to)) * 0.5;


  // Classic ergonomic chisel tilt (~-32°), gently responsive to Apple Pencil tilt
  const chiselAngle = -0.56 + (tiltMag > 0.12 ? clamp(to.tiltX * 0.008, -0.35, 0.35) : 0);
  const cosA = Math.cos(chiselAngle);
  const sinA = Math.sin(chiselAngle);


  // Crisp translucent ink color (slightly luminous so it reads like real highlighter)
  const hsl = rgbToHsl(baseRgb);
  const inkRgb = hslToRgb(
    hsl.h,
    clamp(hsl.s * 1.12 + 0.06, 0.25, 1),
    clamp(hsl.l, 0.42, 0.78)
  );
  const edgeRgb = shiftHsl(inkRgb, 0, 0.08, -0.08);


  const halfLen = Math.max(3, baseRadius * (0.95 + pMid * 0.35));
  const halfThick = Math.max(1.4, baseRadius * (0.26 + tiltMag * 0.12));
  const cornerR = halfThick * 0.34;
  // Clean translucent alpha so repeated passes build up cleanly without muddiness
  const alpha = clamp(opacity * flow * 0.34, 0.04, 0.52);


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';


  if (dist < 0.6) {
    // Crisp single chisel tap
    if (!state.hasStamped) {
      ctx.translate(from.x, from.y);
      ctx.rotate(chiselAngle);
      ctx.fillStyle = rgba(inkRgb, alpha);
      drawRoundedRectPath(ctx, halfLen, halfThick, cornerR);
      ctx.fill();


      ctx.strokeStyle = rgba(edgeRgb, alpha * 0.45);
      ctx.lineWidth = Math.max(0.7, halfThick * 0.18);
      ctx.stroke();


      state.hasStamped = true;
      state.stampIndex += 1;
    }
    ctx.restore();
    return;
  }


  // Swept parallelogram ribbon between chisel nib endpoints (zero stepping dots!)
  const nx = cosA * halfLen;
  const ny = sinA * halfLen;
  const tx = -sinA * halfThick;
  const ty = cosA * halfThick;


  // Build swept body along the major nib axis with smooth perpendicular thickness
  const a0x = from.x - nx;
  const a0y = from.y - ny;
  const b0x = from.x + nx;
  const b0y = from.y + ny;
  const a1x = to.x - nx;
  const a1y = to.y - ny;
  const b1x = to.x + nx;
  const b1y = to.y + ny;


  // Determine which side of the nib leads along the motion vector
  const cross = nx * dy - ny * dx;
  const sign = cross >= 0 ? 1 : -1;


  ctx.fillStyle = rgba(inkRgb, alpha);
  ctx.beginPath();
  ctx.moveTo(a0x - tx * sign, a0y - ty * sign);
  ctx.lineTo(b0x - tx * sign, b0y - ty * sign);
  ctx.lineTo(b0x + tx * sign, b0y + ty * sign);
  ctx.lineTo(b1x + tx * sign, b1y + ty * sign);
  ctx.lineTo(a1x + tx * sign, a1y + ty * sign);
  ctx.lineTo(a1x - tx * sign, a1y - ty * sign);
  ctx.closePath();
  ctx.fill();


  // Subtle crisp ink edge rails along the outer chisel edges (authentic marker capillary pooling)
  ctx.strokeStyle = rgba(edgeRgb, alpha * 0.42);
  ctx.lineWidth = Math.max(0.75, halfThick * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a0x, a0y);
  ctx.lineTo(a1x, a1y);
  ctx.moveTo(b0x, b0y);
  ctx.lineTo(b1x, b1y);
  ctx.stroke();


  // Crisp rounded start cap on the very first segment
  if (!state.hasStamped) {
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(chiselAngle);
    ctx.fillStyle = rgba(inkRgb, alpha * 0.65);
    drawRoundedRectPath(ctx, halfLen, halfThick, cornerR);
    ctx.fill();
    ctx.restore();
    state.hasStamped = true;
  }


  state.stampIndex += 1;
  ctx.restore();
}


// ── 2. STIPPLE — FINE STORYBOOK POINTILLISM DOT CLUSTERS ────────────────────


function stampStipple(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  pressure: number,
  tiltMag: number,
  tiltAngle: number,
  opacity: number,
  flow: number,
  baseRgb: Rgb,
  seed: number
): void {
  const dotCount = Math.max(5, Math.round((6 + radius * 0.55) * (0.45 + pressure * 0.95) * (0.55 + flow * 0.55)));
  const stretch = 1 + tiltMag * 0.88;
  const cosT = Math.cos(tiltAngle);
  const sinT = Math.sin(tiltAngle);


  const deepRgb = shiftHsl(baseRgb, 0, 0.06, -0.14);
  const liftRgb = shiftHsl(baseRgb, 4, -0.08, 0.14);


  ctx.save();
  for (let i = 0; i < dotCount; i++) {
    const h1 = hashSeed(seed, i * 3.17 + 1.1);
    const h2 = hashSeed(seed, i * 5.29 + 2.7);
    const h3 = hashSeed(seed, i * 7.13 + 4.3);
    const h4 = hashSeed(seed, i * 11.07 + 6.9);


    // Soft bell-curve radial distribution (storybook stippling density)
    const radial = Math.pow(h1, 0.68) * radius;
    const theta = h2 * TAU;
    const lx = Math.cos(theta) * radial * stretch;
    const ly = Math.sin(theta) * radial / Math.sqrt(stretch);


    const dx = lx * cosT - ly * sinT;
    const dy = lx * sinT + ly * cosT;


    const dotR = clamp(
      (0.55 + h3 * 1.15) * (0.55 + radius * 0.032) * (0.65 + pressure * 0.55),
      0.45,
      Math.max(1.2, radius * 0.16)
    );


    // Subtle tonal depth across dots
    const toneRgb = h4 < 0.25 ? deepRgb : h4 > 0.84 ? liftRgb : baseRgb;
    const edgeFade = 1 - (radial / (radius + 0.001)) * 0.35;
    const dotAlpha = opacity * (0.52 + h3 * 0.45) * edgeFade;


    ctx.fillStyle = rgba(toneRgb, dotAlpha);
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, dotR, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}


// ── 3. SPLATTER — DIRECTIONAL WATERCOLOR DROPLETS & FINE MIST SPRAY ─────────


function stampSplatter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strokeAngle: number,
  velocity: number,
  pressure: number,
  opacity: number,
  flow: number,
  baseRgb: Rgb,
  seed: number
): void {
  const speedNorm = clamp(velocity / 26, 0, 1.35);
  const cosA = Math.cos(strokeAngle);
  const sinA = Math.sin(strokeAngle);


  const rimRgb = shiftHsl(baseRgb, -4, 0.12, -0.14);
  const washRgb = shiftHsl(baseRgb, 4, -0.04, 0.12);


  ctx.save();


  // Tier 1: Hero directional watercolor droplets (1–3)
  const heroCount = Math.max(1, Math.round(1 + pressure * 1.8 + speedNorm * 0.7));
  for (let i = 0; i < heroCount; i++) {
    const h1 = hashSeed(seed, i * 4.1 + 1);
    const h2 = hashSeed(seed, i * 6.7 + 2);
    const h3 = hashSeed(seed, i * 9.3 + 3);
    const h4 = hashSeed(seed, i * 13.1 + 4);


    const spreadAngle = strokeAngle + (h1 - 0.5) * (1.25 - speedNorm * 0.35);
    const fling = radius * (0.18 + h2 * (1.15 + speedNorm * 0.95));
    const px = x + Math.cos(spreadAngle) * fling;
    const py = y + Math.sin(spreadAngle) * fling;


    const dropR = Math.max(1.4, radius * (0.14 + h3 * 0.24) * (0.7 + pressure * 0.45));
    const elong = 1 + speedNorm * (0.35 + h4 * 0.55);
    const dropTone = shiftHsl(baseRgb, (h4 - 0.5) * 14, 0.04, (h2 - 0.5) * 0.1);
    const a = opacity * flow * (0.52 + h3 * 0.36);


    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(spreadAngle);


    // Translucent watercolor pool with subtle pigment-edge bloom
    const grad = ctx.createRadialGradient(-dropR * 0.2, -dropR * 0.15, dropR * 0.1, 0, 0, dropR * elong);
    grad.addColorStop(0, rgba(washRgb, a * 0.55));
    grad.addColorStop(0.68, rgba(dropTone, a * 0.78));
    grad.addColorStop(1, rgba(rimRgb, a * 0.96));


    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, dropR * elong, dropR * (0.85 + h1 * 0.2), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }


  // Tier 2: Mid-size expressive spatter flecks (4–9)
  const midCount = Math.round(4 + pressure * 4 + speedNorm * 2);
  for (let i = 0; i < midCount; i++) {
    const h1 = hashSeed(seed, i * 5.7 + 31);
    const h2 = hashSeed(seed, i * 8.3 + 47);
    const h3 = hashSeed(seed, i * 11.9 + 59);


    const cone = (h1 - 0.5) * 1.9;
    const distR = radius * (0.35 + Math.pow(h2, 0.75) * (1.7 + speedNorm * 1.1));
    const ang = strokeAngle + cone;
    const px = x + Math.cos(ang) * distR;
    const py = y + Math.sin(ang) * distR;
    const r = Math.max(0.8, radius * (0.045 + h3 * 0.095));


    ctx.fillStyle = rgba(h3 > 0.5 ? baseRgb : rimRgb, opacity * flow * (0.45 + h3 * 0.4));
    ctx.beginPath();
    ctx.ellipse(px, py, r * (1 + speedNorm * 0.4), r * 0.85, ang, 0, TAU);
    ctx.fill();
  }


  // Tier 3: Fine airborne mist spray (8–16 micro-specks)
  const mistCount = Math.round(8 + radius * 0.28 + speedNorm * 6);
  for (let i = 0; i < mistCount; i++) {
    const h1 = hashSeed(seed, i * 3.9 + 101);
    const h2 = hashSeed(seed, i * 7.1 + 137);
    const h3 = hashSeed(seed, i * 12.7 + 173);


    const forward = (h1 - 0.25) * radius * (2.2 + speedNorm * 1.4);
    const lateral = (h2 - 0.5) * radius * 2.4;
    const px = x + cosA * forward - sinA * lateral;
    const py = y + sinA * forward + cosA * lateral;
    const r = clamp(0.45 + h3 * 1.15, 0.45, 1.8);


    ctx.fillStyle = rgba(baseRgb, opacity * flow * (0.22 + h3 * 0.36));
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
  }


  ctx.restore();
}


// ── 4. RAINBOW PENCIL — MULTICOLOR MAGIC PENCIL + PAPER TOOTH ───────────────


function evaluateMagicPencilColor(baseRgb: Rgb, phase: number): Rgb {
  const baseHsl = rgbToHsl(baseRgb);
  // Build 4 harmonious rainbow/pastel tones anchored to the active color
  const sat = clamp(Math.max(baseHsl.s, 0.62), 0.58, 0.9);
  const lit = clamp(baseHsl.l < 0.28 ? 0.62 : baseHsl.l > 0.82 ? 0.72 : baseHsl.l, 0.48, 0.76);


  const stops: [Rgb, Rgb, Rgb, Rgb] = [
    hslToRgb(baseHsl.h, sat, lit),
    hslToRgb(baseHsl.h + 0.19, clamp(sat + 0.04, 0.55, 0.92), clamp(lit + 0.04, 0.52, 0.8)),
    hslToRgb(baseHsl.h + 0.44, clamp(sat - 0.03, 0.52, 0.88), clamp(lit + 0.02, 0.5, 0.78)),
    hslToRgb(baseHsl.h + 0.72, clamp(sat + 0.02, 0.55, 0.9), clamp(lit + 0.03, 0.52, 0.79)),
  ];


  const wrapped = ((phase % 4) + 4) % 4;
  const idx0 = Math.floor(wrapped) % 4;
  const idx1 = (idx0 + 1) % 4;
  const f = wrapped - Math.floor(wrapped);
  // Smoothstep blend for silky transitions
  const smooth = f * f * (3 - 2 * f);
  return mixRgb(stops[idx0], stops[idx1], smooth);
}


function stampRainbowPencil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  pressure: number,
  tiltMag: number,
  tiltAngle: number,
  opacity: number,
  flow: number,
  baseRgb: Rgb,
  stampIndex: number,
  seed: number
): void {
  // Smooth cycle across 4 tones along stroke + gentle marbled core offset
  const basePhase = stampIndex * 0.038 + (seed % 4);
  const stretch = 1 + tiltMag * 1.15;
  const cosT = Math.cos(tiltAngle);
  const sinT = Math.sin(tiltAngle);


  const grainSamples = Math.max(10, Math.min(44, Math.round(radius * 2.1 * (0.65 + pressure * 0.55))));
  // Higher pressure fills more of the cold-press paper valleys
  const paperThreshold = clamp(0.62 - pressure * 0.46, 0.12, 0.62);


  ctx.save();
  for (let i = 0; i < grainSamples; i++) {
    const h1 = hashSeed(seed, i * 4.31 + 1.3);
    const h2 = hashSeed(seed, i * 7.87 + 2.9);
    const h3 = hashSeed(seed, i * 11.23 + 5.1);


    const radial = Math.sqrt(h1) * radius;
    const ang = h2 * TAU;
    const lx = Math.cos(ang) * radial * stretch;
    const ly = Math.sin(ang) * radial / Math.sqrt(stretch);
    const wx = x + lx * cosT - ly * sinT;
    const wy = y + lx * sinT + ly * cosT;


    // World-space cold-press paper tooth (consistent across overlapping strokes!)
    const tooth =
      smoothNoise2D(wx * 0.42, wy * 0.42) * 0.68 +
      hash2(Math.floor(wx * 0.85), Math.floor(wy * 0.85)) * 0.32;
    if (tooth < paperThreshold) continue;


    // Real multi-core pencil marbling: opposite sides of the lead lean into adjacent rainbow tones
    const coreBias = (lx / (radius + 0.01)) * 0.42 + (h3 - 0.5) * 0.25;
    const pigmentRgb = evaluateMagicPencilColor(baseRgb, basePhase + coreBias);


    const grainLift = clamp((tooth - paperThreshold) / (1 - paperThreshold + 0.001), 0.15, 1);
    const edgeSoft = 1 - Math.pow(radial / (radius + 0.001), 1.8) * 0.45;
    const waxR = clamp(0.75 + h3 * 1.35 + radius * 0.045, 0.7, 3.2);
    const a = opacity * flow * grainLift * edgeSoft * (0.42 + pressure * 0.46);


    ctx.fillStyle = rgba(pigmentRgb, a);
    ctx.beginPath();
    ctx.ellipse(wx, wy, waxR * (1 + tiltMag * 0.4), waxR * 0.82, tiltAngle, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}


// ── 5. NEON MARKER — 2000s JELLY ROLL MILKY NEON GEL STROKE ─────────────────


function renderNeonMarkerSegment(
  ctx: CanvasRenderingContext2D,
  from: Wave2BrushPoint,
  to: Wave2BrushPoint,
  baseRadius: number,
  opacity: number,
  flow: number,
  baseRgb: Rgb,
  pressureSensitivity: boolean,
  state: Wave2BrushState
): void {
  const p0 = resolvePressure(from, pressureSensitivity);
  const p1 = resolvePressure(to, pressureSensitivity);
  const pMid = (p0 + p1) * 0.5;
  const r = Math.max(1.8, baseRadius * (0.55 + pMid * 0.55));


  // Push active color into vibrant 2000s Jelly Roll milky neon space
  const hsl = rgbToHsl(baseRgb);
  const neonGlow = hslToRgb(hsl.h, clamp(Math.max(hsl.s, 0.88), 0.85, 1), clamp(hsl.l, 0.48, 0.62));
  const milkyGel = mixRgb(
    hslToRgb(hsl.h, clamp(Math.max(hsl.s, 0.82), 0.8, 1), clamp(hsl.l + 0.12, 0.58, 0.78)),
    WHITE,
    0.22
  );
  const coreFilament = mixRgb(WHITE, neonGlow, 0.14);


  const effAlpha = clamp(opacity * (0.72 + flow * 0.28), 0.12, 1);


  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'source-over';


  const drawStrokeOrDot = (width: number, style: string) => {
    ctx.strokeStyle = style;
    ctx.fillStyle = style;
    ctx.lineWidth = width;
    if (Math.hypot(to.x - from.x, to.y - from.y) < 0.4) {
      ctx.beginPath();
      ctx.arc(from.x, from.y, width * 0.5, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
  };


  // Pass 1: Wide electric outer glow halo
  drawStrokeOrDot(r * 2.55, rgba(neonGlow, effAlpha * 0.16));
  // Pass 2: Mid saturated neon bloom band
  drawStrokeOrDot(r * 1.88, rgba(neonGlow, effAlpha * 0.36));
  // Pass 3: Milky 2000s gel-ink outer jacket
  drawStrokeOrDot(r * 1.24, rgba(milkyGel, effAlpha * 0.92));
  // Pass 4: Crisp luminous white inner filament
  drawStrokeOrDot(Math.max(1.1, r * 0.46), rgba(coreFilament, effAlpha * 0.96));


  state.hasStamped = true;
  state.stampIndex += 1;
  ctx.restore();
}


// ── 6. ROSE GOLD — CHAMPAGNE-ROSE METALLIC SHEEN + CURVED SPECULAR & GLINT ──


function stampRoseGold(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strokeAngle: number,
  opacity: number,
  baseRgb: Rgb,
  stampIndex: number,
  seed: number
): void {
  // Harmonize user tint subtly into authentic champagne-rose gold
  const champagneHi = mixRgb({ r: 255, g: 240, b: 233 }, mixRgb(baseRgb, WHITE, 0.72), 0.24);
  const roseBright = mixRgb({ r: 242, g: 190, b: 175 }, baseRgb, 0.28);
  const roseMid = mixRgb({ r: 214, g: 138, b: 126 }, baseRgb, 0.32);
  const roseDeep = mixRgb({ r: 122, g: 62, b: 58 }, shiftHsl(baseRgb, 0, 0.05, -0.32), 0.25);
  const warmBounce = mixRgb({ r: 236, g: 176, b: 152 }, baseRgb, 0.2);


  // Gentle organic shimmer wave along stroke
  const wave = Math.sin(stampIndex * 0.18 + seed * 0.1) * 0.08;


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(strokeAngle);


  // Cross-stroke metallic cylinder gradient
  const grad = ctx.createLinearGradient(0, -radius, 0, radius);
  grad.addColorStop(0, rgba(roseDeep, opacity * 0.95));
  grad.addColorStop(clamp(0.24 + wave, 0.14, 0.34), rgba(roseBright, opacity * 0.97));
  grad.addColorStop(clamp(0.42 + wave, 0.3, 0.54), rgba(champagneHi, opacity * 0.99));
  grad.addColorStop(0.68, rgba(roseMid, opacity * 0.96));
  grad.addColorStop(0.88, rgba(warmBounce, opacity * 0.92));
  grad.addColorStop(1, rgba(roseDeep, opacity * 0.88));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.92, radius, 0, 0, TAU);
  ctx.fill();


  // Subtle curved specular highlight arc hugging the upper shoulder
  ctx.strokeStyle = rgba(WHITE, opacity * 0.55);
  ctx.lineWidth = Math.max(0.8, radius * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, radius * 0.06, radius * 0.62, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();


  // Rhythmic champagne micro-glint
  const glintRoll = hashSeed(seed, stampIndex * 1.73);
  if (glintRoll > 0.86 && radius >= 4) {
    const gx = (hashSeed(seed, stampIndex * 3.1) - 0.5) * radius * 0.7;
    const gy = -radius * (0.28 + hashSeed(seed, stampIndex * 4.7) * 0.28);
    const arm = Math.max(2, radius * (0.24 + (glintRoll - 0.86) * 1.8));
    ctx.strokeStyle = rgba(WHITE, opacity * 0.88);
    ctx.lineWidth = Math.max(0.7, radius * 0.07);
    ctx.beginPath();
    ctx.moveTo(gx - arm, gy);
    ctx.lineTo(gx + arm, gy);
    ctx.moveTo(gx, gy - arm);
    ctx.lineTo(gx, gy + arm);
    ctx.stroke();


    ctx.fillStyle = rgba(champagneHi, opacity * 0.95);
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(0.9, arm * 0.26), 0, TAU);
    ctx.fill();
  }


  ctx.restore();
}


// ── 7. COPPER — BURNISHED REDDISH-BRONZE SHEEN + WARM DARK PATINA RIM ───────


function stampCopper(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strokeAngle: number,
  opacity: number,
  baseRgb: Rgb,
  stampIndex: number,
  seed: number
): void {
  const patinaRim = { r: 62, g: 24, b: 14 };
  const bronzeDeep = mixRgb({ r: 124, g: 46, b: 22 }, shiftHsl(baseRgb, -4, 0.06, -0.3), 0.24);
  const copperMid = mixRgb({ r: 194, g: 92, b: 46 }, baseRgb, 0.28);
  const copperBright = mixRgb({ r: 236, g: 146, b: 92 }, baseRgb, 0.22);
  const copperSpec = mixRgb({ r: 255, g: 228, b: 198 }, WHITE, 0.25);


  const shift = Math.cos(stampIndex * 0.22 + seed * 0.3) * 0.07;


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(strokeAngle);


  // Outer warm dark patina rim for antique kettle / lantern depth
  ctx.fillStyle = rgba(patinaRim, opacity * 0.72);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.98, radius * 1.05, 0, 0, TAU);
  ctx.fill();


  // Burnished reddish-bronze metallic body
  const grad = ctx.createLinearGradient(0, -radius * 0.94, 0, radius * 0.94);
  grad.addColorStop(0, rgba(bronzeDeep, opacity * 0.96));
  grad.addColorStop(clamp(0.26 + shift, 0.16, 0.36), rgba(copperBright, opacity * 0.98));
  grad.addColorStop(clamp(0.4 + shift, 0.3, 0.5), rgba(copperSpec, opacity * 0.98));
  grad.addColorStop(0.62, rgba(copperMid, opacity * 0.97));
  grad.addColorStop(0.86, rgba(bronzeDeep, opacity * 0.94));
  grad.addColorStop(1, rgba(patinaRim, opacity * 0.9));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.9, radius * 0.94, 0, 0, TAU);
  ctx.fill();


  // Subtle hammered-copper facet glint
  const h = hashSeed(seed, stampIndex * 2.91);
  if (h > 0.45) {
    const fx = (hashSeed(seed, stampIndex * 5.3) - 0.5) * radius * 0.45;
    const fy = -radius * (0.18 + hashSeed(seed, stampIndex * 7.1) * 0.32);
    ctx.fillStyle = rgba(copperSpec, opacity * 0.38);
    ctx.beginPath();
    ctx.ellipse(fx, fy, radius * 0.32, radius * 0.14, 0.15, 0, TAU);
    ctx.fill();
  }


  ctx.restore();
}


// ── 8. SEQUINS — OVERLAPPING CIRCULAR SHIMMERING PAILLETTES ─────────────────


function stampSequin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strokeAngle: number,
  opacity: number,
  baseRgb: Rgb,
  seed: number
): void {
  const h1 = hashSeed(seed, 1.3);
  const h2 = hashSeed(seed, 2.7);
  const h3 = hashSeed(seed, 4.1);
  const h4 = hashSeed(seed, 6.9);


  // Subtle hand-sewn scatter & tilt
  const jx = (h1 - 0.5) * radius * 0.28;
  const jy = (h2 - 0.5) * radius * 0.28;
  const seqR = Math.max(2.6, radius * (0.76 + h3 * 0.24));
  const tiltAngle = strokeAngle + (h4 - 0.5) * 0.95;
  const foreshorten = 0.84 + h3 * 0.16;


  // Per-paillette iridescent shimmer shift
  const hueShift = (h1 - 0.5) * 28;
  const litShift = (h2 - 0.5) * 0.16;
  const bodyRgb = shiftHsl(baseRgb, hueShift, 0.08, litShift);
  const hiRgb = mixRgb(shiftHsl(bodyRgb, -10, 0.05, 0.26), WHITE, 0.42);
  const deepRgb = shiftHsl(bodyRgb, 8, 0.1, -0.32);


  ctx.save();
  ctx.translate(x + jx, y + jy);
  ctx.rotate(tiltAngle);


  // 1. Dark contact shadow rim underneath
  ctx.fillStyle = rgba({ r: 16, g: 10, b: 22 }, opacity * 0.42);
  ctx.beginPath();
  ctx.ellipse(seqR * 0.1, seqR * 0.14, seqR * 1.03, seqR * foreshorten * 1.03, 0, 0, TAU);
  ctx.fill();


  // 2. Shimmering metallic paillette disc
  const grad = ctx.createLinearGradient(-seqR, -seqR * 0.8, seqR, seqR * 0.8);
  grad.addColorStop(0, rgba(hiRgb, opacity * 0.96));
  grad.addColorStop(0.38, rgba(bodyRgb, opacity * 0.96));
  grad.addColorStop(0.76, rgba(deepRgb, opacity * 0.95));
  grad.addColorStop(1, rgba(hiRgb, opacity * 0.88));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, seqR, seqR * foreshorten, 0, 0, TAU);
  ctx.fill();


  // Crisp dark-metallic outer edge
  ctx.strokeStyle = rgba(deepRgb, opacity * 0.72);
  ctx.lineWidth = Math.max(0.6, seqR * 0.09);
  ctx.stroke();


  // 3. Tilted specular crescent highlight on upper-left rim
  ctx.strokeStyle = rgba(WHITE, opacity * 0.88);
  ctx.lineWidth = Math.max(0.9, seqR * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, seqR * 0.74, seqR * foreshorten * 0.74, 0, -Math.PI * 0.85, -Math.PI * 0.25);
  ctx.stroke();


  // Secondary subtle opposite bounce crescent
  ctx.strokeStyle = rgba(hiRgb, opacity * 0.46);
  ctx.lineWidth = Math.max(0.6, seqR * 0.12);
  ctx.beginPath();
  ctx.ellipse(0, 0, seqR * 0.78, seqR * foreshorten * 0.78, 0, Math.PI * 0.18, Math.PI * 0.62);
  ctx.stroke();


  // 4. Center stitched pinhole
  const holeR = Math.max(0.65, seqR * 0.14);
  ctx.fillStyle = rgba({ r: 22, g: 16, b: 28 }, opacity * 0.68);
  ctx.beginPath();
  ctx.arc(0, 0, holeR, 0, TAU);
  ctx.fill();


  ctx.restore();
}


// ── 9. BRICK — STAGGERED RUSTIC HEARTH BRICK (WORLD-SPACE GRID) ─────────────


function stampBrick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: Rgb
): void {
  // Quantized world-space brick scale so strokes align seamlessly across a wall
  const scale = radius < 14 ? 0.72 : radius < 30 ? 1.0 : 1.35;
  const brickW = 34 * scale;
  const brickH = 15.5 * scale;
  const mortar = 2.3 * scale;


  const mortarRgb = mixRgb({ r: 214, g: 205, b: 192 }, baseRgb, 0.12);
  const mortarShadow = { r: 92, g: 82, b: 74 };


  ctx.save();
  // Clip to brush circle footprint
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.clip();


  // Mortar bed background
  ctx.fillStyle = rgba(mortarRgb, opacity * 0.92);
  ctx.fillRect(x - radius - 2, y - radius - 2, radius * 2 + 4, radius * 2 + 4);


  const minRow = Math.floor((y - radius) / brickH) - 1;
  const maxRow = Math.ceil((y + radius) / brickH) + 1;


  for (let row = minRow; row <= maxRow; row++) {
    const stagger = (row & 1) !== 0 ? brickW * 0.5 : 0;
    const minCol = Math.floor((x - radius - stagger) / brickW) - 1;
    const maxCol = Math.ceil((x + radius - stagger) / brickW) + 1;


    for (let col = minCol; col <= maxCol; col++) {
      const bx = col * brickW + stagger;
      const by = row * brickH;


      const h1 = hash2(col * 1.31 + 7, row * 2.17 + 13);
      const h2 = hash2(col * 3.73 + 19, row * 1.91 + 29);
      const h3 = hash2(col * 5.11 + 41, row * 4.23 + 53);


      // Rustic terracotta & kiln-fired variation around active color
      const brickBase = mixRgb(baseRgb, { r: 176, g: 76, b: 54 }, 0.22);
      const brickRgb = shiftHsl(
        brickBase,
        (h1 - 0.5) * 14,
        (h2 - 0.5) * 0.14,
        (h3 - 0.5) * 0.18
      );
      const topHi = shiftHsl(brickRgb, 2, -0.05, 0.12);
      const botShade = shiftHsl(brickRgb, -2, 0.05, -0.15);


      const ix = bx + mortar * 0.5;
      const iy = by + mortar * 0.5;
      const iw = brickW - mortar;
      const ih = brickH - mortar;


      // Subtle recessed mortar shadow
      ctx.fillStyle = rgba(mortarShadow, opacity * 0.34);
      ctx.fillRect(ix + 1, iy + 1.2, iw, ih);


      // Brick face with kiln gradient
      const grad = ctx.createLinearGradient(ix, iy, ix, iy + ih);
      grad.addColorStop(0, rgba(topHi, opacity * 0.96));
      grad.addColorStop(0.28, rgba(brickRgb, opacity * 0.97));
      grad.addColorStop(1, rgba(botShade, opacity * 0.96));
      ctx.fillStyle = grad;


      const cr = Math.min(2.2 * scale, ih * 0.2);
      ctx.beginPath();
      ctx.moveTo(ix + cr, iy);
      ctx.lineTo(ix + iw - cr, iy);
      ctx.quadraticCurveTo(ix + iw, iy, ix + iw, iy + cr);
      ctx.lineTo(ix + iw, iy + ih - cr);
      ctx.quadraticCurveTo(ix + iw, iy + ih, ix + iw - cr, iy + ih);
      ctx.lineTo(ix + cr, iy + ih);
      ctx.quadraticCurveTo(ix, iy + ih, ix, iy + ih - cr);
      ctx.lineTo(ix, iy + cr);
      ctx.quadraticCurveTo(ix, iy, ix + cr, iy);
      ctx.closePath();
      ctx.fill();


      // Rustic clay speckles on brick surface
      const speckCount = 3;
      for (let s = 0; s < speckCount; s++) {
        const sh1 = hash2(col * 11 + s * 3.1, row * 17 + s * 5.7);
        const sh2 = hash2(col * 13 + s * 7.3, row * 19 + s * 2.9);
        const sx = ix + sh1 * iw;
        const sy = iy + sh2 * ih;
        ctx.fillStyle = rgba(sh1 > 0.5 ? botShade : topHi, opacity * 0.38);
        ctx.fillRect(sx, sy, 1.4 * scale, 1.1 * scale);
      }
    }
  }


  ctx.restore();
}


// ── 10. COBBLESTONE — ORGANIC ROUNDED STONE PAVERS (WORLD-SPACE) ────────────


function stampCobblestone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: Rgb
): void {
  const scale = radius < 14 ? 0.72 : radius < 30 ? 1.0 : 1.35;
  const cellW = 24 * scale;
  const cellH = 20 * scale;


  const mortarDeep = shiftHsl(mixRgb(baseRgb, { r: 62, g: 58, b: 56 }, 0.65), 0, -0.15, -0.32);


  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.clip();


  // Soft recessed mortar gap bed
  ctx.fillStyle = rgba(mortarDeep, opacity * 0.88);
  ctx.fillRect(x - radius - 2, y - radius - 2, radius * 2 + 4, radius * 2 + 4);


  const minRow = Math.floor((y - radius) / cellH) - 1;
  const maxRow = Math.ceil((y + radius) / cellH) + 1;


  for (let row = minRow; row <= maxRow; row++) {
    const rowOffset = (row & 1) !== 0 ? cellW * 0.46 : 0;
    const minCol = Math.floor((x - radius - rowOffset) / cellW) - 1;
    const maxCol = Math.ceil((x + radius - rowOffset) / cellW) + 1;


    for (let col = minCol; col <= maxCol; col++) {
      const h1 = hash2(col * 2.3 + 5, row * 3.1 + 11);
      const h2 = hash2(col * 4.7 + 17, row * 1.9 + 23);
      const h3 = hash2(col * 6.1 + 31, row * 5.3 + 37);
      const h4 = hash2(col * 8.9 + 43, row * 7.7 + 59);


      const cx = (col + 0.5) * cellW + rowOffset + (h1 - 0.5) * cellW * 0.24;
      const cy = (row + 0.5) * cellH + (h2 - 0.5) * cellH * 0.22;


      // Skip stones completely outside brush circle
      if (Math.hypot(cx - x, cy - y) > radius + cellW * 0.8) continue;


      const rx = cellW * (0.37 + h3 * 0.11);
      const ry = cellH * (0.36 + h4 * 0.11);
      const rot = (h1 - 0.5) * 0.55;


      // Natural stone tonal variation
      const stoneRgb = shiftHsl(
        baseRgb,
        (h1 - 0.5) * 18,
        (h2 - 0.5) * 0.12 - 0.04,
        (h3 - 0.5) * 0.2
      );
      const domeHi = shiftHsl(stoneRgb, 4, -0.06, 0.18);
      const rimDark = shiftHsl(stoneRgb, -4, 0.04, -0.2);


      // Organic 7-lobe rounded cobblestone contour
      const buildStonePath = (ox: number, oy: number, scaleMult: number) => {
        const pts = 8;
        ctx.beginPath();
        const vx: number[] = [];
        const vy: number[] = [];
        for (let k = 0; k < pts; k++) {
          const a = (k / pts) * TAU;
          const wobble = 0.86 + hash2(col * 13 + k * 2.7, row * 17 + k * 3.3) * 0.24;
          const px = Math.cos(a) * rx * wobble * scaleMult;
          const py = Math.sin(a) * ry * wobble * scaleMult;
          const cosR = Math.cos(rot);
          const sinR = Math.sin(rot);
          vx.push(cx + ox + px * cosR - py * sinR);
          vy.push(cy + oy + px * sinR + py * cosR);
        }
        const mid0x = (vx[pts - 1] + vx[0]) * 0.5;
        const mid0y = (vy[pts - 1] + vy[0]) * 0.5;
        ctx.moveTo(mid0x, mid0y);
        for (let k = 0; k < pts; k++) {
          const next = (k + 1) % pts;
          const mx = (vx[k] + vx[next]) * 0.5;
          const my = (vy[k] + vy[next]) * 0.5;
          ctx.quadraticCurveTo(vx[k], vy[k], mx, my);
        }
        ctx.closePath();
      };


      // Soft mortar cast shadow beneath stone
      buildStonePath(1.2 * scale, 1.5 * scale, 1.02);
      ctx.fillStyle = rgba({ r: 22, g: 20, b: 24 }, opacity * 0.36);
      ctx.fill();


      // Main rounded stone dome gradient
      buildStonePath(0, 0, 1.0);
      const grad = ctx.createRadialGradient(
        cx - rx * 0.28,
        cy - ry * 0.28,
        rx * 0.1,
        cx,
        cy,
        Math.max(rx, ry) * 1.15
      );
      grad.addColorStop(0, rgba(domeHi, opacity * 0.98));
      grad.addColorStop(0.62, rgba(stoneRgb, opacity * 0.96));
      grad.addColorStop(1, rgba(rimDark, opacity * 0.94));
      ctx.fillStyle = grad;
      ctx.fill();


      // Subtle weathered highlight glint on upper dome
      ctx.fillStyle = rgba(WHITE, opacity * 0.14);
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.22, cy - ry * 0.24, rx * 0.34, ry * 0.2, rot - 0.2, 0, TAU);
      ctx.fill();
    }
  }


  ctx.restore();
}


// ── 11. FLANNEL — AUTHENTIC 2000s WOVEN TARTAN PLAID (WORLD-SPACE) ──────────


function stampFlannel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: Rgb
): void {
  const scale = radius < 14 ? 0.72 : radius < 30 ? 1.0 : 1.35;
  const period = 44 * scale;


  // Classic 2000s tartan palette derived from active color
  const shadowThread = shiftHsl(baseRgb, -6, 0.08, -0.32);
  const deepCross = shiftHsl(baseRgb, -10, 0.1, -0.44);
  const midStripe = shiftHsl(baseRgb, 12, -0.08, -0.14);
  const overcheckCream = mixRgb({ r: 248, g: 238, b: 214 }, baseRgb, 0.16);


  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.clip();


  const x0 = x - radius - 2;
  const y0 = y - radius - 2;
  const span = radius * 2 + 4;


  // 1. Brushed flannel base ground
  ctx.fillStyle = rgba(baseRgb, opacity * 0.92);
  ctx.fillRect(x0, y0, span, span);


  const startCol = Math.floor(x0 / period) - 1;
  const endCol = Math.ceil((x0 + span) / period) + 1;
  const startRow = Math.floor(y0 / period) - 1;
  const endRow = Math.ceil((y0 + span) / period) + 1;


  const wideBand = period * 0.34;
  const narrowBand = period * 0.11;
  const pinWidth = Math.max(1.1, period * 0.036);


  // 2. Vertical warp bands (deep shadow + secondary twill stripe)
  for (let c = startCol; c <= endCol; c++) {
    const bx = c * period;
    ctx.fillStyle = rgba(shadowThread, opacity * 0.48);
    ctx.fillRect(bx, y0, wideBand, span);


    ctx.fillStyle = rgba(midStripe, opacity * 0.42);
    ctx.fillRect(bx + period * 0.56, y0, narrowBand, span);
  }


  // 3. Horizontal weft bands (crossing over warp to form authentic dark intersections)
  for (let r = startRow; r <= endRow; r++) {
    const by = r * period;
    ctx.fillStyle = rgba(shadowThread, opacity * 0.48);
    ctx.fillRect(x0, by, span, wideBand);


    ctx.fillStyle = rgba(midStripe, opacity * 0.42);
    ctx.fillRect(x0, by + period * 0.56, span, narrowBand);
  }


  // 4. Crisp woven intersection depth squares + subtle diagonal twill weave
  for (let r = startRow; r <= endRow; r++) {
    const by = r * period;
    for (let c = startCol; c <= endCol; c++) {
      const bx = c * period;
      ctx.fillStyle = rgba(deepCross, opacity * 0.34);
      ctx.fillRect(bx, by, wideBand, wideBand);
    }
  }


  // 5. Fine overcheck pinstripes (iconic Y2K tartan accent)
  ctx.fillStyle = rgba(overcheckCream, opacity * 0.56);
  for (let c = startCol; c <= endCol; c++) {
    const px = c * period + period * 0.16;
    ctx.fillRect(px, y0, pinWidth, span);
  }
  for (let r = startRow; r <= endRow; r++) {
    const py = r * period + period * 0.16;
    ctx.fillRect(x0, py, span, pinWidth);
  }


  // 6. Subtle brushed-flannel twill grain
  const step = Math.max(3.5, 4.5 * scale);
  ctx.strokeStyle = rgba(WHITE, opacity * 0.08);
  ctx.lineWidth = 0.8;
  const diagStart = Math.floor((x0 + y0) / step) * step;
  const diagEnd = x0 + y0 + span * 2;
  ctx.beginPath();
  for (let d = diagStart; d <= diagEnd; d += step) {
    ctx.moveTo(x0, d - x0);
    ctx.lineTo(x0 + span, d - (x0 + span));
  }
  ctx.stroke();


  ctx.restore();
}


// ── 12. SHERPA — FLUFFY CURLING SHEARLING FLEECE TUFTS + SHADOW DIMPLES ─────


function stampSherpa(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: Rgb,
  seed: number
): void {
  const shadowRgb = shiftHsl(baseRgb, -10, 0.05, -0.18);
  const dimpleRgb = shiftHsl(baseRgb, -12, 0.06, -0.26);
  const highlightRgb = mixRgb(shiftHsl(baseRgb, 6, -0.08, 0.16), WHITE, 0.35);


  ctx.save();


  // Soft under-fleece shadow halo for plush volume
  ctx.fillStyle = rgba(shadowRgb, opacity * 0.32);
  ctx.beginPath();
  ctx.arc(x + radius * 0.08, y + radius * 0.12, radius * 0.94, 0, TAU);
  ctx.fill();


  // Cluster of 4–6 curling shearling wool tufts
  const tuftCount = 4 + Math.floor(hashSeed(seed, 1.7) * 3);
  for (let i = 0; i < tuftCount; i++) {
    const h1 = hashSeed(seed, i * 4.13 + 2.1);
    const h2 = hashSeed(seed, i * 6.71 + 3.9);
    const h3 = hashSeed(seed, i * 9.43 + 5.7);
    const h4 = hashSeed(seed, i * 12.17 + 8.3);


    const ang = (i / tuftCount) * TAU + (h1 - 0.5) * 0.9;
    const distR = radius * (0.16 + h2 * 0.42);
    const tx = x + Math.cos(ang) * distR;
    const ty = y + Math.sin(ang) * distR;
    const tr = Math.max(2.2, radius * (0.34 + h3 * 0.24));


    // Soft wool puff with gentle top-left fleece lighting
    const grad = ctx.createRadialGradient(
      tx - tr * 0.28,
      ty - tr * 0.28,
      tr * 0.08,
      tx,
      ty,
      tr
    );
    grad.addColorStop(0, rgba(highlightRgb, opacity * 0.95));
    grad.addColorStop(0.68, rgba(baseRgb, opacity * 0.92));
    grad.addColorStop(1, rgba(shadowRgb, opacity * 0.72));


    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, TAU);
    ctx.fill();


    // Curling fleece dimple crescent shadow (gives unmistakable shearling curl!)
    const curlRot = h4 * TAU;
    ctx.strokeStyle = rgba(dimpleRgb, opacity * 0.42);
    ctx.lineWidth = Math.max(0.8, tr * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(tx, ty, tr * 0.56, curlRot, curlRot + Math.PI * 0.85);
    ctx.stroke();


    // Fluffy sunlit curl edge opposite the dimple
    ctx.strokeStyle = rgba(highlightRgb, opacity * 0.65);
    ctx.lineWidth = Math.max(0.7, tr * 0.14);
    ctx.beginPath();
    ctx.arc(tx, ty, tr * 0.62, curlRot + Math.PI, curlRot + Math.PI * 1.72);
    ctx.stroke();
  }


  ctx.restore();
}


// ── 13. HOLLY — SCALLOPED EVERGREEN LEAF PAIRS + GLOSSY 3-BERRY CLUSTERS ────


function drawScallopedHollyLeaf(
  ctx: CanvasRenderingContext2D,
  len: number,
  wid: number,
  leafMain: Rgb,
  leafDark: Rgb,
  leafVein: Rgb,
  opacity: number
): void {
  // Iconic spiny-scalloped holly silhouette (4 concave scallops per side + pointed tip)
  ctx.beginPath();
  ctx.moveTo(0, 0);
  // Upper scalloped margin
  ctx.quadraticCurveTo(len * 0.16, -wid * 0.14, len * 0.26, -wid * 0.46);
  ctx.quadraticCurveTo(len * 0.36, -wid * 0.24, len * 0.54, -wid * 0.52);
  ctx.quadraticCurveTo(len * 0.66, -wid * 0.24, len * 0.8, -wid * 0.36);
  ctx.quadraticCurveTo(len * 0.88, -wid * 0.12, len, 0);
  // Lower scalloped margin
  ctx.quadraticCurveTo(len * 0.88, wid * 0.12, len * 0.8, wid * 0.36);
  ctx.quadraticCurveTo(len * 0.66, wid * 0.24, len * 0.54, wid * 0.52);
  ctx.quadraticCurveTo(len * 0.36, wid * 0.24, len * 0.26, wid * 0.46);
  ctx.quadraticCurveTo(len * 0.16, wid * 0.14, 0, 0);
  ctx.closePath();


  const grad = ctx.createLinearGradient(0, -wid * 0.5, 0, wid * 0.5);
  grad.addColorStop(0, rgba(leafMain, opacity * 0.97));
  grad.addColorStop(0.5, rgba(leafMain, opacity * 0.98));
  grad.addColorStop(0.51, rgba(leafDark, opacity * 0.98));
  grad.addColorStop(1, rgba(leafDark, opacity * 0.95));
  ctx.fillStyle = grad;
  ctx.fill();


  // Crisp evergreen edge outline
  ctx.strokeStyle = rgba(shiftHsl(leafDark, 0, 0.05, -0.1), opacity * 0.62);
  ctx.lineWidth = Math.max(0.6, len * 0.028);
  ctx.stroke();


  // Central midrib & delicate lateral veins
  ctx.strokeStyle = rgba(leafVein, opacity * 0.68);
  ctx.lineWidth = Math.max(0.7, len * 0.036);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(len * 0.04, 0);
  ctx.lineTo(len * 0.92, 0);
  ctx.moveTo(len * 0.28, 0);
  ctx.lineTo(len * 0.26, -wid * 0.36);
  ctx.moveTo(len * 0.28, 0);
  ctx.lineTo(len * 0.26, wid * 0.36);
  ctx.moveTo(len * 0.54, 0);
  ctx.lineTo(len * 0.53, -wid * 0.42);
  ctx.moveTo(len * 0.54, 0);
  ctx.lineTo(len * 0.53, wid * 0.42);
  ctx.stroke();
}


function stampHolly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strokeAngle: number,
  opacity: number,
  baseRgb: Rgb,
  seed: number
): void {
  const h1 = hashSeed(seed, 1.9);
  const h2 = hashSeed(seed, 3.7);
  const h3 = hashSeed(seed, 6.1);


  // Evergreen foliage (uses user color if green-ish, otherwise harmonizes festive holly evergreen)
  const hsl = rgbToHsl(baseRgb);
  const isGreenish = hsl.s > 0.16 && hsl.h >= 0.2 && hsl.h <= 0.48;
  const leafMain = isGreenish
    ? shiftHsl(baseRgb, 0, 0.06, 0.02)
    : mixRgb({ r: 34, g: 112, b: 56 }, baseRgb, 0.22);
  const leafDark = shiftHsl(leafMain, -6, 0.08, -0.14);
  const leafVein = shiftHsl(leafMain, 8, -0.1, 0.22);


  // Glossy Christmas crimson berries
  const berryBright: Rgb = { r: 232, g: 38, b: 48 };
  const berryDeep: Rgb = { r: 126, g: 12, b: 22 };


  const leafLen = Math.max(7, radius * (1.28 + h1 * 0.26));
  const leafWid = leafLen * 0.62;
  const spread = 0.62 + h2 * 0.24;
  const rotJitter = (h3 - 0.5) * 0.32;


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(strokeAngle + rotJitter);


  // Pair of scalloped evergreen holly leaves fanning from the stem junction
  ctx.save();
  ctx.rotate(-spread);
  drawScallopedHollyLeaf(ctx, leafLen, leafWid, leafMain, leafDark, leafVein, opacity);
  ctx.restore();


  ctx.save();
  ctx.rotate(spread);
  drawScallopedHollyLeaf(ctx, leafLen * (0.92 + h2 * 0.12), leafWid, leafMain, leafDark, leafVein, opacity);
  ctx.restore();


  // Glossy 3-berry red cluster nestled at the leaf junction
  const berryR = Math.max(2.1, radius * 0.28);
  const berries: Array<[number, number]> = [
    [-berryR * 0.65, -berryR * 0.55],
    [-berryR * 0.65, berryR * 0.55],
    [berryR * 0.48, 0],
  ];


  for (let i = 0; i < berries.length; i++) {
    const [bx, by] = berries[i];


    // Contact shadow beneath each berry
    ctx.fillStyle = rgba({ r: 18, g: 24, b: 14 }, opacity * 0.42);
    ctx.beginPath();
    ctx.arc(bx + berryR * 0.14, by + berryR * 0.16, berryR * 1.04, 0, TAU);
    ctx.fill();


    // Plump ruby radial gradient
    const bGrad = ctx.createRadialGradient(
      bx - berryR * 0.3,
      by - berryR * 0.3,
      berryR * 0.08,
      bx,
      by,
      berryR
    );
    bGrad.addColorStop(0, rgba({ r: 255, g: 98, b: 96 }, opacity * 0.99));
    bGrad.addColorStop(0.5, rgba(berryBright, opacity * 0.99));
    bGrad.addColorStop(1, rgba(berryDeep, opacity * 0.98));


    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(bx, by, berryR, 0, TAU);
    ctx.fill();


    // Tiny crisp white glossy shine dot
    ctx.fillStyle = rgba(WHITE, opacity * 0.95);
    ctx.beginPath();
    ctx.arc(bx - berryR * 0.32, by - berryR * 0.32, Math.max(0.65, berryR * 0.26), 0, TAU);
    ctx.fill();
  }


  ctx.restore();
}


// ── 14. GINGERBREAD — WARM POROUS BAKED-COOKIE CRUMB + TOASTED SPECKLES ─────


function stampGingerbread(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  flow: number,
  baseRgb: Rgb,
  seed: number
): void {
  // Warm spiced cookie palette grounded in user color
  const doughBase = mixRgb(baseRgb, { r: 184, g: 112, b: 56 }, 0.25);
  const doughWarm = shiftHsl(doughBase, 4, 0.04, 0.08);
  const toastedRim = shiftHsl(doughBase, -5, 0.08, -0.18);
  const poreDeep = shiftHsl(doughBase, -6, 0.1, -0.32);
  const crumbLight = shiftHsl(doughBase, 6, -0.06, 0.18);


  ctx.save();


  // Soft baked-cookie body with slightly toasted outer edge
  const grad = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
  grad.addColorStop(0, rgba(doughWarm, opacity * flow * 0.82));
  grad.addColorStop(0.72, rgba(doughBase, opacity * flow * 0.88));
  grad.addColorStop(1, rgba(toastedRim, opacity * flow * 0.72));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();


  // Porous baked air-bubble dimples (3D recessed pit + tiny warm rim catchlight)
  const poreCount = Math.max(4, Math.min(20, Math.round(radius * 0.65)));
  for (let i = 0; i < poreCount; i++) {
    const h1 = hashSeed(seed, i * 3.7 + 1.1);
    const h2 = hashSeed(seed, i * 5.9 + 2.3);
    const h3 = hashSeed(seed, i * 8.3 + 4.7);


    const rDist = Math.sqrt(h1) * radius * 0.84;
    const ang = h2 * TAU;
    const px = x + Math.cos(ang) * rDist;
    const py = y + Math.sin(ang) * rDist;
    const pr = clamp(0.65 + h3 * 1.45 * (0.65 + radius * 0.025), 0.6, Math.max(1.4, radius * 0.13));


    // Tiny warm bottom-right rim highlight for recessed crumb depth
    ctx.fillStyle = rgba(crumbLight, opacity * 0.45);
    ctx.beginPath();
    ctx.arc(px + pr * 0.35, py + pr * 0.35, pr * 0.9, 0, TAU);
    ctx.fill();


    // Recessed baked pore
    ctx.fillStyle = rgba(poreDeep, opacity * (0.45 + h3 * 0.35));
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TAU);
    ctx.fill();
  }


  // Toasted cinnamon/clove edge speckles & baked sugar granules
  const speckCount = Math.max(5, Math.min(22, Math.round(radius * 0.75)));
  for (let i = 0; i < speckCount; i++) {
    const h1 = hashSeed(seed, i * 4.3 + 41);
    const h2 = hashSeed(seed, i * 7.1 + 59);
    const h3 = hashSeed(seed, i * 11.3 + 73);


    // Biased slightly toward outer toasted rim
    const rDist = (0.42 + h1 * 0.56) * radius;
    const ang = h2 * TAU;
    const sx = x + Math.cos(ang) * rDist;
    const sy = y + Math.sin(ang) * rDist;
    const sr = clamp(0.45 + h3 * 0.95, 0.45, 1.6);


    ctx.fillStyle = rgba(h3 > 0.72 ? crumbLight : toastedRim, opacity * (0.42 + h3 * 0.38));
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, TAU);
    ctx.fill();
  }


  ctx.restore();
}


// ── 15. SPOOKY WEB — DELICATE GOSSAMER RADIAL & CURVED SILK FILAMENTS ───────


function stampSpookyWeb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strokeAngle: number,
  opacity: number,
  baseRgb: Rgb,
  seed: number
): void {
  const h1 = hashSeed(seed, 1.3);
  const h2 = hashSeed(seed, 2.9);


  const webR = Math.max(8, radius * (1.25 + h1 * 0.38));
  const spokes = 7 + Math.floor(h2 * 3); // 7 to 9 radial silk spokes
  const rings = Math.max(3, Math.min(5, Math.round(webR / 9) + 1));
  const baseRot = strokeAngle + h1 * TAU;


  const silkMain = baseRgb;
  const silkGlint = mixRgb(baseRgb, WHITE, 0.52);


  // Subtle off-center organic hub
  const hubX = (h1 - 0.5) * webR * 0.14;
  const hubY = (h2 - 0.5) * webR * 0.14;


  const spokeAngles: number[] = [];
  const spokeLens: number[] = [];
  for (let i = 0; i < spokes; i++) {
    const jitter = (hashSeed(seed, i * 4.7 + 11) - 0.5) * (TAU / spokes) * 0.24;
    spokeAngles.push(baseRot + (i / spokes) * TAU + jitter);
    spokeLens.push(webR * (0.82 + hashSeed(seed, i * 7.3 + 23) * 0.32));
  }


  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';


  // 1. Radial gossamer spokes
  ctx.strokeStyle = rgba(silkMain, opacity * 0.72);
  ctx.lineWidth = Math.max(0.55, webR * 0.024);
  ctx.beginPath();
  for (let i = 0; i < spokes; i++) {
    const ex = Math.cos(spokeAngles[i]) * spokeLens[i];
    const ey = Math.sin(spokeAngles[i]) * spokeLens[i];
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(ex, ey);
  }
  ctx.stroke();


  // 2. Curved catenary silk rings sagging gently inward between spokes
  ctx.strokeStyle = rgba(silkMain, opacity * 0.62);
  ctx.lineWidth = Math.max(0.45, webR * 0.019);
  ctx.beginPath();
  for (let rIdx = 1; rIdx <= rings; rIdx++) {
    const frac = Math.pow(rIdx / rings, 1.08) * 0.86;
    for (let i = 0; i < spokes; i++) {
      const next = (i + 1) % spokes;
      // Leave an occasional tiny broken gap on outer ring for eerie 2000s porch authenticity
      if (rIdx === rings && hashSeed(seed, i * 13.1 + rIdx * 5.3) > 0.82) continue;


      const x1 = hubX + Math.cos(spokeAngles[i]) * spokeLens[i] * frac;
      const y1 = hubY + Math.sin(spokeAngles[i]) * spokeLens[i] * frac;
      const x2 = hubX + Math.cos(spokeAngles[next]) * spokeLens[next] * frac;
      const y2 = hubY + Math.sin(spokeAngles[next]) * spokeLens[next] * frac;


      // Pull control point slightly toward the hub for authentic catenary silk sag
      const sag = 0.78 + hashSeed(seed, i * 9.1 + rIdx * 3.7) * 0.1;
      const cx = lerp(hubX, (x1 + x2) * 0.5, sag);
      const cy = lerp(hubY, (y1 + y2) * 0.5, sag);


      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
    }
  }
  ctx.stroke();


  // 3. Delicate moonlight silk glints at 2–3 thread junctions
  ctx.fillStyle = rgba(silkGlint, opacity * 0.85);
  for (let g = 0; g < 3; g++) {
    const si = Math.floor(hashSeed(seed, g * 6.7 + 71) * spokes) % spokes;
    const rf = 0.35 + hashSeed(seed, g * 8.9 + 83) * 0.45;
    const gx = hubX + Math.cos(spokeAngles[si]) * spokeLens[si] * rf;
    const gy = hubY + Math.sin(spokeAngles[si]) * spokeLens[si] * rf;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(0.6, webR * 0.032), 0, TAU);
    ctx.fill();
  }


  ctx.restore();
}


// ── 16. BATS — SCATTERED SOARING STYLIZED BAT SILHOUETTES ───────────────────


function drawBatSilhouette(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  span: number,
  angle: number,
  flap: number,
  opacity: number,
  baseRgb: Rgb
): void {
  // flap in [-1, 1]: controls wing arch (upstroke vs swooping downstroke)
  const wingLift = flap * span * 0.24;
  const wingH = span * 0.46;
  const rimRgb = mixRgb(baseRgb, WHITE, 0.32);


  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(angle);


  ctx.fillStyle = rgba(baseRgb, opacity * 0.96);
  ctx.beginPath();
  // Head & pointed ears
  ctx.moveTo(0, -span * 0.12);
  ctx.lineTo(span * 0.06, -span * 0.22); // right ear tip
  ctx.lineTo(span * 0.11, -span * 0.1);
  // Right arched upper wing edge to outer wingtip
  ctx.bezierCurveTo(
    span * 0.34,
    -wingH * 0.88 - wingLift,
    span * 0.72,
    -wingH * 0.62 - wingLift,
    span,
    -wingLift * 0.7
  );
  // Right wing scalloped underside (3 crisp bat-wing scallops)
  ctx.quadraticCurveTo(span * 0.78, span * 0.04 - wingLift * 0.3, span * 0.66, span * 0.16);
  ctx.quadraticCurveTo(span * 0.5, span * 0.02, span * 0.38, span * 0.18);
  ctx.quadraticCurveTo(span * 0.22, span * 0.06, span * 0.11, span * 0.18);
  // Small pointed tail
  ctx.lineTo(0, span * 0.28);
  // Left wing scalloped underside (mirrored)
  ctx.lineTo(-span * 0.11, span * 0.18);
  ctx.quadraticCurveTo(-span * 0.22, span * 0.06, -span * 0.38, span * 0.18);
  ctx.quadraticCurveTo(-span * 0.5, span * 0.02, -span * 0.66, span * 0.16);
  ctx.quadraticCurveTo(-span * 0.78, span * 0.04 - wingLift * 0.3, -span, -wingLift * 0.7);
  // Left arched upper wing edge back to left ear
  ctx.bezierCurveTo(
    -span * 0.72,
    -wingH * 0.62 - wingLift,
    -span * 0.34,
    -wingH * 0.88 - wingLift,
    -span * 0.11,
    -span * 0.1
  );
  ctx.lineTo(-span * 0.06, -span * 0.22); // left ear tip
  ctx.closePath();
  ctx.fill();


  // Subtle moonlight rim accent along upper wing ridge for crispness on dark skies
  ctx.strokeStyle = rgba(rimRgb, opacity * 0.26);
  ctx.lineWidth = Math.max(0.5, span * 0.032);
  ctx.beginPath();
  ctx.moveTo(-span * 0.86, -wingLift * 0.62);
  ctx.quadraticCurveTo(-span * 0.46, -wingH * 0.68 - wingLift, -span * 0.12, -span * 0.11);
  ctx.moveTo(span * 0.12, -span * 0.11);
  ctx.quadraticCurveTo(span * 0.46, -wingH * 0.68 - wingLift, span * 0.86, -wingLift * 0.62);
  ctx.stroke();


  ctx.restore();
}


function stampBats(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strokeAngle: number,
  opacity: number,
  baseRgb: Rgb,
  seed: number
): void {
  const h1 = hashSeed(seed, 1.7);
  const h2 = hashSeed(seed, 3.3);
  const h3 = hashSeed(seed, 5.9);
  const h4 = hashSeed(seed, 8.1);


  // Scatter perpendicular to flight path for an organic soaring colony
  const perpAngle = strokeAngle + Math.PI * 0.5;
  const scatter = (h1 - 0.5) * radius * 1.45;
  const hx = x + Math.cos(perpAngle) * scatter;
  const hy = y + Math.sin(perpAngle) * scatter;
  const heroSpan = Math.max(5.5, radius * (0.72 + h2 * 0.56));
  // Bank naturally with slight swoop tilt
  const heroTilt = (h3 - 0.5) * 0.92;
  const heroFlap = (h4 - 0.5) * 1.8;


  drawBatSilhouette(ctx, hx, hy, heroSpan, heroTilt, heroFlap, opacity, baseRgb);


  // 55% chance to include a smaller distant companion bat for flock depth
  if (h4 > 0.45) {
    const h5 = hashSeed(seed, 11.3);
    const h6 = hashSeed(seed, 14.7);
    const compAngle = h5 * TAU;
    const compDist = radius * (0.85 + h6 * 0.9);
    const cx = x + Math.cos(compAngle) * compDist;
    const cy = y + Math.sin(compAngle) * compDist;
    const compSpan = Math.max(3.6, heroSpan * (0.46 + h5 * 0.24));
    drawBatSilhouette(
      ctx,
      cx,
      cy,
      compSpan,
      (h6 - 0.5) * 1.05,
      (h5 - 0.5) * 1.8,
      opacity * 0.82,
      baseRgb
    );
  }
}


// ── SPACING & MAIN SEGMENT DISPATCH ─────────────────────────────────────────


function getWave2Spacing(type: Wave2BrushType, baseRadius: number): number {
  switch (type) {
    case 'rosegold':
    case 'copper':
      return Math.max(1.4, baseRadius * 0.2);
    case 'rainbowpencil':
      return Math.max(1.8, baseRadius * 0.26);
    case 'gingerbread':
      return Math.max(2.6, baseRadius * 0.34);
    case 'brick':
    case 'cobblestone':
    case 'flannel':
      return Math.max(3.2, baseRadius * 0.38);
    case 'stipple':
      return Math.max(3.0, baseRadius * 0.42);
    case 'sherpa':
      return Math.max(4.0, baseRadius * 0.48);
    case 'sequins':
      return Math.max(4.5, baseRadius * 0.78);
    case 'splatter':
      return Math.max(6.0, baseRadius * 0.92);
    case 'holly':
      return Math.max(9.0, baseRadius * 1.48);
    case 'spookyweb':
      return Math.max(11.0, baseRadius * 1.6);
    case 'bats':
      return Math.max(12.0, baseRadius * 1.72);
    default:
      return Math.max(3.0, baseRadius * 0.4);
  }
}


export function renderWave2BrushSegment(
  ctx: CanvasRenderingContext2D,
  from: Wave2BrushPoint,
  to: Wave2BrushPoint,
  type: Wave2BrushType,
  size: number,
  opacity: number,
  flow: number,
  colorHex: string,
  pressureSensitivity: boolean,
  state: Wave2BrushState
): void {
  const baseRadius = Math.max(1.5, size * 0.5);
  const safeOpacity = clamp(opacity, 0.02, 1);
  const safeFlow = clamp(flow, 0.05, 1);
  const baseRgb = hexToRgb(colorHex);


  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const smoothAngle = updateSmoothAngle(state, dx, dy, dist);


  // Continuous swept-ribbon / multi-pass stroke brushes (zero dot stepping)
  if (type === 'highlighter') {
    renderHighlighterSegment(
      ctx,
      from,
      to,
      baseRadius,
      safeOpacity,
      safeFlow,
      baseRgb,
      pressureSensitivity,
      state
    );
    return;
  }


  if (type === 'neonmarker') {
    renderNeonMarkerSegment(
      ctx,
      from,
      to,
      baseRadius,
      safeOpacity,
      safeFlow,
      baseRgb,
      pressureSensitivity,
      state
    );
    return;
  }


  // Distance-accumulated stamp brushes for crisp 120Hz Apple Pencil drags
  const spacing = getWave2Spacing(type, baseRadius);
  const pStart = resolvePressure(from, pressureSensitivity);
  const pEnd = resolvePressure(to, pressureSensitivity);
  const tMagStart = resolveTiltMag(from);
  const tMagEnd = resolveTiltMag(to);
  const tAngStart = resolveTiltAngle(from, smoothAngle);
  const tAngEnd = resolveTiltAngle(to, smoothAngle);


  const emitStamp = (sx: number, sy: number, t: number) => {
    const pressure = lerp(pStart, pEnd, t);
    const tiltMag = lerp(tMagStart, tMagEnd, t);
    const tiltAngle = tAngStart + wrapAngleDiff(tAngEnd, tAngStart) * t;
    const radius = Math.max(1.8, baseRadius * (0.44 + pressure * 0.66));
    const effOpacity = clamp(safeOpacity * (0.72 + pressure * 0.28), 0.06, 1);
    const idx = state.stampIndex;
    const stampSeed = state.seed + idx * 17.531;
    state.stampIndex += 1;


    switch (type) {
      case 'stipple':
        stampStipple(ctx, sx, sy, radius, pressure, tiltMag, tiltAngle, effOpacity, safeFlow, baseRgb, stampSeed);
        break;
      case 'splatter':
        stampSplatter(ctx, sx, sy, radius, smoothAngle, dist, pressure, effOpacity, safeFlow, baseRgb, stampSeed);
        break;
      case 'rainbowpencil':
        stampRainbowPencil(ctx, sx, sy, radius, pressure, tiltMag, tiltAngle, effOpacity, safeFlow, baseRgb, idx, stampSeed);
        break;
      case 'rosegold':
        stampRoseGold(ctx, sx, sy, radius, smoothAngle, effOpacity * (0.78 + safeFlow * 0.22), baseRgb, idx, stampSeed);
        break;
      case 'copper':
        stampCopper(ctx, sx, sy, radius, smoothAngle, effOpacity * (0.78 + safeFlow * 0.22), baseRgb, idx, stampSeed);
        break;
      case 'sequins':
        stampSequin(ctx, sx, sy, radius, smoothAngle, effOpacity, baseRgb, stampSeed);
        break;
      case 'brick':
        stampBrick(ctx, sx, sy, radius, effOpacity * (0.75 + safeFlow * 0.25), baseRgb);
        break;
      case 'cobblestone':
        stampCobblestone(ctx, sx, sy, radius, effOpacity * (0.75 + safeFlow * 0.25), baseRgb);
        break;
      case 'flannel':
        stampFlannel(ctx, sx, sy, radius, effOpacity * (0.75 + safeFlow * 0.25), baseRgb);
        break;
      case 'sherpa':
        stampSherpa(ctx, sx, sy, radius, effOpacity * (0.75 + safeFlow * 0.25), baseRgb, stampSeed);
        break;
      case 'holly':
        stampHolly(ctx, sx, sy, radius, smoothAngle, effOpacity, baseRgb, stampSeed);
        break;
      case 'gingerbread':
        stampGingerbread(ctx, sx, sy, radius, effOpacity, safeFlow, baseRgb, stampSeed);
        break;
      case 'spookyweb':
        stampSpookyWeb(ctx, sx, sy, radius, smoothAngle, effOpacity, baseRgb, stampSeed);
        break;
      case 'bats':
        stampBats(ctx, sx, sy, radius, smoothAngle, effOpacity, baseRgb, stampSeed);
        break;
    }
  };


  ctx.save();
  if (!state.hasStamped) {
    emitStamp(from.x, from.y, 0);
    state.hasStamped = true;
    state.distCarry = 0;
    if (dist < 0.25) {
      ctx.restore();
      return;
    }
  }


  let nextDist = spacing - state.distCarry;
  let guard = 0;
  const maxStampsPerSegment = 160;
  while (nextDist <= dist && guard < maxStampsPerSegment) {
    const t = dist > 0 ? nextDist / dist : 1;
    emitStamp(from.x + dx * t, from.y + dy * t, t);
    nextDist += spacing;
    guard += 1;
  }
  state.distCarry = Math.max(0, dist - (nextDist - spacing));
  ctx.restore();
}