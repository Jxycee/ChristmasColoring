/**
 * brushPackExtra.ts
 * 20-Brush High-Craft Procedural Brush Pack for HTML5 Canvas2D (iPad + Apple Pencil)
 * Self-contained, zero-dependency module with pressure & tilt sensitivity.
 */


export type ExtraBrushType =
  | 'airbrush'
  | 'gouache'
  | 'calligraphy'
  | 'charcoal'
  | 'pearl'
  | 'holographic'
  | 'enamel'
  | 'stainedglass'
  | 'pinebough'
  | 'autumnleaves'
  | 'frost'
  | 'starfield'
  | 'piping'
  | 'sprinkles'
  | 'velvet'
  | 'stitches'
  | 'candy'
  | 'pearls'
  | 'confetti'
  | 'halftone';


export interface ExtraBrushPoint {
  x: number;
  y: number;
  pressure: number;
  tiltX: number;
  tiltY: number;
  pointerType: string;
}


export interface ExtraBrushState {
  distCarry: number;
  stampIndex: number;
  hasStamped: boolean;
  seed: number;
  smoothAngle: number;
  angleInit: boolean;
}


export interface ExtraBrushRgb {
  r: number;
  g: number;
  b: number;
}


const EXTRA_BRUSH_SET: ReadonlySet<string> = new Set<ExtraBrushType>([
  'airbrush',
  'gouache',
  'calligraphy',
  'charcoal',
  'pearl',
  'holographic',
  'enamel',
  'stainedglass',
  'pinebough',
  'autumnleaves',
  'frost',
  'starfield',
  'piping',
  'sprinkles',
  'velvet',
  'stitches',
  'candy',
  'pearls',
  'confetti',
  'halftone',
]);


export function isExtraBrush(type: string): type is ExtraBrushType {
  return EXTRA_BRUSH_SET.has(type);
}


// ── Math, Color & Deterministic PRNG Helpers ────────────────────────────────


const WHITE: ExtraBrushRgb = { r: 255, g: 255, b: 255 };
const CREAM: ExtraBrushRgb = { r: 255, g: 251, b: 242 };
const ICE_WHITE: ExtraBrushRgb = { r: 232, g: 247, b: 255 };
const PEARL_IVORY: ExtraBrushRgb = { r: 252, g: 248, b: 244 };
const LEAD_DARK: ExtraBrushRgb = { r: 24, g: 28, b: 38 };


function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}


function hash(seed: number, salt: number): number {
  const s = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}


function paperTooth(x: number, y: number): number {
  const n1 = Math.sin(x * 0.42 + y * 0.37) * 0.5 + 0.5;
  const n2 = Math.sin(x * 1.13 - y * 0.91 + n1 * 2.4) * 0.5 + 0.5;
  const n3 = hash(Math.floor(x * 0.75), Math.floor(y * 0.75));
  return n1 * 0.3 + n2 * 0.35 + n3 * 0.35;
}


function hexToRgb(hex: string): ExtraBrushRgb {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 210, g: 55, b: 65 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}


function mixRgb(a: ExtraBrushRgb, b: ExtraBrushRgb, t: number): ExtraBrushRgb {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}


function rgbToHsl(rgb: ExtraBrushRgb): { h: number; s: number; l: number } {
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


function hslToRgb(hIn: number, sIn: number, lIn: number): ExtraBrushRgb {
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


function shiftHsl(
  rgb: ExtraBrushRgb,
  dhDeg: number,
  ds: number,
  dl: number
): ExtraBrushRgb {
  const hsl = rgbToHsl(rgb);
  return hslToRgb(
    hsl.h + dhDeg / 360,
    clamp(hsl.s + ds, 0, 1),
    clamp(hsl.l + dl, 0.04, 0.98)
  );
}


function rgba(c: ExtraBrushRgb, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${clamp(a, 0, 1).toFixed(3)})`;
}


function resolvePressure(p: ExtraBrushPoint, enabled: boolean): number {
  if (!enabled) return 0.78;
  if (p.pointerType === 'pen') {
    return clamp(p.pressure > 0 ? p.pressure : 0.5, 0.08, 1);
  }
  const raw = p.pressure > 0 && p.pressure !== 0.5 ? p.pressure : 0.72;
  return clamp(raw, 0.15, 1);
}


function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}


function buildFestivePalette(base: ExtraBrushRgb): ExtraBrushRgb[] {
  const hsl = rgbToHsl(base);
  const sat = Math.max(0.68, hsl.s);
  const lit = clamp(hsl.l, 0.42, 0.64);
  return [
    base,
    hslToRgb(hsl.h + 0.11, Math.min(0.95, sat + 0.08), clamp(lit + 0.12, 0.5, 0.78)),
    hslToRgb(hsl.h + 0.36, sat, lit),
    hslToRgb(hsl.h + 0.54, Math.min(0.92, sat + 0.05), clamp(lit + 0.06, 0.46, 0.72)),
    hslToRgb(hsl.h - 0.14, Math.min(0.95, sat + 0.1), clamp(lit + 0.16, 0.55, 0.82)),
    CREAM,
  ];
}


// ── Cached Soft Gaussian Sprite for Airbrush ────────────────────────────────


let airbrushSpriteCanvas: HTMLCanvasElement | null = null;
let airbrushSpriteColorKey = '';
const AIRBRUSH_SPRITE_DIM = 128;


function getAirbrushSprite(rgb: ExtraBrushRgb, colorKey: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!airbrushSpriteCanvas) {
    airbrushSpriteCanvas = document.createElement('canvas');
    airbrushSpriteCanvas.width = AIRBRUSH_SPRITE_DIM;
    airbrushSpriteCanvas.height = AIRBRUSH_SPRITE_DIM;
  }
  if (airbrushSpriteColorKey !== colorKey) {
    const sctx = airbrushSpriteCanvas.getContext('2d');
    if (!sctx) return null;
    const half = AIRBRUSH_SPRITE_DIM * 0.5;
    // Cache the atomized center and light overspray together. Rotate the
    // grain on each deposit so repeated passes do not reveal a fixed pattern.
    const spray = sctx.createImageData(AIRBRUSH_SPRITE_DIM, AIRBRUSH_SPRITE_DIM);
    for (let i = 0; i < spray.data.length; i += 4) {
      const p = i / 4;
      const x = (p % AIRBRUSH_SPRITE_DIM + 0.5 - half) / half;
      const y = (Math.floor(p / AIRBRUSH_SPRITE_DIM) + 0.5 - half) / half;
      const d = x * x + y * y;
      const falloff = 0.89 * Math.exp(-5.8 * d) + 0.11 * Math.exp(-2.3 * d);
      const scatter = (hash(p, 37) - 0.5) * (0.72 + 1.8 * d);
      spray.data[i] = rgb.r;
      spray.data[i+1] = rgb.g;
      spray.data[i+2] = rgb.b;
      spray.data[i+3] = 255 * falloff * (1 + scatter) * clamp((1-d)*6, 0, 1);
    }
    sctx.putImageData(spray, 0, 0);
    airbrushSpriteColorKey = colorKey;
  }
  return airbrushSpriteCanvas;
}


// ── 1. AIRBRUSH ─────────────────────────────────────────────────────────────


function stampAirbrush(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  pressure: number,
  tiltMag: number,
  tiltAngle: number,
  opacity: number,
  flow: number,
  rgb: ExtraBrushRgb,
  colorKey: string,
  focused: boolean,
  angle: number
): void {
  const mistRadius = radius * (focused ? 1.36 : 2.08) * (1.13 - 0.33 * pressure);
  const density = clamp(opacity * flow * (0.04 + pressure * 0.19) * (focused ? 2.1 : 1), 0.01, 0.55);
  const sprite = getAirbrushSprite(rgb, colorKey);


  ctx.save();
  ctx.translate(x, y);
  if (tiltMag > 0.15) {
    ctx.rotate(tiltAngle);
    ctx.scale(1 + tiltMag * 0.28, 1 - tiltMag * 0.12);
  }


  if (sprite) {
    ctx.rotate(angle);
    ctx.globalAlpha = density;
    ctx.drawImage(sprite, -mistRadius, -mistRadius, mistRadius * 2, mistRadius * 2);
  } else {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, mistRadius);
    grad.addColorStop(0, rgba(rgb, density));
    grad.addColorStop(0.32, rgba(rgb, density * 0.62));
    grad.addColorStop(0.66, rgba(rgb, density * 0.2));
    grad.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, mistRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}


// ── 2. GOUACHE ──────────────────────────────────────────────────────────────


function stampGouache(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  pressure: number,
  tiltMag: number,
  opacity: number,
  flow: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const rx = radius * (0.85 + tiltMag * 0.32);
  const ry = radius * (1.05 + pressure * 0.15);
  const bodyAlpha = clamp(opacity * (0.72 + flow * 0.26) * (0.75 + pressure * 0.25), 0.2, 0.98);
  const creamyLight = shiftHsl(rgb, 4, -0.05, 0.14);
  const creamyDeep = shiftHsl(rgb, -4, 0.04, -0.1);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);


  // Opaque matte creamy pigment core
  ctx.fillStyle = rgba(rgb, bodyAlpha);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.86, ry * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();


  // Organic bristle-streak edge breaks
  const bristles = Math.max(7, Math.min(13, Math.round(radius * 0.55 + 5)));
  for (let i = 0; i < bristles; i++) {
    const frac = bristles === 1 ? 0 : (i / (bristles - 1)) * 2 - 1; // -1..1
    const jitterY = (hash(seed, i * 3.1) - 0.5) * (ry * 0.18);
    const by = frac * ry * 0.92 + jitterY;
    const edgeFactor = 1 - Math.abs(frac) * 0.35;
    const len = rx * (0.95 + hash(seed, i * 5.7) * 0.65) * edgeFactor;
    const thick = Math.max(1.1, (ry * 1.9) / bristles * (0.65 + hash(seed, i * 7.3) * 0.55));
    const toneMix = hash(seed, i * 9.9);
    const col = toneMix > 0.65 ? creamyLight : toneMix < 0.28 ? creamyDeep : rgb;
    const bAlpha = bodyAlpha * (0.58 + hash(seed, i * 11.1) * 0.38);


    ctx.fillStyle = rgba(col, bAlpha);
    ctx.beginPath();
    ctx.ellipse(
      (hash(seed, i * 2.3) - 0.5) * rx * 0.35,
      by,
      len * 0.55,
      thick * 0.5,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }


  // Subtle buttery impasto highlight along upper-left edge
  ctx.strokeStyle = rgba(mixRgb(creamyLight, CREAM, 0.35), bodyAlpha * 0.34);
  ctx.lineWidth = Math.max(1, radius * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-rx * 0.52, -ry * 0.52);
  ctx.quadraticCurveTo(0, -ry * 0.72, rx * 0.48, -ry * 0.44);
  ctx.stroke();


  ctx.restore();
}


// ── 3. CALLIGRAPHY ──────────────────────────────────────────────────────────


function stampCalligraphy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  pressure: number,
  tiltX: number,
  tiltY: number,
  opacity: number,
  rgb: ExtraBrushRgb
): void {
  // Classic -38 degree italic chisel nib with subtle Apple Pencil tilt modulation
  const baseNibAngle = (-38 * Math.PI) / 180;
  const tiltMod = clamp((tiltX * 0.35 - tiltY * 0.2) * (Math.PI / 180), -0.32, 0.32);
  const nibAngle = baseNibAngle + tiltMod;


  const halfLen = Math.max(2.2, radius * (0.72 + pressure * 0.58));
  const halfThick = Math.max(0.75, radius * (0.1 + pressure * 0.12));
  const inkAlpha = clamp(opacity * (0.86 + pressure * 0.14), 0.2, 1);
  const deepInk = shiftHsl(rgb, 0, 0.06, -0.12);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(nibAngle);


  // Crisp chisel nib body
  ctx.fillStyle = rgba(rgb, inkAlpha);
  ctx.beginPath();
  ctx.roundRect(-halfLen, -halfThick, halfLen * 2, halfThick * 2, halfThick * 0.45);
  ctx.fill();


  // Crisp edge definition for holiday ink-pen sharpness
  ctx.fillStyle = rgba(deepInk, inkAlpha * 0.32);
  ctx.fillRect(-halfLen * 0.96, halfThick * 0.35, halfLen * 1.92, halfThick * 0.55);


  ctx.restore();
}


// ── 4. CHARCOAL ─────────────────────────────────────────────────────────────


function stampCharcoal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  pressure: number,
  tiltMag: number,
  tiltAngle: number,
  opacity: number,
  flow: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const spreadX = radius * (1.05 + tiltMag * 1.35);
  const spreadY = radius * (0.85 + tiltMag * 0.42);
  const grains = Math.max(14, Math.min(46, Math.round(radius * (1.5 + tiltMag * 1.4) + 10)));
  const deepCharcoal = shiftHsl(rgb, 0, -0.08, -0.14);
  const baseAlpha = clamp(opacity * flow * (0.24 + pressure * 0.62), 0.06, 0.88);
  const cosA = Math.cos(tiltAngle);
  const sinA = Math.sin(tiltAngle);


  for (let i = 0; i < grains; i++) {
    const a = hash(seed, i * 3.7) * Math.PI * 2;
    const dist = Math.pow(hash(seed, i * 5.3), 0.65);
    const lx = Math.cos(a) * spreadX * dist;
    const ly = Math.sin(a) * spreadY * dist;
    const wx = x + lx * cosA - ly * sinA;
    const wy = y + lx * sinA + ly * cosA;


    const tooth = paperTooth(wx, wy);
    const threshold = 0.62 - pressure * 0.38;
    if (tooth < threshold) continue;


    const gSize = Math.max(0.75, (0.8 + hash(seed, i * 7.9) * 1.9) * (0.7 + radius * 0.04));
    const falloff = 1 - dist * 0.65;
    const gAlpha = baseAlpha * falloff * clamp((tooth - threshold) * 2.4, 0.15, 1);


    ctx.fillStyle = rgba(dist < 0.45 ? deepCharcoal : rgb, gAlpha);
    ctx.fillRect(wx - gSize * 0.5, wy - gSize * 0.5, gSize, gSize * (0.8 + hash(seed, i * 11.3) * 0.6));
  }


  // Broad dry charcoal dust scatter around outer perimeter
  const dustCount = Math.max(4, Math.min(14, Math.round(grains * 0.32)));
  for (let d = 0; d < dustCount; d++) {
    const a = hash(seed, 200 + d * 4.1) * Math.PI * 2;
    const rDist = (0.75 + hash(seed, 200 + d * 6.7) * 0.95) * spreadX;
    const dx = x + Math.cos(a) * rDist;
    const dy = y + Math.sin(a) * rDist * 0.85;
    const ds = 0.6 + hash(seed, 200 + d * 9.1) * 1.3;
    ctx.fillStyle = rgba(rgb, baseAlpha * 0.28);
    ctx.fillRect(dx, dy, ds, ds);
  }
}


// ── 5. PEARL (OPALESCENT MOTHER-OF-PEARL) ───────────────────────────────────


function stampPearl(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  stampIndex: number
): void {
  // Soft opalescent ±35 degree hue shift along stroke
  const hueShift = Math.sin(stampIndex * 0.16) * 35;
  const shifted = shiftHsl(rgb, hueShift, 0.08, 0.16);
  const counterShift = shiftHsl(rgb, -hueShift * 0.85, 0.12, 0.24);
  const body = mixRgb(shifted, PEARL_IVORY, 0.36);
  const rim = mixRgb(counterShift, WHITE, 0.25);


  ctx.save();
  ctx.translate(x, y);


  const grad = ctx.createRadialGradient(
    -radius * 0.28,
    -radius * 0.28,
    radius * 0.08,
    0,
    0,
    radius
  );
  grad.addColorStop(0, rgba(WHITE, opacity * 0.92));
  grad.addColorStop(0.35, rgba(body, opacity * 0.85));
  grad.addColorStop(0.75, rgba(rim, opacity * 0.72));
  grad.addColorStop(1, rgba(shiftHsl(shifted, 0, -0.05, -0.14), opacity * 0.15));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();


  // Curved luminous mother-of-pearl highlight crescent
  ctx.rotate(angle * 0.25);
  ctx.strokeStyle = rgba(WHITE, opacity * 0.72);
  ctx.lineWidth = Math.max(1.1, radius * 0.18);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.62, -Math.PI * 0.86, -Math.PI * 0.34);
  ctx.stroke();


  ctx.restore();
}


// ── 6. HOLOGRAPHIC (Y2K PRISMATIC OIL-SLICK) ────────────────────────────────


function stampHolographic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  stampIndex: number,
  seed: number
): void {
  // Continuous spectrum cycling driven by stroke travel + curvature
  const baseHue = ((stampIndex * 0.028 + angle / (Math.PI * 2) * 0.45) % 1 + 1) % 1;
  const c1 = mixRgb(hslToRgb(baseHue, 0.95, 0.66), rgb, 0.18);
  const c2 = hslToRgb(baseHue + 0.18, 0.98, 0.62);
  const c3 = hslToRgb(baseHue + 0.38, 0.92, 0.56);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);


  // Prismatic diffraction band across stroke width
  const grad = ctx.createLinearGradient(-radius * 0.4, -radius, radius * 0.4, radius);
  grad.addColorStop(0, rgba(c1, opacity * 0.92));
  grad.addColorStop(0.5, rgba(c2, opacity * 0.96));
  grad.addColorStop(1, rgba(c3, opacity * 0.88));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.05, radius * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();


  // Thin metallic silver diffraction highlight line
  ctx.strokeStyle = rgba(WHITE, opacity * 0.55);
  ctx.lineWidth = Math.max(0.9, radius * 0.12);
  ctx.beginPath();
  ctx.moveTo(-radius * 0.62, -radius * 0.35);
  ctx.lineTo(radius * 0.62, -radius * 0.18);
  ctx.stroke();


  // Crisp white micro-specular sparkles
  if (hash(seed, 3.3) > 0.38) {
    const sx = (hash(seed, 5.1) - 0.5) * radius * 1.1;
    const sy = (hash(seed, 7.7) - 0.5) * radius * 1.1;
    const sr = Math.max(1.2, radius * (0.14 + hash(seed, 9.2) * 0.16));
    ctx.strokeStyle = rgba(WHITE, opacity * 0.95);
    ctx.lineWidth = Math.max(0.8, sr * 0.32);
    ctx.beginPath();
    ctx.moveTo(sx - sr, sy);
    ctx.lineTo(sx + sr, sy);
    ctx.moveTo(sx, sy - sr);
    ctx.lineTo(sx, sy + sr);
    ctx.stroke();
  }


  ctx.restore();
}


// ── 7. ENAMEL (3D GLOSSY LIQUID-GLASS DOME) ─────────────────────────────────


function stampEnamel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  rgb: ExtraBrushRgb
): void {
  const rimDark = shiftHsl(rgb, -6, 0.1, -0.34);
  const richBody = shiftHsl(rgb, 0, 0.14, 0.02);
  const bounceLight = shiftHsl(rgb, 10, 0.16, 0.24);


  ctx.save();
  ctx.translate(x, y);


  // Dark vitreous rim contour
  ctx.fillStyle = rgba(rimDark, opacity * 0.92);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();


  // Rich saturated glossy dome body
  const domeR = radius * 0.88;
  const grad = ctx.createRadialGradient(
    -domeR * 0.28,
    -domeR * 0.3,
    domeR * 0.08,
    domeR * 0.1,
    domeR * 0.12,
    domeR * 1.15
  );
  grad.addColorStop(0, rgba(mixRgb(richBody, WHITE, 0.22), opacity * 0.98));
  grad.addColorStop(0.58, rgba(richBody, opacity * 0.98));
  grad.addColorStop(0.88, rgba(bounceLight, opacity * 0.92));
  grad.addColorStop(1, rgba(rimDark, opacity * 0.96));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, domeR, 0, Math.PI * 2);
  ctx.fill();


  // Razor-sharp top-left white specular arc
  ctx.strokeStyle = rgba(WHITE, opacity * 0.92);
  ctx.lineWidth = Math.max(1.2, radius * 0.17);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.62, -Math.PI * 0.84, -Math.PI * 0.42);
  ctx.stroke();


  // Tiny secondary glint dot
  ctx.fillStyle = rgba(WHITE, opacity * 0.86);
  ctx.beginPath();
  ctx.arc(-radius * 0.14, -radius * 0.62, Math.max(0.9, radius * 0.09), 0, Math.PI * 2);
  ctx.fill();


  ctx.restore();
}


// ── 8. STAINED GLASS ────────────────────────────────────────────────────────


function stampStainedGlass(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const sides = hash(seed, 1.3) > 0.45 ? 6 : 5;
  const hueJitter = (hash(seed, 2.7) - 0.5) * 34;
  const litJitter = (hash(seed, 4.1) - 0.5) * 0.14;
  const jewel = shiftHsl(rgb, hueJitter, 0.18, litJitter);
  const backlit = shiftHsl(jewel, 8, 0.15, 0.28);
  const edgeDeep = shiftHsl(jewel, -8, 0.12, -0.24);
  const polyR = radius * (0.95 + hash(seed, 5.9) * 0.28);
  const rot = angle + (hash(seed, 7.1) - 0.5) * 0.8;


  const pts: Array<{ px: number; py: number }> = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + (hash(seed, 10 + i * 2.3) - 0.5) * 0.32;
    const r = polyR * (0.76 + hash(seed, 20 + i * 3.1) * 0.34);
    pts.push({ px: Math.cos(a) * r, py: Math.sin(a) * r });
  }


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);


  ctx.beginPath();
  ctx.moveTo(pts[0].px, pts[0].py);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].px, pts[i].py);
  }
  ctx.closePath();


  // Inner backlit cathedral-glass gradient
  const grad = ctx.createRadialGradient(
    -polyR * 0.18,
    -polyR * 0.22,
    polyR * 0.08,
    0,
    0,
    polyR * 1.08
  );
  grad.addColorStop(0, rgba(mixRgb(backlit, WHITE, 0.32), opacity * 0.94));
  grad.addColorStop(0.55, rgba(jewel, opacity * 0.9));
  grad.addColorStop(1, rgba(edgeDeep, opacity * 0.94));
  ctx.fillStyle = grad;
  ctx.fill();


  // Diagonal glass reflection glint clipped inside facet
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba(WHITE, opacity * 0.36);
  ctx.lineWidth = Math.max(1.2, polyR * 0.18);
  ctx.beginPath();
  ctx.moveTo(-polyR, -polyR * 0.2);
  ctx.lineTo(polyR * 0.3, -polyR * 0.85);
  ctx.stroke();
  ctx.restore();


  // Delicate dark lead-came outline
  ctx.strokeStyle = rgba(LEAD_DARK, opacity * 0.92);
  ctx.lineWidth = Math.max(1.1, radius * 0.12);
  ctx.lineJoin = 'round';
  ctx.stroke();


  ctx.restore();
}


// ── 9. PINE BOUGH ───────────────────────────────────────────────────────────


function stampPineBough(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const darkPine = shiftHsl(rgb, -8, 0.06, -0.22);
  const lightPine = shiftHsl(rgb, 12, 0.1, 0.18);
  const bark = mixRgb(shiftHsl(rgb, -24, -0.35, -0.34), { r: 78, g: 52, b: 34 }, 0.55);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);


  // Woody central twig spine
  ctx.strokeStyle = rgba(bark, opacity * 0.82);
  ctx.lineWidth = Math.max(1.2, radius * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-radius * 0.48, 0);
  ctx.lineTo(radius * 0.48, 0);
  ctx.stroke();


  // Layered radiating evergreen pine needles (back shadow -> mid -> bright tips)
  const layers: Array<{ col: ExtraBrushRgb; count: number; lenScale: number; alpha: number }> = [
    { col: darkPine, count: 8, lenScale: 1.05, alpha: 0.9 },
    { col: rgb, count: 8, lenScale: 0.96, alpha: 0.92 },
    { col: lightPine, count: 6, lenScale: 0.84, alpha: 0.86 },
  ];


  for (let l = 0; l < layers.length; l++) {
    const layer = layers[l];
    ctx.strokeStyle = rgba(layer.col, opacity * layer.alpha);
    ctx.lineWidth = Math.max(0.9, radius * (0.11 - l * 0.018));
    ctx.lineCap = 'round';


    for (let i = 0; i < layer.count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const salt = l * 40 + i * 3.7;
      const originX = (hash(seed, salt) - 0.5) * radius * 0.72;
      const fanAngle = side * (0.42 + hash(seed, salt + 1.1) * 0.78);
      const len = radius * layer.lenScale * (0.68 + hash(seed, salt + 2.3) * 0.52);
      const tipX = originX + Math.cos(fanAngle) * len;
      const tipY = Math.sin(fanAngle) * len;
      const midX = originX + Math.cos(fanAngle) * len * 0.52;
      const midY = Math.sin(fanAngle) * len * 0.46;


      ctx.beginPath();
      ctx.moveTo(originX, 0);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();
    }
  }


  ctx.restore();
}


// ── 10. AUTUMN LEAVES ───────────────────────────────────────────────────────


function drawMapleLeafPath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.65);
  // Bottom-left lobe
  ctx.lineTo(-r * 0.45, r * 0.48);
  ctx.lineTo(-r * 0.34, r * 0.24);
  // Mid-left lobe
  ctx.lineTo(-r * 0.92, r * 0.08);
  ctx.lineTo(-r * 0.68, -r * 0.14);
  ctx.lineTo(-r * 0.78, -r * 0.34);
  ctx.lineTo(-r * 0.34, -r * 0.28);
  // Center crown lobe
  ctx.lineTo(-r * 0.24, -r * 0.68);
  ctx.lineTo(0, -r * 1.0);
  ctx.lineTo(r * 0.24, -r * 0.68);
  ctx.lineTo(r * 0.34, -r * 0.28);
  // Mid-right lobe
  ctx.lineTo(r * 0.78, -r * 0.34);
  ctx.lineTo(r * 0.68, -r * 0.14);
  ctx.lineTo(r * 0.92, r * 0.08);
  ctx.lineTo(r * 0.34, r * 0.24);
  // Bottom-right lobe
  ctx.lineTo(r * 0.45, r * 0.48);
  ctx.closePath();
}


function drawOakLeafPath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.72);
  ctx.bezierCurveTo(-r * 0.45, r * 0.52, -r * 0.65, r * 0.22, -r * 0.32, r * 0.08);
  ctx.bezierCurveTo(-r * 0.76, -r * 0.06, -r * 0.72, -r * 0.46, -r * 0.3, -r * 0.42);
  ctx.bezierCurveTo(-r * 0.46, -r * 0.78, -r * 0.18, -r * 1.0, 0, -r * 0.98);
  ctx.bezierCurveTo(r * 0.18, -r * 1.0, r * 0.46, -r * 0.78, r * 0.3, -r * 0.42);
  ctx.bezierCurveTo(r * 0.72, -r * 0.46, r * 0.76, -r * 0.06, r * 0.32, r * 0.08);
  ctx.bezierCurveTo(r * 0.65, r * 0.22, r * 0.45, r * 0.52, 0, r * 0.72);
  ctx.closePath();
}


function stampAutumnLeaves(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const leafCount = hash(seed, 1.1) > 0.42 ? 2 : 1;


  for (let i = 0; i < leafCount; i++) {
    const salt = i * 29.3;
    const ox = (hash(seed, salt + 2.1) - 0.5) * radius * 0.95;
    const oy = (hash(seed, salt + 3.7) - 0.5) * radius * 0.95;
    const leafR = radius * (0.64 + hash(seed, salt + 5.1) * 0.46);
    const rot = angle + (hash(seed, salt + 6.9) - 0.5) * Math.PI * 1.8;


    // Warm russet / amber / gold hue jitter around active color
    const hueShift = -18 + hash(seed, salt + 8.3) * 48;
    const litShift = -0.08 + hash(seed, salt + 9.7) * 0.2;
    const leafCol = shiftHsl(rgb, hueShift, 0.14, litShift);
    const leafDark = shiftHsl(leafCol, -10, 0.08, -0.2);
    const leafTip = shiftHsl(leafCol, 14, 0.12, 0.16);
    const isMaple = hash(seed, salt + 11.4) > 0.42;


    ctx.save();
    ctx.translate(x + ox, y + oy);
    ctx.rotate(rot);


    // Soft leaf drop shadow
    ctx.save();
    ctx.translate(leafR * 0.08, leafR * 0.1);
    if (isMaple) drawMapleLeafPath(ctx, leafR);
    else drawOakLeafPath(ctx, leafR);
    ctx.fillStyle = rgba({ r: 32, g: 18, b: 10 }, opacity * 0.18);
    ctx.fill();
    ctx.restore();


    // Leaf body with warm tip-to-stem gradient
    if (isMaple) drawMapleLeafPath(ctx, leafR);
    else drawOakLeafPath(ctx, leafR);


    const grad = ctx.createLinearGradient(0, -leafR, 0, leafR * 0.72);
    grad.addColorStop(0, rgba(leafTip, opacity * 0.96));
    grad.addColorStop(0.55, rgba(leafCol, opacity * 0.95));
    grad.addColorStop(1, rgba(leafDark, opacity * 0.96));
    ctx.fillStyle = grad;
    ctx.fill();


    // Stem & delicate leaf veins
    ctx.strokeStyle = rgba(leafDark, opacity * 0.72);
    ctx.lineWidth = Math.max(0.8, leafR * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, leafR * 0.98);
    ctx.lineTo(0, -leafR * 0.62);
    ctx.moveTo(0, leafR * 0.22);
    ctx.lineTo(-leafR * 0.42, -leafR * 0.06);
    ctx.moveTo(0, leafR * 0.22);
    ctx.lineTo(leafR * 0.42, -leafR * 0.06);
    ctx.stroke();


    ctx.restore();
  }
}


// ── 11. FROST (BRANCHING ICE-FERN DENDRITES + CRYSTALLINE MIST) ─────────────


function stampFrost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const frostTint = mixRgb(rgb, ICE_WHITE, 0.58);
  const brightIce = mixRgb(rgb, WHITE, 0.82);


  ctx.save();
  ctx.translate(x, y);


  // Pale crystalline winter mist halo
  const mistR = radius * 1.32;
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, mistR);
  grad.addColorStop(0, rgba(brightIce, opacity * 0.34));
  grad.addColorStop(0.55, rgba(frostTint, opacity * 0.18));
  grad.addColorStop(1, rgba(frostTint, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, mistR, 0, Math.PI * 2);
  ctx.fill();


  // Branching ice-fern frost dendrites
  const arms = 4 + Math.floor(hash(seed, 1.7) * 3); // 4..6 arms
  const baseRot = hash(seed, 2.9) * Math.PI * 2;
  ctx.lineCap = 'round';


  for (let a = 0; a < arms; a++) {
    const armAngle = baseRot + (a / arms) * Math.PI * 2 + (hash(seed, 10 + a) - 0.5) * 0.35;
    const armLen = radius * (0.68 + hash(seed, 20 + a) * 0.52);


    ctx.save();
    ctx.rotate(armAngle);


    // Main dendrite spine
    ctx.strokeStyle = rgba(brightIce, opacity * 0.86);
    ctx.lineWidth = Math.max(0.8, radius * 0.075);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(armLen, 0);
    ctx.stroke();


    // Feathery crystal side-barbs at 55 degrees
    const barbPairs = 3;
    ctx.strokeStyle = rgba(frostTint, opacity * 0.78);
    ctx.lineWidth = Math.max(0.65, radius * 0.055);
    for (let b = 1; b <= barbPairs; b++) {
      const t = b / (barbPairs + 0.7);
      const bx = armLen * t;
      const bLen = armLen * (0.42 - t * 0.24);
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + bLen * 0.58, -bLen * 0.82);
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + bLen * 0.58, bLen * 0.82);
      ctx.stroke();
    }


    ctx.restore();
  }


  // Tiny crystalline center & rim ice glints
  ctx.fillStyle = rgba(WHITE, opacity * 0.92);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, radius * 0.11), 0, Math.PI * 2);
  ctx.fill();


  ctx.restore();
}


// ── 12. STARFIELD ───────────────────────────────────────────────────────────


function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  outerR: number,
  color: string
): void {
  const innerR = outerR * 0.24;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(sx, sy - outerR);
  ctx.lineTo(sx + innerR, sy - innerR);
  ctx.lineTo(sx + outerR, sy);
  ctx.lineTo(sx + innerR, sy + innerR);
  ctx.lineTo(sx, sy + outerR);
  ctx.lineTo(sx - innerR, sy + innerR);
  ctx.lineTo(sx - outerR, sy);
  ctx.lineTo(sx - innerR, sy - innerR);
  ctx.closePath();
  ctx.fill();
}


function stampStarfield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const deepTwilight = shiftHsl(rgb, -10, 0.14, -0.26);
  const nebulaWisp = shiftHsl(rgb, 24, 0.22, 0.08);
  const mistR = radius * 1.45;


  ctx.save();
  ctx.translate(x, y);


  // Deep twilight nebula mist
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, mistR);
  grad.addColorStop(0, rgba(deepTwilight, opacity * 0.58));
  grad.addColorStop(0.52, rgba(nebulaWisp, opacity * 0.26));
  grad.addColorStop(1, rgba(deepTwilight, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, mistR, 0, Math.PI * 2);
  ctx.fill();


  // Crisp pinpoint stars
  const pinCount = Math.max(5, Math.min(12, Math.round(radius * 0.35 + 4)));
  for (let i = 0; i < pinCount; i++) {
    const a = hash(seed, i * 4.3) * Math.PI * 2;
    const d = Math.pow(hash(seed, i * 6.1), 0.6) * radius * 1.2;
    const px = Math.cos(a) * d;
    const py = Math.sin(a) * d;
    const pr = 0.55 + hash(seed, i * 8.9) * 1.25;
    const tintRoll = hash(seed, i * 11.7);
    const starCol =
      tintRoll > 0.72
        ? { r: 255, g: 244, b: 210 }
        : tintRoll < 0.28
        ? ICE_WHITE
        : WHITE;


    ctx.fillStyle = rgba(starCol, opacity * (0.65 + hash(seed, i * 13.1) * 0.35));
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }


  // 1-2 crisp 4-point star twinkles
  const twinkleCount = hash(seed, 91.3) > 0.45 ? 2 : 1;
  for (let t = 0; t < twinkleCount; t++) {
    const a = hash(seed, 100 + t * 5.7) * Math.PI * 2;
    const d = hash(seed, 100 + t * 7.3) * radius * 0.95;
    const tx = Math.cos(a) * d;
    const ty = Math.sin(a) * d;
    const tr = Math.max(2.6, radius * (0.2 + hash(seed, 100 + t * 9.9) * 0.22));


    const glow = ctx.createRadialGradient(tx, ty, 0, tx, ty, tr * 1.1);
    glow.addColorStop(0, rgba(WHITE, opacity * 0.55));
    glow.addColorStop(1, rgba(WHITE, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, ty, tr * 1.1, 0, Math.PI * 2);
    ctx.fill();


    drawFourPointStar(ctx, tx, ty, tr, rgba(WHITE, opacity * 0.96));
  }


  ctx.restore();
}


// ── 13. PIPING (3D RUFFLED BUTTERCREAM / ROYAL ICING) ───────────────────────


function drawScallopPath(ctx: CanvasRenderingContext2D, r: number, lobes: number): void {
  const steps = lobes * 10;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const wave = 1 + 0.16 * Math.cos(theta * lobes);
    const px = Math.cos(theta) * r * 0.84 * wave;
    const py = Math.sin(theta) * r * 1.04 * wave;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}


function stampPiping(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  rgb: ExtraBrushRgb
): void {
  const icingBase = mixRgb(rgb, CREAM, 0.26);
  const icingShadow = shiftHsl(icingBase, -8, 0.08, -0.22);
  const icingHighlight = mixRgb(icingBase, WHITE, 0.72);
  const lobes = 7;


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);


  // Soft underside drop shadow
  ctx.save();
  ctx.translate(radius * 0.08, radius * 0.18);
  drawScallopPath(ctx, radius, lobes);
  ctx.fillStyle = rgba(shiftHsl(icingShadow, 0, -0.1, -0.25), opacity * 0.34);
  ctx.fill();
  ctx.restore();


  // 3D extruded fluted icing body
  drawScallopPath(ctx, radius, lobes);
  const grad = ctx.createRadialGradient(
    -radius * 0.25,
    -radius * 0.28,
    radius * 0.08,
    radius * 0.12,
    radius * 0.15,
    radius * 1.15
  );
  grad.addColorStop(0, rgba(icingHighlight, opacity * 0.98));
  grad.addColorStop(0.52, rgba(icingBase, opacity * 0.98));
  grad.addColorStop(1, rgba(icingShadow, opacity * 0.96));
  ctx.fillStyle = grad;
  ctx.fill();


  // Subtle fluted shadow grooves radiating from star tip
  ctx.strokeStyle = rgba(icingShadow, opacity * 0.42);
  ctx.lineWidth = Math.max(0.8, radius * 0.075);
  ctx.lineCap = 'round';
  for (let i = 0; i < lobes; i++) {
    const a = ((i + 0.5) / lobes) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.2, Math.sin(a) * radius * 0.24);
    ctx.lineTo(Math.cos(a) * radius * 0.72, Math.sin(a) * radius * 0.88);
    ctx.stroke();
  }


  // Glossy cream ridge highlight along upper crest
  ctx.strokeStyle = rgba(WHITE, opacity * 0.82);
  ctx.lineWidth = Math.max(1.1, radius * 0.14);
  ctx.beginPath();
  ctx.arc(-radius * 0.05, -radius * 0.05, radius * 0.48, -Math.PI * 0.9, -Math.PI * 0.28);
  ctx.stroke();


  ctx.restore();
}


// ── 14. SPRINKLES (3D CAPSULES + NONPAREIL PEARLS) ──────────────────────────


function stampSprinkles(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const palette = buildFestivePalette(rgb);
  const capsuleCount = 2 + Math.floor(hash(seed, 1.3) * 3); // 2..4 capsules
  const pearlCount = 2 + Math.floor(hash(seed, 2.7) * 2); // 2..3 nonpareils


  // 3D rounded capsule sprinkles
  for (let i = 0; i < capsuleCount; i++) {
    const salt = i * 19.7;
    const a = hash(seed, salt + 1.1) * Math.PI * 2;
    const d = Math.pow(hash(seed, salt + 2.3), 0.65) * radius * 1.1;
    const sx = x + Math.cos(a) * d;
    const sy = y + Math.sin(a) * d;
    const rot = hash(seed, salt + 3.9) * Math.PI;
    const capLen = Math.max(4.5, radius * (0.48 + hash(seed, salt + 5.1) * 0.28));
    const capR = Math.max(1.4, capLen * 0.26);
    const col = palette[Math.floor(hash(seed, salt + 6.7) * palette.length)];
    const darkCol = shiftHsl(col, 0, 0.06, -0.22);


    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);


    // Contact shadow
    ctx.strokeStyle = rgba({ r: 20, g: 16, b: 14 }, opacity * 0.2);
    ctx.lineWidth = capR * 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-capLen * 0.5 + 0.8, 1.0);
    ctx.lineTo(capLen * 0.5 + 0.8, 1.0);
    ctx.stroke();


    // Capsule shadow edge
    ctx.strokeStyle = rgba(darkCol, opacity * 0.96);
    ctx.lineWidth = capR * 2;
    ctx.beginPath();
    ctx.moveTo(-capLen * 0.5, 0);
    ctx.lineTo(capLen * 0.5, 0);
    ctx.stroke();


    // Vibrant capsule body
    ctx.strokeStyle = rgba(col, opacity * 0.98);
    ctx.lineWidth = capR * 1.65;
    ctx.beginPath();
    ctx.moveTo(-capLen * 0.48, -capR * 0.14);
    ctx.lineTo(capLen * 0.48, -capR * 0.14);
    ctx.stroke();


    // Crisp white specular highlight dot/streak
    ctx.strokeStyle = rgba(WHITE, opacity * 0.86);
    ctx.lineWidth = Math.max(0.7, capR * 0.48);
    ctx.beginPath();
    ctx.moveTo(-capLen * 0.3, -capR * 0.45);
    ctx.lineTo(capLen * 0.16, -capR * 0.45);
    ctx.stroke();


    ctx.restore();
  }


  // Tiny spherical nonpareil pearls
  for (let p = 0; p < pearlCount; p++) {
    const salt = 120 + p * 17.3;
    const a = hash(seed, salt + 1.1) * Math.PI * 2;
    const d = (0.25 + hash(seed, salt + 2.9) * 0.95) * radius;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d;
    const pr = Math.max(1.3, radius * (0.12 + hash(seed, salt + 4.3) * 0.08));
    const col = palette[Math.floor(hash(seed, salt + 6.1) * palette.length)];


    ctx.fillStyle = rgba(col, opacity * 0.96);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();


    ctx.fillStyle = rgba(WHITE, opacity * 0.9);
    ctx.beginPath();
    ctx.arc(px - pr * 0.32, py - pr * 0.32, Math.max(0.55, pr * 0.34), 0, Math.PI * 2);
    ctx.fill();
  }
}


// ── 15. VELVET (CRUSHED-VELVET PLUSH FIBER NAP) ─────────────────────────────


function stampVelvet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  tiltMag: number,
  opacity: number,
  flow: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  // Crushed-velvet nap sheen wave varies smoothly across the canvas
  const napWave = Math.sin(x * 0.042 + y * 0.031) * 0.5 + 0.5;
  const deepPile = shiftHsl(rgb, -6, 0.1, -0.22);
  const sheenPile = shiftHsl(rgb, 8, 0.06, 0.24);
  const baseCol = mixRgb(deepPile, rgb, 0.4 + napWave * 0.45);
  const baseAlpha = clamp(opacity * flow * 0.65, 0.14, 0.88);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);


  // Soft plush under-pile
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.05);
  grad.addColorStop(0, rgba(baseCol, baseAlpha));
  grad.addColorStop(0.7, rgba(deepPile, baseAlpha * 0.65));
  grad.addColorStop(1, rgba(deepPile, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.05, 0, Math.PI * 2);
  ctx.fill();


  // Directional plush micro-fibers with crushed sheen contrast
  const fibers = Math.max(12, Math.min(24, Math.round(radius * 0.85 + 8)));
  ctx.lineCap = 'round';
  for (let i = 0; i < fibers; i++) {
    const fy = (hash(seed, i * 3.1) - 0.5) * radius * 1.75;
    const fx = (hash(seed, i * 5.3) - 0.5) * radius * 0.9;
    const fLen = radius * (0.28 + hash(seed, i * 7.7) * 0.34) * (1 + tiltMag * 0.3);
    const fAngle = (hash(seed, i * 9.1) - 0.5) * 0.28;
    const isSheen = hash(seed, i * 11.9) < 0.28 + napWave * 0.48;
    const fCol = isSheen ? sheenPile : deepPile;


    ctx.strokeStyle = rgba(fCol, baseAlpha * (isSheen ? 0.58 : 0.72));
    ctx.lineWidth = Math.max(0.8, radius * 0.085);
    ctx.beginPath();
    ctx.moveTo(fx - Math.cos(fAngle) * fLen * 0.5, fy - Math.sin(fAngle) * fLen * 0.5);
    ctx.lineTo(fx + Math.cos(fAngle) * fLen * 0.5, fy + Math.sin(fAngle) * fLen * 0.5);
    ctx.stroke();
  }


  ctx.restore();
}


// ── 16. STITCHES (EMBROIDERY CROSS-STITCHES & RUNNING STITCHES) ─────────────


function stampStitches(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  stampIndex: number
): void {
  const threadDark = shiftHsl(rgb, 0, 0.08, -0.26);
  const threadLight = shiftHsl(rgb, 5, -0.04, 0.24);
  const dimpleCol = { r: 28, g: 22, b: 20 };
  const half = radius * 0.58;
  const threadW = Math.max(1.5, radius * 0.24);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';


  const drawDimple = (dx: number, dy: number) => {
    ctx.fillStyle = rgba(dimpleCol, opacity * 0.46);
    ctx.beginPath();
    ctx.arc(dx, dy, Math.max(0.9, threadW * 0.42), 0, Math.PI * 2);
    ctx.fill();
  };


  const drawThreadSegment = (x1: number, y1: number, x2: number, y2: number) => {
    // Shadow underneath thread
    ctx.strokeStyle = rgba(threadDark, opacity * 0.55);
    ctx.lineWidth = threadW * 1.15;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + threadW * 0.22);
    ctx.lineTo(x2, y2 + threadW * 0.22);
    ctx.stroke();


    // Main embroidery floss
    ctx.strokeStyle = rgba(rgb, opacity * 0.96);
    ctx.lineWidth = threadW;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();


    // Subtle twisted cotton highlight
    ctx.strokeStyle = rgba(threadLight, opacity * 0.62);
    ctx.lineWidth = Math.max(0.7, threadW * 0.34);
    ctx.beginPath();
    ctx.moveTo(x1 + (x2 - x1) * 0.16, y1 + (y2 - y1) * 0.16 - threadW * 0.15);
    ctx.lineTo(x1 + (x2 - x1) * 0.84, y1 + (y2 - y1) * 0.84 - threadW * 0.15);
    ctx.stroke();
  };


  if (stampIndex % 3 !== 2) {
    // Crisp hand-sewn embroidery cross-stitch (X) with 4 corner dimples
    drawDimple(-half, -half);
    drawDimple(half, half);
    drawDimple(-half, half);
    drawDimple(half, -half);


    // Lower leg of X
    drawThreadSegment(-half, -half, half, half);
    // Upper leg of X
    drawThreadSegment(-half, half, half, -half);
  } else {
    // Alternating running stitch dash with 2 needle-hole dimples
    drawDimple(-half * 0.9, 0);
    drawDimple(half * 0.9, 0);
    drawThreadSegment(-half * 0.9, 0, half * 0.9, 0);
  }


  ctx.restore();
}


// ── 17. CANDY (TWIST-STRIPED PEPPERMINT CANDY-CANE RIBBON) ──────────────────


function stampCandy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  stampIndex: number
): void {
  const candyWhite: ExtraBrushRgb = { r: 252, g: 249, b: 247 };
  const candyShade = shiftHsl(rgb, -4, 0.12, -0.22);
  const phase = (stampIndex * 0.24) % 1;
  const isStripe = phase < 0.44;
  const isPinStripe = phase >= 0.62 && phase < 0.72;


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);


  // Diagonal twisted candy slice
  const sliceW = Math.max(2.2, radius * 0.48);
  const tubeH = radius * 0.96;


  // Base cylindrical peppermint body
  const baseCol = isStripe ? rgb : isPinStripe ? shiftHsl(rgb, 14, 0.08, 0.08) : candyWhite;
  const edgeCol = isStripe ? candyShade : { r: 214, g: 210, b: 215 };


  const grad = ctx.createLinearGradient(0, -tubeH, 0, tubeH);
  grad.addColorStop(0, rgba(mixRgb(baseCol, WHITE, 0.22), opacity * 0.98));
  grad.addColorStop(0.55, rgba(baseCol, opacity * 0.98));
  grad.addColorStop(1, rgba(edgeCol, opacity * 0.98));


  ctx.fillStyle = grad;
  ctx.beginPath();
  // Sheared diagonal twist ribbon segment
  const shear = tubeH * 0.55;
  ctx.moveTo(-sliceW + shear, -tubeH);
  ctx.lineTo(sliceW + shear, -tubeH);
  ctx.lineTo(sliceW - shear, tubeH);
  ctx.lineTo(-sliceW - shear, tubeH);
  ctx.closePath();
  ctx.fill();


  // Glossy hard-candy glass sheen along upper curve
  ctx.strokeStyle = rgba(WHITE, opacity * 0.78);
  ctx.lineWidth = Math.max(1.2, radius * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-sliceW * 0.9, -tubeH * 0.48);
  ctx.lineTo(sliceW * 0.9, -tubeH * 0.48);
  ctx.stroke();


  ctx.restore();
}


// ── 18. PEARLS (3D SPHERICAL LUSTROUS BEADS) ────────────────────────────────


function stampPearls(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  rgb: ExtraBrushRgb
): void {
  const beadR = radius * 0.9;
  const pearlTint = mixRgb(rgb, PEARL_IVORY, 0.52);
  const pearlShadow = shiftHsl(pearlTint, -10, 0.08, -0.28);
  const rimBounce = shiftHsl(pearlTint, 16, 0.1, 0.16);


  ctx.save();
  ctx.translate(x, y);


  // Soft contact shadow underneath bead
  ctx.fillStyle = rgba({ r: 24, g: 20, b: 28 }, opacity * 0.26);
  ctx.beginPath();
  ctx.ellipse(beadR * 0.14, beadR * 0.28, beadR * 0.92, beadR * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();


  // 3D lustrous spherical bead gradient
  const grad = ctx.createRadialGradient(
    -beadR * 0.34,
    -beadR * 0.34,
    beadR * 0.06,
    beadR * 0.08,
    beadR * 0.08,
    beadR * 1.08
  );
  grad.addColorStop(0, rgba(WHITE, opacity * 0.98));
  grad.addColorStop(0.28, rgba(mixRgb(pearlTint, WHITE, 0.38), opacity * 0.98));
  grad.addColorStop(0.68, rgba(pearlTint, opacity * 0.98));
  grad.addColorStop(0.88, rgba(pearlShadow, opacity * 0.96));
  grad.addColorStop(1, rgba(rimBounce, opacity * 0.92));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, beadR, 0, Math.PI * 2);
  ctx.fill();


  // Crisp pinpoint specular dot
  ctx.fillStyle = rgba(WHITE, opacity * 0.96);
  ctx.beginPath();
  ctx.arc(-beadR * 0.34, -beadR * 0.34, Math.max(1.1, beadR * 0.18), 0, Math.PI * 2);
  ctx.fill();


  ctx.restore();
}


// ── 19. CONFETTI (TUMBLING METALLIC SQUARES, CIRCLES & MICRO-STARS) ─────────


function drawFivePointStar(ctx: CanvasRenderingContext2D, r: number): void {
  const inner = r * 0.44;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI * 0.5;
    const rad = i % 2 === 0 ? r : inner;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}


function stampConfetti(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  rgb: ExtraBrushRgb,
  seed: number
): void {
  const palette = buildFestivePalette(rgb);
  const pieces = 3 + Math.floor(hash(seed, 1.9) * 3); // 3..5 pieces


  for (let i = 0; i < pieces; i++) {
    const salt = i * 23.1;
    const a = hash(seed, salt + 1.1) * Math.PI * 2;
    const d = Math.pow(hash(seed, salt + 2.7), 0.62) * radius * 1.28;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d;
    const rot = hash(seed, salt + 4.3) * Math.PI * 2;
    const size = Math.max(2.6, radius * (0.24 + hash(seed, salt + 5.9) * 0.24));
    const col = palette[Math.floor(hash(seed, salt + 7.1) * palette.length)];
    const metallicBright = mixRgb(col, WHITE, 0.58);
    const metallicDeep = shiftHsl(col, -6, 0.1, -0.2);
    const shapeRoll = hash(seed, salt + 8.7);


    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);


    const grad = ctx.createLinearGradient(-size, -size, size, size);
    grad.addColorStop(0, rgba(metallicBright, opacity * 0.96));
    grad.addColorStop(0.45, rgba(col, opacity * 0.96));
    grad.addColorStop(1, rgba(metallicDeep, opacity * 0.96));
    ctx.fillStyle = grad;


    if (shapeRoll < 0.44) {
      // Tumbling perspective-foreshortened metallic square/rectangle
      const squash = 0.42 + hash(seed, salt + 10.3) * 0.58;
      ctx.fillRect(-size * 0.65, -size * 0.65 * squash, size * 1.3, size * 1.3 * squash);
    } else if (shapeRoll < 0.74) {
      // Metallic circle dot
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.52, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Metallic micro-star
      drawFivePointStar(ctx, size * 0.75);
      ctx.fill();
    }


    // Crisp foil glint edge
    ctx.fillStyle = rgba(WHITE, opacity * 0.62);
    ctx.fillRect(-size * 0.28, -size * 0.28, Math.max(0.8, size * 0.32), Math.max(0.7, size * 0.16));


    ctx.restore();
  }
}


// ── 20. HALFTONE (RETRO 2000s BEN-DAY DOT SCREEN ON ROTATED GRID) ───────────


const HALFTONE_ANGLE = (22.5 * Math.PI) / 180;
const HALFTONE_COS = Math.cos(HALFTONE_ANGLE);
const HALFTONE_SIN = Math.sin(HALFTONE_ANGLE);


function stampHalftone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  baseRadius: number,
  pressure: number,
  opacity: number,
  rgb: ExtraBrushRgb
): void {
  const cellSize = Math.max(4.5, Math.min(22, baseRadius * 0.56));
  const footprintR = baseRadius * (0.82 + pressure * 0.42);
  const dotAlpha = clamp(opacity * 0.92, 0.15, 1);


  // Transform brush center into rotated screen grid space
  const uCenter = x * HALFTONE_COS + y * HALFTONE_SIN;
  const vCenter = -x * HALFTONE_SIN + y * HALFTONE_COS;


  const uMin = Math.floor((uCenter - footprintR) / cellSize);
  const uMax = Math.ceil((uCenter + footprintR) / cellSize);
  const vMin = Math.floor((vCenter - footprintR) / cellSize);
  const vMax = Math.ceil((vCenter + footprintR) / cellSize);


  ctx.fillStyle = rgba(rgb, dotAlpha);
  ctx.beginPath();


  for (let iu = uMin; iu <= uMax; iu++) {
    const u = iu * cellSize;
    const du = u - uCenter;
    for (let iv = vMin; iv <= vMax; iv++) {
      const v = iv * cellSize;
      const dv = v - vCenter;
      const dist = Math.hypot(du, dv);
      if (dist > footprintR) continue;


      const falloff = 1 - (dist / footprintR) * 0.58;
      // Dot radius driven cleanly by Apple Pencil pressure and radial falloff
      const dotR = cellSize * (0.14 + pressure * 0.34) * falloff;
      if (dotR < 0.55) continue;


      // Rotate grid point back to canvas space
      const gx = u * HALFTONE_COS - v * HALFTONE_SIN;
      const gy = u * HALFTONE_SIN + v * HALFTONE_COS;


      ctx.moveTo(gx + dotR, gy);
      ctx.arc(gx, gy, dotR, 0, Math.PI * 2);
    }
  }


  ctx.fill();
}


// ── Per-Brush Spacing & Main Dispatcher ─────────────────────────────────────


function getExtraBrushSpacing(type: ExtraBrushType, baseRadius: number): number {
  switch (type) {
    case 'calligraphy':
      return Math.max(0.7, baseRadius * 0.08);
    case 'airbrush':
    case 'enamel':
    case 'candy':
      return Math.max(1.2, baseRadius * 0.18);
    case 'gouache':
    case 'holographic':
      return Math.max(1.4, baseRadius * 0.2);
    case 'pearl':
      return Math.max(1.5, baseRadius * 0.22);
    case 'charcoal':
      return Math.max(1.6, baseRadius * 0.24);
    case 'velvet':
      return Math.max(1.8, baseRadius * 0.28);
    case 'halftone':
      return Math.max(2.2, baseRadius * 0.35);
    case 'piping':
      return Math.max(2.4, baseRadius * 0.42);
    case 'pinebough':
      return Math.max(2.8, baseRadius * 0.48);
    case 'frost':
      return Math.max(3.5, baseRadius * 0.62);
    case 'starfield':
      return Math.max(4.0, baseRadius * 0.65);
    case 'stainedglass':
      return Math.max(4.5, baseRadius * 0.78);
    case 'sprinkles':
      return Math.max(4.5, baseRadius * 0.85);
    case 'confetti':
      return Math.max(5.0, baseRadius * 0.95);
    case 'autumnleaves':
      return Math.max(5.5, baseRadius * 1.05);
    case 'stitches':
      return Math.max(5.5, baseRadius * 1.15);
    case 'pearls':
      return Math.max(6.0, baseRadius * 1.78);
  }
}


export function renderExtraBrushSegment(
  ctx: CanvasRenderingContext2D,
  from: ExtraBrushPoint,
  to: ExtraBrushPoint,
  type: ExtraBrushType,
  size: number,
  opacity: number,
  flow: number,
  colorHex: string,
  pressureSensitivity: boolean,
  state: ExtraBrushState,
  focused = false
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const baseRadius = Math.max(1.5, size * 0.5);
  const spacing = getExtraBrushSpacing(type, baseRadius);
  const rgb = hexToRgb(colorHex);


  // Smooth stroke tangent angle across 120Hz Apple Pencil segments
  if (dist > 0.35) {
    const rawAngle = Math.atan2(dy, dx);
    if (!state.angleInit) {
      state.smoothAngle = rawAngle;
      state.angleInit = true;
    } else {
      state.smoothAngle = lerpAngle(state.smoothAngle, rawAngle, 0.38);
    }
  } else if (!state.angleInit) {
    state.smoothAngle = -0.35;
  }


  const pStart = resolvePressure(from, pressureSensitivity);
  const pEnd = resolvePressure(to, pressureSensitivity);
  const clampedOpacity = clamp(opacity, 0.02, 1);
  const clampedFlow = clamp(flow, 0.05, 1);


  const emitStamp = (sx: number, sy: number, t: number): void => {
    const pressure = pStart + (pEnd - pStart) * t;
    const tiltX = (from.tiltX || 0) + ((to.tiltX || 0) - (from.tiltX || 0)) * t;
    const tiltY = (from.tiltY || 0) + ((to.tiltY || 0) - (from.tiltY || 0)) * t;
    const tiltMag = clamp(Math.hypot(tiltX, tiltY) / 65, 0, 1);
    const tiltAngle = Math.atan2(tiltY || 0.2, tiltX || 0.8);


    const radius = Math.max(1.4, baseRadius * (0.38 + pressure * 0.72));
    const effOpacity = clamp(clampedOpacity * (0.7 + pressure * 0.3), 0.06, 1);
    const idx = state.stampIndex;
    const stampSeed = state.seed + idx * 17.53;
    state.stampIndex += 1;


    switch (type) {
      case 'airbrush':
        stampAirbrush(
          ctx,
          sx,
          sy,
          radius,
          pressure,
          tiltMag,
          tiltAngle,
          clampedOpacity,
          clampedFlow,
          rgb,
          colorHex,
          focused,
          stampSeed
        );
        break;
      case 'gouache':
        stampGouache(
          ctx,
          sx,
          sy,
          radius,
          state.smoothAngle,
          pressure,
          tiltMag,
          clampedOpacity,
          clampedFlow,
          rgb,
          stampSeed
        );
        break;
      case 'calligraphy':
        stampCalligraphy(ctx, sx, sy, baseRadius, pressure, tiltX, tiltY, clampedOpacity, rgb);
        break;
      case 'charcoal':
        stampCharcoal(
          ctx,
          sx,
          sy,
          radius,
          pressure,
          tiltMag,
          tiltAngle,
          clampedOpacity,
          clampedFlow,
          rgb,
          stampSeed
        );
        break;
      case 'pearl':
        stampPearl(ctx, sx, sy, radius, state.smoothAngle, effOpacity, rgb, idx);
        break;
      case 'holographic':
        stampHolographic(ctx, sx, sy, radius, state.smoothAngle, effOpacity, rgb, idx, stampSeed);
        break;
      case 'enamel':
        stampEnamel(ctx, sx, sy, radius, effOpacity, rgb);
        break;
      case 'stainedglass':
        stampStainedGlass(ctx, sx, sy, radius, state.smoothAngle, effOpacity, rgb, stampSeed);
        break;
      case 'pinebough':
        stampPineBough(ctx, sx, sy, radius, state.smoothAngle, effOpacity, rgb, stampSeed);
        break;
      case 'autumnleaves':
        stampAutumnLeaves(ctx, sx, sy, radius, state.smoothAngle, effOpacity, rgb, stampSeed);
        break;
      case 'frost':
        stampFrost(ctx, sx, sy, radius, effOpacity, rgb, stampSeed);
        break;
      case 'starfield':
        stampStarfield(ctx, sx, sy, radius, effOpacity, rgb, stampSeed);
        break;
      case 'piping':
        stampPiping(ctx, sx, sy, radius, state.smoothAngle, effOpacity, rgb);
        break;
      case 'sprinkles':
        stampSprinkles(ctx, sx, sy, radius, effOpacity, rgb, stampSeed);
        break;
      case 'velvet':
        stampVelvet(
          ctx,
          sx,
          sy,
          radius,
          state.smoothAngle,
          tiltMag,
          clampedOpacity,
          clampedFlow,
          rgb,
          stampSeed
        );
        break;
      case 'stitches':
        stampStitches(ctx, sx, sy, baseRadius, state.smoothAngle, effOpacity, rgb, idx);
        break;
      case 'candy':
        stampCandy(ctx, sx, sy, radius, state.smoothAngle, effOpacity, rgb, idx);
        break;
      case 'pearls':
        stampPearls(ctx, sx, sy, baseRadius, effOpacity, rgb);
        break;
      case 'confetti':
        stampConfetti(ctx, sx, sy, radius, effOpacity, rgb, stampSeed);
        break;
      case 'halftone':
        stampHalftone(ctx, sx, sy, baseRadius, pressure, clampedOpacity, rgb);
        break;
    }
  };


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';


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
  while (nextDist <= dist) {
    const t = dist > 0 ? nextDist / dist : 1;
    emitStamp(from.x + dx * t, from.y + dy * t, t);
    nextDist += spacing;
  }
  state.distCarry = Math.max(0, dist - (nextDist - spacing));


  ctx.restore();
}