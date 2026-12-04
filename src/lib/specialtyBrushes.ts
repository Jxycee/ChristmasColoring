import type { BrushSettings, BrushType, SpecialtyBrushType } from '../types';


export interface SpecialtyRgb {
  r: number;
  g: number;
  b: number;
}


export interface SpecialtyStampState {
  fxDistCarry: number;
  fxStampIndex: number;
  fxHasStamped: boolean;
  fxSeed: number;
}


export interface SpecialtyPoint {
  x: number;
  y: number;
  pressure: number;
  tiltX: number;
  tiltY: number;
  pointerType: string;
}


const SPECIALTY_SET: ReadonlySet<BrushType> = new Set<BrushType>([
  'chrome',
  'goldleaf',
  'brushedmetal',
  'foil',
  'rust',
  'grass',
  'snow',
  'fur',
  'clouds',
  'foliage',
  'knit',
  'woodgrain',
  'lace',
  'plaid',
  'hearts',
  'petals',
  'bokeh',
  'ribbon',
]);


export function isSpecialtyBrush(type: BrushType): type is SpecialtyBrushType {
  return SPECIALTY_SET.has(type);
}


function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}


function hash(seed: number, salt: number): number {
  const s = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}


function mixRgb(a: SpecialtyRgb, b: SpecialtyRgb, t: number): SpecialtyRgb {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}


function rgbToHsl(rgb: SpecialtyRgb): { h: number; s: number; l: number } {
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


function hslToRgb(hIn: number, sIn: number, lIn: number): SpecialtyRgb {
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


function shiftHsl(
  rgb: SpecialtyRgb,
  dhDeg: number,
  ds: number,
  dl: number
): SpecialtyRgb {
  const hsl = rgbToHsl(rgb);
  return hslToRgb(hsl.h + dhDeg / 360, clamp(hsl.s + ds, 0, 1), clamp(hsl.l + dl, 0.05, 0.98));
}


function rgba(c: SpecialtyRgb, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${clamp(a, 0, 1).toFixed(3)})`;
}


const WHITE: SpecialtyRgb = { r: 255, g: 255, b: 255 };


// ── 1. METALS & PATINA ──────────────────────────────────────────────────────


let chromeScratchCanvas: HTMLCanvasElement | null = null;


function getChromeScratch(sizePx: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const dim = Math.max(16, Math.min(256, Math.ceil(sizePx)));
  if (!chromeScratchCanvas) {
    chromeScratchCanvas = document.createElement('canvas');
  }
  if (chromeScratchCanvas.width < dim || chromeScratchCanvas.height < dim) {
    const nextDim = Math.max(dim, chromeScratchCanvas.width, chromeScratchCanvas.height);
    chromeScratchCanvas.width = nextDim;
    chromeScratchCanvas.height = nextDim;
  }
  const ctx = chromeScratchCanvas.getContext('2d');
  if (!ctx) return null;
  return { canvas: chromeScratchCanvas, ctx };
}


interface ChromePalette {
  skyZenith: SpecialtyRgb;
  skyHighlight: SpecialtyRgb;
  specularRidge: SpecialtyRgb;
  deepHorizon: SpecialtyRgb;
  warmBounce: SpecialtyRgb;
  midGround: SpecialtyRgb;
  fresnelRim: SpecialtyRgb;
}


let cachedChromeKey = '';
let cachedChromePalette: ChromePalette | null = null;


function getChromePalette(baseRgb: SpecialtyRgb): ChromePalette {
  const key = `${baseRgb.r},${baseRgb.g},${baseRgb.b}`;
  if (cachedChromePalette && cachedChromeKey === key) {
    return cachedChromePalette;
  }


  const hsl = rgbToHsl(baseRgb);
  const isNeutral = hsl.s < 0.14;


  // Preserve the user's chosen tint (silver, gold, rose gold, emerald, ruby, cobalt chrome)
  const tintMid: SpecialtyRgb = isNeutral
    ? mixRgb(baseRgb, { r: 196, g: 208, b: 220 }, 0.45)
    : hslToRgb(hsl.h, clamp(hsl.s * 0.92 + 0.08, 0.2, 0.92), clamp(hsl.l, 0.44, 0.64));


  const skyZenith: SpecialtyRgb = isNeutral
    ? { r: 176, g: 198, b: 222 }
    : shiftHsl(tintMid, -10, -0.04, 0.14);


  const skyHighlight: SpecialtyRgb = isNeutral
    ? { r: 228, g: 240, b: 252 }
    : mixRgb(hslToRgb(hsl.h, clamp(hsl.s * 0.72, 0.14, 0.75), 0.84), WHITE, 0.36);


  const specularRidge: SpecialtyRgb = isNeutral
    ? WHITE
    : mixRgb(skyHighlight, WHITE, 0.84);


  const deepHorizon: SpecialtyRgb = isNeutral
    ? { r: 24, g: 32, b: 44 }
    : hslToRgb(hsl.h, clamp(hsl.s * 0.86, 0.18, 0.86), 0.11);


  const warmBounce: SpecialtyRgb = isNeutral
    ? { r: 196, g: 184, b: 170 }
    : shiftHsl(tintMid, 16, -0.06, 0.08);


  const midGround: SpecialtyRgb = isNeutral
    ? { r: 122, g: 136, b: 152 }
    : shiftHsl(tintMid, -8, 0.04, -0.1);


  const fresnelRim: SpecialtyRgb = isNeutral
    ? { r: 36, g: 44, b: 56 }
    : hslToRgb(hsl.h, clamp(hsl.s * 0.82, 0.16, 0.82), 0.16);


  cachedChromeKey = key;
  cachedChromePalette = {
    skyZenith,
    skyHighlight,
    specularRidge,
    deepHorizon,
    warmBounce,
    midGround,
    fresnelRim,
  };
  return cachedChromePalette;
}


function evaluateStudioDome(uIn: number, pal: ChromePalette): SpecialtyRgb {
  const u = clamp(uIn, 0, 1);
  // Single-horizon studio reflection dome:
  // 0.00 cool upper sky zenith -> 0.24 bright sky dome -> 0.34 soft overhead sheen
  // -> 0.50 crisp deep dark horizon -> 0.65 warm ground bounce -> 1.00 lower studio reflection
  if (u < 0.24) {
    return mixRgb(pal.skyZenith, pal.skyHighlight, u / 0.24);
  }
  if (u < 0.34) {
    const t = (u - 0.24) / 0.1;
    return mixRgb(pal.skyHighlight, pal.specularRidge, t * 0.72);
  }
  if (u < 0.45) {
    const t = (u - 0.34) / 0.11;
    return mixRgb(mixRgb(pal.skyHighlight, pal.specularRidge, 0.72), pal.skyHighlight, t);
  }
  if (u < 0.51) {
    const t = (u - 0.45) / 0.06;
    return mixRgb(pal.skyHighlight, pal.deepHorizon, Math.pow(t, 1.25));
  }
  if (u < 0.65) {
    const t = (u - 0.51) / 0.14;
    return mixRgb(pal.deepHorizon, pal.warmBounce, Math.pow(t, 0.78));
  }
  if (u < 0.8) {
    const t = (u - 0.65) / 0.15;
    return mixRgb(pal.warmBounce, mixRgb(pal.warmBounce, pal.specularRidge, 0.45), t);
  }
  const t = (u - 0.8) / 0.2;
  return mixRgb(mixRgb(pal.warmBounce, pal.specularRidge, 0.45), pal.midGround, t);
}


/**
 * Evaluates a single-horizon mirror studio dome reflection at world-space (wx, wy).
 * Uses a single sweeping organic horizon curve across the page (no repeating stripes)
 * so broad fills cohere into a smooth, seamless liquid-metal reflection.
 */
function sampleWorldChromeColor(
  wx: number,
  wy: number,
  baseRgb: SpecialtyRgb
): SpecialtyRgb {
  const pal = getChromePalette(baseRgb);
  const horizonY =
    460 +
    Math.sin(wx * 0.0042) * 56 +
    Math.cos(wx * 0.0019 + 0.7) * 32;
  // Smooth single-horizon mapping across the entire page height (zero modulo striping)
  const domeV = Math.tanh((wy - horizonY) / 380);
  const u = clamp(0.5 + 0.5 * domeV, 0.02, 0.98);
  return evaluateStudioDome(u, pal);
}


/**
 * LIQUID CHROME: True single-horizon mirror studio dome + cylindrical tangent-normal reflection.
 * Combines a smooth page-wide studio dome reflection with a cylindrical cross-section highlight
 * perpendicular to the stroke direction (crisp white specular ridge, cool upper sky dome,
 * deep dark horizon reflection, warm lower ground bounce, and soft dark fresnel rim bevel).
 */
function stampLiquidChrome(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  _stampIndex: number
): void {
  const r = Math.max(2, radius);
  const pad = 2;
  const dim = Math.ceil((r + pad) * 2);
  const scratch = getChromeScratch(dim);
  const pal = getChromePalette(baseRgb);


  // Perpendicular cross-section axis across the cylindrical stroke, oriented consistently
  // with upper-left studio lighting so back-and-forth strokes never flip upside down
  let nx = -Math.sin(angle);
  let ny = Math.cos(angle);
  if (nx * 0.25 + ny * 0.97 < 0) {
    nx = -nx;
    ny = -ny;
  }


  // World-space studio dome elevation shifts the cylindrical horizon organically across the page
  const horizonY =
    460 +
    Math.sin(x * 0.0042) * 56 +
    Math.cos(x * 0.0019 + 0.7) * 32;
  const worldDomeV = Math.tanh((y - horizonY) / 380);


  const buildChromeGradient = (
    targetCtx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number
  ) => {
    const grad = targetCtx.createLinearGradient(
      centerX - nx * r,
      centerY - ny * r,
      centerX + nx * r,
      centerY + ny * r
    );
    const stops = 12;
    for (let i = 0; i <= stops; i++) {
      const f = i / stops;
      const s = f * 2 - 1; // -1 (top rim) -> 0 (center) -> +1 (bottom rim)


      // Cylindrical normal bends reflection across the single-horizon studio dome
      const cylV = Math.sin(s * Math.PI * 0.48);
      const u = clamp(0.5 + 0.42 * cylV + 0.16 * worldDomeV, 0.02, 0.98);
      let col = evaluateStudioDome(u, pal);


      // Subtle world-space dome cohesion across broad overlapping fills
      const worldCol = sampleWorldChromeColor(x + nx * s * r, y + ny * s * r, baseRgb);
      col = mixRgb(col, worldCol, 0.22);


      // Crisp white specular ridge along the upper cylindrical crest
      const specDist = (s + 0.34) / 0.13;
      const specular = Math.exp(-(specDist * specDist));
      if (specular > 0.01) {
        col = mixRgb(col, pal.specularRidge, specular * 0.88);
      }


      // Soft dark fresnel rim bevel along both grazing edges of the cylinder
      const edge = clamp((Math.abs(s) - 0.7) / 0.3, 0, 1);
      if (edge > 0) {
        col = mixRgb(col, pal.fresnelRim, Math.pow(edge, 1.55) * 0.58);
      }


      grad.addColorStop(f, rgba(col, 1));
    }
    return grad;
  };


  if (!scratch) {
    // Non-DOM fallback (e.g. headless unit test)
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = clamp(opacity * 0.85, 0.08, 1);
    ctx.fillStyle = buildChromeGradient(ctx, x, y);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }


  const { canvas: sc, ctx: sctx } = scratch;
  const cx = dim * 0.5;
  const cy = dim * 0.5;


  sctx.save();
  sctx.clearRect(0, 0, dim, dim);


  // 1. Paint soft-feathered circular dab mask so overlapping strokes blend smoothly like liquid metal
  const maskGrad = sctx.createRadialGradient(cx, cy, r * 0.42, cx, cy, r);
  maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(0.76, 'rgba(0,0,0,0.92)');
  maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = maskGrad;
  sctx.beginPath();
  sctx.arc(cx, cy, r, 0, Math.PI * 2);
  sctx.fill();


  // 2. Fill the feathered dab with the single-horizon studio dome + cylindrical chrome reflection
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = buildChromeGradient(sctx, cx, cy);
  sctx.fillRect(0, 0, dim, dim);
  sctx.restore();


  // 3. Composite smoothly onto the paint canvas
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp(opacity * 0.78, 0.1, 0.96);
  ctx.drawImage(sc, 0, 0, dim, dim, x - cx, y - cy, dim, dim);
  ctx.restore();
}


/**
 * GOLD LEAF: Hammered irregular torn-edge foil flakes with warm gilt sheen and bright ridge glints.
 */
function stampGoldLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const brightGilt = mixRgb(shiftHsl(baseRgb, 8, 0.16, 0.22), WHITE, 0.45);
  const richGold = shiftHsl(baseRgb, 0, 0.14, 0.02);
  const burnished = shiftHsl(baseRgb, -10, 0.1, -0.22);


  const flakes = clamp(Math.round(radius * 0.22), 2, 5);
  for (let f = 0; f < flakes; f++) {
    const r1 = hash(seed, f * 13 + 1);
    const r2 = hash(seed, f * 13 + 2);
    const r3 = hash(seed, f * 13 + 3);
    const ang = r1 * Math.PI * 2;
    const dist = Math.sqrt(r2) * radius * 0.58;
    const fx = x + Math.cos(ang) * dist;
    const fy = y + Math.sin(ang) * dist;
    const fR = radius * (0.32 + r3 * 0.42);
    const rot = hash(seed, f * 13 + 4) * Math.PI * 2;


    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    ctx.globalCompositeOperation = 'source-over';


    // Torn irregular 7-vertex leaf polygon
    ctx.beginPath();
    const verts = 7;
    for (let v = 0; v < verts; v++) {
      const va = (v / verts) * Math.PI * 2;
      const vr = fR * (0.62 + hash(seed + f * 31, v * 5) * 0.52);
      const vx = Math.cos(va) * vr;
      const vy = Math.sin(va) * vr * 0.82;
      if (v === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();


    const grad = ctx.createLinearGradient(-fR, -fR * 0.7, fR, fR * 0.7);
    grad.addColorStop(0, rgba(brightGilt, opacity * 0.96));
    grad.addColorStop(0.42, rgba(richGold, opacity * 0.92));
    grad.addColorStop(0.76, rgba(burnished, opacity * 0.9));
    grad.addColorStop(1, rgba(brightGilt, opacity * 0.85));
    ctx.fillStyle = grad;
    ctx.fill();


    // Fine hammered specular highlight crease
    ctx.strokeStyle = rgba(WHITE, opacity * 0.52);
    ctx.lineWidth = Math.max(0.6, fR * 0.08);
    ctx.beginPath();
    ctx.moveTo(-fR * 0.45, -fR * 0.25);
    ctx.lineTo(fR * 0.35, -fR * 0.05);
    ctx.stroke();
    ctx.restore();
  }
}


/**
 * BRUSHED METAL: Directional silky satin steel streaks with fine parallel hairlines.
 */
function stampBrushedMetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const hi = mixRgb(baseRgb, WHITE, 0.55);
  const lo = shiftHsl(baseRgb, 0, -0.05, -0.22);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';


  // Soft satin metallic undercoat
  const baseGrad = ctx.createLinearGradient(0, -radius, 0, radius);
  baseGrad.addColorStop(0, rgba(lo, opacity * 0.25));
  baseGrad.addColorStop(0.4, rgba(hi, opacity * 0.42));
  baseGrad.addColorStop(0.65, rgba(baseRgb, opacity * 0.36));
  baseGrad.addColorStop(1, rgba(lo, opacity * 0.22));
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.1, radius * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();


  // Fine parallel machined hairline scratches
  const lines = clamp(Math.round(radius * 0.8), 7, 22);
  for (let i = 0; i < lines; i++) {
    const r1 = hash(seed, i * 7 + 1);
    const r2 = hash(seed, i * 7 + 2);
    const ly = (r1 - 0.5) * radius * 1.7;
    const len = radius * (0.7 + r2 * 0.95);
    const isBright = r2 > 0.48;
    ctx.strokeStyle = rgba(isBright ? WHITE : lo, opacity * (isBright ? 0.42 : 0.32));
    ctx.lineWidth = 0.65 + (i % 2) * 0.45;
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, ly);
    ctx.lineTo(len * 0.5, ly);
    ctx.stroke();
  }
  ctx.restore();
}


/**
 * IRIDESCENT FOIL: Pearlescent holographic metallic band whose hue shifts smoothly along the stroke.
 */
function stampIridescentFoil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  stampIndex: number
): void {
  const phaseDeg = (stampIndex * 12) % 360;
  // Ensure vivid saturation & balanced luminance even when user picks a pale pastel swatch
  const hsl = rgbToHsl(baseRgb);
  const anchoredBase = hslToRgb(hsl.h, clamp(Math.max(hsl.s, 0.52), 0.52, 0.88), clamp(hsl.l, 0.42, 0.62));
  const edgeLo = shiftHsl(anchoredBase, phaseDeg * 0.5 - 24, 0.14, -0.18);
  const midPrismA = shiftHsl(anchoredBase, phaseDeg * 0.5 + 32, 0.2, 0.04);
  const midPrismB = shiftHsl(anchoredBase, phaseDeg * 0.5 + 118, 0.22, 0.06);
  const edgeHi = shiftHsl(anchoredBase, phaseDeg * 0.5 + 195, 0.16, -0.12);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';


  const grad = ctx.createLinearGradient(0, -radius, 0, radius);
  grad.addColorStop(0, rgba(edgeLo, opacity * 0.88));
  grad.addColorStop(0.24, rgba(midPrismA, opacity * 0.94));
  grad.addColorStop(0.45, rgba(mixRgb(midPrismB, WHITE, 0.58), opacity * 0.98));
  grad.addColorStop(0.68, rgba(midPrismB, opacity * 0.92));
  grad.addColorStop(1, rgba(edgeHi, opacity * 0.84));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.9, radius, 0, 0, Math.PI * 2);
  ctx.fill();


  // Thin pearlescent specular glint along the holographic crest
  ctx.fillStyle = rgba(WHITE, opacity * 0.66);
  ctx.beginPath();
  ctx.ellipse(0, -radius * 0.12, radius * 0.62, Math.max(0.7, radius * 0.14), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}


/**
 * WEATHERED RUST: Authentic multi-layered pitted iron-oxide oxidation for cars, trucks, and metal.
 * Layers dusty ochre bleed + flaky burnt sienna crust + deep dark-umber rust pits + porous speckles.
 * Adapts naturally to cool teal/mint swatches for verdigris copper patina!
 */
function stampWeatheredRust(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const hsl = rgbToHsl(baseRgb);
  // If user selects a teal/green hue, create authentic copper verdigris patina; otherwise classic iron-oxide rust
  const isPatina = hsl.s > 0.18 && hsl.h >= 0.36 && hsl.h <= 0.58;


  const dustyEdge: SpecialtyRgb = isPatina
    ? shiftHsl(baseRgb, 12, 0.08, 0.22)
    : mixRgb(baseRgb, { r: 214, g: 138, b: 71 }, 0.58);
  const flakyMid: SpecialtyRgb = isPatina
    ? baseRgb
    : mixRgb(baseRgb, { r: 196, g: 91, b: 40 }, 0.45);
  const burntCrust: SpecialtyRgb = isPatina
    ? shiftHsl(baseRgb, -14, 0.05, -0.18)
    : mixRgb(baseRgb, { r: 122, g: 46, b: 19 }, 0.58);
  const deepPit: SpecialtyRgb = isPatina
    ? shiftHsl(baseRgb, -18, -0.05, -0.34)
    : mixRgb(baseRgb, { r: 58, g: 24, b: 12 }, 0.72);


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';


  // 1. Soft dusty oxidation bleed halo around weathered patch
  const bleedR = radius * 1.28;
  const bleed = ctx.createRadialGradient(x, y, radius * 0.1, x, y, bleedR);
  bleed.addColorStop(0, rgba(flakyMid, opacity * 0.22));
  bleed.addColorStop(0.55, rgba(dustyEdge, opacity * 0.16));
  bleed.addColorStop(1, rgba(dustyEdge, 0));
  ctx.fillStyle = bleed;
  ctx.beginPath();
  ctx.arc(x, y, bleedR, 0, Math.PI * 2);
  ctx.fill();


  // 2. Irregular flaky oxidation blotches (multi-tone crust)
  const blotches = clamp(Math.round(radius * 0.32), 4, 10);
  for (let b = 0; b < blotches; b++) {
    const r1 = hash(seed, b * 9 + 1);
    const r2 = hash(seed, b * 9 + 2);
    const r3 = hash(seed, b * 9 + 3);
    const r4 = hash(seed, b * 9 + 4);
    const ang = r1 * Math.PI * 2;
    const dist = Math.sqrt(r2) * radius * 0.92;
    const bx = x + Math.cos(ang) * dist;
    const by = y + Math.sin(ang) * dist;
    const br = Math.max(1.6, radius * (0.12 + r3 * 0.24));


    const tone = r4 > 0.65 ? flakyMid : r4 > 0.28 ? burntCrust : dustyEdge;
    ctx.fillStyle = rgba(tone, opacity * (0.48 + r3 * 0.34));
    ctx.beginPath();
    ctx.ellipse(bx, by, br * 1.25, br * 0.8, r1 * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }


  // 3. Porous pitted rust stipple & dark iron-oxide corrosion specks
  const pits = clamp(Math.round(radius * 1.15), 10, 32);
  for (let p = 0; p < pits; p++) {
    const r1 = hash(seed, 120 + p * 5);
    const r2 = hash(seed, 121 + p * 5);
    const r3 = hash(seed, 122 + p * 5);
    const ang = r1 * Math.PI * 2;
    const dist = Math.pow(r2, 0.65) * radius * 1.12;
    const px = x + Math.cos(ang) * dist;
    const py = y + Math.sin(ang) * dist;
    const ps = 0.75 + r3 * clamp(radius * 0.1, 1.1, 2.8);


    const pitColor = r3 > 0.62 ? deepPit : r3 > 0.3 ? burntCrust : dustyEdge;
    ctx.fillStyle = rgba(pitColor, opacity * (0.62 + r3 * 0.32));
    ctx.fillRect(px - ps * 0.5, py - ps * 0.5, ps, ps * (0.75 + r1 * 0.5));
  }


  ctx.restore();
}


// ── 2. NATURE & WEATHER ─────────────────────────────────────────────────────


/**
 * LUSH GRASS: Curved tapered organic grass blades fanning upward with root-to-tip shading.
 */
function stampLushGrass(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const rootColor = shiftHsl(baseRgb, -8, 0.06, -0.18);
  const tipColor = shiftHsl(baseRgb, 14, 0.12, 0.16);
  const blades = clamp(Math.round(radius * 0.34), 4, 10);


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < blades; i++) {
    const r1 = hash(seed, i * 11 + 1);
    const r2 = hash(seed, i * 11 + 2);
    const r3 = hash(seed, i * 11 + 3);
    const bx = x + (r1 - 0.5) * radius * 1.35;
    const by = y + (r2 - 0.5) * radius * 0.55;
    const height = radius * (0.85 + r3 * 0.95);
    const lean = (r1 - 0.5) * radius * 0.95;
    const halfW = Math.max(1, radius * (0.06 + r2 * 0.05));


    const shade = shiftHsl(r3 > 0.5 ? tipColor : baseRgb, (r2 - 0.5) * 14, 0, (r3 - 0.5) * 0.1);
    const grad = ctx.createLinearGradient(bx, by, bx + lean, by - height);
    grad.addColorStop(0, rgba(rootColor, opacity * 0.94));
    grad.addColorStop(0.55, rgba(baseRgb, opacity * 0.92));
    grad.addColorStop(1, rgba(shade, opacity * 0.88));


    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - halfW, by);
    ctx.quadraticCurveTo(bx + lean * 0.3 - halfW * 0.4, by - height * 0.55, bx + lean, by - height);
    ctx.quadraticCurveTo(bx + lean * 0.4 + halfW * 0.5, by - height * 0.5, bx + halfW, by);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}


/**
 * FRESH SNOW: Soft pillowy snowdrift puffs with icy shadow underside and crisp frosty top rim.
 */
function stampFreshSnow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const snowTop = mixRgb(baseRgb, WHITE, 0.82);
  const iceShadow = mixRgb(baseRgb, { r: 174, g: 202, b: 224 }, 0.55);


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const puffs = 3;
  for (let p = 0; p < puffs; p++) {
    const r1 = hash(seed, p * 7 + 1);
    const r2 = hash(seed, p * 7 + 2);
    const r3 = hash(seed, p * 7 + 3);
    const px = x + (r1 - 0.5) * radius * 0.7;
    const py = y + (r2 - 0.5) * radius * 0.5;
    const pr = radius * (0.52 + r3 * 0.38);


    // Subtle icy underside shadow
    const shGrad = ctx.createRadialGradient(px, py + pr * 0.25, 0, px, py + pr * 0.25, pr * 1.05);
    shGrad.addColorStop(0, rgba(iceShadow, opacity * 0.32));
    shGrad.addColorStop(1, rgba(iceShadow, 0));
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(px, py + pr * 0.22, pr * 1.02, 0, Math.PI * 2);
    ctx.fill();


    // Pillowy bright snow body
    const bodyGrad = ctx.createRadialGradient(px - pr * 0.2, py - pr * 0.28, pr * 0.1, px, py, pr);
    bodyGrad.addColorStop(0, rgba(WHITE, opacity * 0.96));
    bodyGrad.addColorStop(0.7, rgba(snowTop, opacity * 0.9));
    bodyGrad.addColorStop(1, rgba(snowTop, 0));
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }


  // Powdery icy sparkle grains
  for (let g = 0; g < 4; g++) {
    const gx = x + (hash(seed, 50 + g * 3) - 0.5) * radius * 1.5;
    const gy = y + (hash(seed, 51 + g * 3) - 0.5) * radius * 1.2;
    ctx.fillStyle = rgba(WHITE, opacity * 0.92);
    ctx.beginPath();
    ctx.arc(gx, gy, 0.8 + hash(seed, 52 + g * 3) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}


/**
 * PLUSH FUR: Layered tapered soft fur/hair wisps oriented along stroke direction.
 */
function stampPlushFur(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const undercoat = shiftHsl(baseRgb, -5, 0.04, -0.16);
  const highlightStrand = shiftHsl(baseRgb, 8, -0.04, 0.2);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';


  const strands = clamp(Math.round(radius * 0.65), 7, 18);
  for (let i = 0; i < strands; i++) {
    const r1 = hash(seed, i * 9 + 1);
    const r2 = hash(seed, i * 9 + 2);
    const r3 = hash(seed, i * 9 + 3);
    const sy = (r1 - 0.5) * radius * 1.65;
    const sx = (r2 - 0.5) * radius * 0.55;
    const len = radius * (0.75 + r3 * 0.9);
    const curve = (r2 - 0.5) * radius * 0.35;


    const tone = r3 > 0.72 ? highlightStrand : r3 > 0.28 ? baseRgb : undercoat;
    ctx.strokeStyle = rgba(tone, opacity * (0.45 + r3 * 0.42));
    ctx.lineWidth = Math.max(0.8, radius * (0.045 + r1 * 0.04));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - len * 0.35, sy);
    ctx.quadraticCurveTo(sx + len * 0.15, sy + curve, sx + len * 0.65, sy + curve * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}


/**
 * SOFT CLOUDS: Volumetric billowy cumulus puffs with warm sunlit top and airy shadow base.
 */
function stampSoftClouds(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const sunlit = mixRgb(baseRgb, WHITE, 0.68);
  const shadow = shiftHsl(baseRgb, -12, 0.06, -0.14);


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const lobes = 4;
  for (let l = 0; l < lobes; l++) {
    const r1 = hash(seed, l * 7 + 1);
    const r2 = hash(seed, l * 7 + 2);
    const r3 = hash(seed, l * 7 + 3);
    const lx = x + (r1 - 0.5) * radius * 0.95;
    const ly = y + (r2 - 0.5) * radius * 0.65;
    const lr = radius * (0.48 + r3 * 0.42);


    const grad = ctx.createRadialGradient(lx - lr * 0.15, ly - lr * 0.28, lr * 0.08, lx, ly + lr * 0.1, lr);
    grad.addColorStop(0, rgba(sunlit, opacity * 0.42));
    grad.addColorStop(0.55, rgba(baseRgb, opacity * 0.26));
    grad.addColorStop(0.82, rgba(shadow, opacity * 0.12));
    grad.addColorStop(1, rgba(shadow, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}


/**
 * PINE & FOLIAGE: Botanical clustered leaves and evergreen sprigs with sunlit highlights.
 */
function stampFoliage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const deepLeaf = shiftHsl(baseRgb, -8, 0.08, -0.16);
  const sunlitLeaf = shiftHsl(baseRgb, 14, 0.1, 0.16);


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const leaves = clamp(Math.round(radius * 0.28), 4, 8);
  for (let i = 0; i < leaves; i++) {
    const r1 = hash(seed, i * 11 + 1);
    const r2 = hash(seed, i * 11 + 2);
    const r3 = hash(seed, i * 11 + 3);
    const a = r1 * Math.PI * 2;
    const dist = Math.sqrt(r2) * radius * 0.72;
    const lx = x + Math.cos(a) * dist;
    const ly = y + Math.sin(a) * dist;
    const len = radius * (0.38 + r3 * 0.36);
    const wid = len * (0.34 + r1 * 0.2);
    const leafRot = angle + (r2 - 0.5) * 2.4;


    const tone = r3 > 0.66 ? sunlitLeaf : r3 > 0.28 ? baseRgb : deepLeaf;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(leafRot);
    ctx.fillStyle = rgba(tone, opacity * (0.78 + r3 * 0.2));
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.5, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
    ctx.closePath();
    ctx.fill();


    // Subtle midrib vein highlight
    ctx.strokeStyle = rgba(mixRgb(sunlitLeaf, WHITE, 0.35), opacity * 0.35);
    ctx.lineWidth = Math.max(0.55, len * 0.06);
    ctx.beginPath();
    ctx.moveTo(-len * 0.36, 0);
    ctx.lineTo(len * 0.36, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}


// ── 3. COZY TEXTURES ────────────────────────────────────────────────────────


/**
 * KNIT SWEATER: Interlocking stockinette V-stitch yarn loops oriented along the stroke.
 */
function stampKnitSweater(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb
): void {
  const yarnHi = mixRgb(baseRgb, WHITE, 0.38);
  const yarnShadow = shiftHsl(baseRgb, -4, 0.08, -0.22);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';


  const stitchH = radius * 0.72;
  const stitchW = radius * 0.42;


  // Draw 2 side-by-side knitted V-loops across the stroke width
  const drawStitch = (offsetY: number, scale: number) => {
    const sw = stitchW * scale;
    const sh = stitchH * scale;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(0, offsetY);
      const gx0 = -sw * 0.2;
      const gy0 = side * sh * 0.52;
      const gx1 = sw * 0.55;
      const gy1 = side * sh * 0.1;


      const grad = ctx.createLinearGradient(gx0, gy0 - 3, gx1, gy1 + 3);
      grad.addColorStop(0, rgba(yarnShadow, opacity * 0.9));
      grad.addColorStop(0.45, rgba(baseRgb, opacity * 0.96));
      grad.addColorStop(0.75, rgba(yarnHi, opacity * 0.92));
      grad.addColorStop(1, rgba(yarnShadow, opacity * 0.85));


      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1.8, radius * 0.24 * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-sw * 0.55, side * sh * 0.55);
      ctx.quadraticCurveTo(0, side * sh * 0.32, sw * 0.55, side * sh * 0.08);
      ctx.stroke();


      // Tiny fuzzy wool highlight fiber
      ctx.strokeStyle = rgba(yarnHi, opacity * 0.45);
      ctx.lineWidth = Math.max(0.7, radius * 0.07 * scale);
      ctx.beginPath();
      ctx.moveTo(-sw * 0.3, side * sh * 0.44);
      ctx.lineTo(sw * 0.35, side * sh * 0.16);
      ctx.stroke();
      ctx.restore();
    }
  };


  drawStitch(-radius * 0.36, 0.82);
  drawStitch(radius * 0.36, 0.82);
  ctx.restore();
}


/**
 * WOOD GRAIN: Warm fibrous directional timber streaks with organic cathedral grain ripples.
 */
function stampWoodGrain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  stampIndex: number
): void {
  const darkRing = shiftHsl(baseRgb, -6, 0.08, -0.2);
  const lightFiber = shiftHsl(baseRgb, 8, -0.04, 0.16);


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';


  // Warm timber wash base
  ctx.fillStyle = rgba(baseRgb, opacity * 0.34);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.85, radius * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();


  // Flowing parallel wood grain rings modulated by smooth sine wave
  const rings = clamp(Math.round(radius * 0.36), 5, 12);
  const wave = Math.sin(stampIndex * 0.32) * radius * 0.16;
  for (let i = 0; i < rings; i++) {
    const frac = (i / Math.max(1, rings - 1) - 0.5) * 2;
    const ry = frac * radius * 0.82 + Math.sin(stampIndex * 0.22 + i * 1.1) * radius * 0.09;
    const isDark = i % 2 === 0;
    ctx.strokeStyle = rgba(isDark ? darkRing : lightFiber, opacity * (isDark ? 0.52 : 0.35));
    ctx.lineWidth = Math.max(0.75, radius * (isDark ? 0.065 : 0.045));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.72, ry);
    ctx.quadraticCurveTo(0, ry + wave * (1 - Math.abs(frac) * 0.5), radius * 0.72, ry);
    ctx.stroke();
  }
  ctx.restore();
}


/**
 * DELICATE LACE: Scalloped eyelet floral trim loops with fine thread highlight stitches.
 */
function stampDelicateLace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb
): void {
  // True scalloped picot-arch lace trim ribbon with tulle mesh & delicate eyelets
  const threadHi = mixRgb(baseRgb, WHITE, 0.58);
  const shadow = shiftHsl(baseRgb, 0, -0.06, -0.24);
  const span = radius * 1.1;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';

  // Straight embroidered ribbon heading along top edge
  ctx.strokeStyle = rgba(baseRgb, opacity * 0.88);
  ctx.lineWidth = Math.max(1.1, radius * 0.12);
  ctx.beginPath();
  ctx.moveTo(-span * 0.55, -radius * 0.36);
  ctx.lineTo(span * 0.55, -radius * 0.36);
  ctx.stroke();

  // Translucent scalloped tulle arch fill
  ctx.fillStyle = rgba(threadHi, opacity * 0.22);
  ctx.beginPath();
  ctx.moveTo(-span * 0.52, -radius * 0.34);
  ctx.quadraticCurveTo(0, radius * 0.88, span * 0.52, -radius * 0.34);
  ctx.closePath();
  ctx.fill();

  // Fine crisscrossing tulle netting inside scallop
  ctx.strokeStyle = rgba(baseRgb, opacity * 0.36);
  ctx.lineWidth = Math.max(0.6, radius * 0.05);
  ctx.beginPath();
  ctx.moveTo(-span * 0.34, -radius * 0.34);
  ctx.lineTo(span * 0.18, radius * 0.36);
  ctx.moveTo(span * 0.34, -radius * 0.34);
  ctx.lineTo(-span * 0.18, radius * 0.36);
  ctx.moveTo(0, -radius * 0.34);
  ctx.lineTo(0, radius * 0.42);
  ctx.stroke();

  // Subtle shadow + scalloped outer arch edge
  ctx.strokeStyle = rgba(shadow, opacity * 0.26);
  ctx.lineWidth = Math.max(1.4, radius * 0.14);
  ctx.beginPath();
  ctx.moveTo(-span * 0.52, -radius * 0.32);
  ctx.quadraticCurveTo(0, radius * 0.9, span * 0.52, -radius * 0.32);
  ctx.stroke();

  ctx.strokeStyle = rgba(baseRgb, opacity * 0.92);
  ctx.lineWidth = Math.max(1.0, radius * 0.1);
  ctx.beginPath();
  ctx.moveTo(-span * 0.52, -radius * 0.34);
  ctx.quadraticCurveTo(0, radius * 0.86, span * 0.52, -radius * 0.34);
  ctx.stroke();

  // Tiny scalloped picot loops along outer edge
  ctx.fillStyle = rgba(baseRgb, opacity * 0.88);
  for (let p = -2; p <= 2; p++) {
    const t = (p + 2) / 4;
    const px = -span * 0.46 + t * span * 0.92;
    const py = -radius * 0.26 + Math.sin(t * Math.PI) * radius * 0.68;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(0.8, radius * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate center eyelet ring
  ctx.strokeStyle = rgba(baseRgb, opacity * 0.86);
  ctx.lineWidth = Math.max(0.9, radius * 0.09);
  ctx.beginPath();
  ctx.arc(0, radius * 0.06, Math.max(1.2, radius * 0.16), 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}


/**
 * SOFT PLAID: Cross-woven flannel tartan bands aligned cleanly to canvas coordinates
 * so overlapping strokes seamlessly form cozy plaid blankets & scarves!
 */
function stampSoftPlaid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: SpecialtyRgb
): void {
  const accentLine = shiftHsl(baseRgb, 42, 0.15, 0.24);
  const deepBand = shiftHsl(baseRgb, -10, 0.1, -0.2);


  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();


  // Base flannel tint
  ctx.fillStyle = rgba(baseRgb, opacity * 0.22);
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);


  // World-space aligned warp & weft plaid bands so repeated strokes register cleanly!
  const pitch = Math.max(16, Math.round(radius * 0.9));
  const startX = Math.floor((x - radius) / pitch) * pitch;
  const startY = Math.floor((y - radius) / pitch) * pitch;


  for (let gx = startX; gx <= x + radius + pitch; gx += pitch) {
    ctx.fillStyle = rgba(deepBand, opacity * 0.24);
    ctx.fillRect(gx, y - radius, pitch * 0.34, radius * 2);
    ctx.fillStyle = rgba(accentLine, opacity * 0.32);
    ctx.fillRect(gx + pitch * 0.58, y - radius, Math.max(1.2, pitch * 0.09), radius * 2);
  }
  for (let gy = startY; gy <= y + radius + pitch; gy += pitch) {
    ctx.fillStyle = rgba(deepBand, opacity * 0.24);
    ctx.fillRect(x - radius, gy, radius * 2, pitch * 0.34);
    ctx.fillStyle = rgba(accentLine, opacity * 0.32);
    ctx.fillRect(x - radius, gy + pitch * 0.58, radius * 2, Math.max(1.2, pitch * 0.09));
  }


  ctx.restore();
}


// ── 4. WHIMSICAL ACCENTS ────────────────────────────────────────────────────


/**
 * FLOATING HEARTS: Softly shaded glossy miniature hearts with subtle white catchlights.
 */
function stampFloatingHearts(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const hi = mixRgb(baseRgb, WHITE, 0.52);
  const deep = shiftHsl(baseRgb, -6, 0.1, -0.14);


  const count = 1 + (hash(seed, 1) > 0.55 ? 1 : 0);
  for (let i = 0; i < count; i++) {
    const r1 = hash(seed, i * 7 + 2);
    const r2 = hash(seed, i * 7 + 3);
    const r3 = hash(seed, i * 7 + 4);
    const ox = i === 0 ? (r1 - 0.5) * radius * 0.35 : (r1 - 0.5) * radius * 1.4;
    const oy = i === 0 ? (r2 - 0.5) * radius * 0.35 : (r2 - 0.5) * radius * 1.4;
    const s = (i === 0 ? 0.62 + r3 * 0.34 : 0.3 + r3 * 0.24) * radius;
    const rot = (r1 - 0.5) * 0.65;


    ctx.save();
    ctx.translate(x + ox, y + oy);
    ctx.rotate(rot);
    ctx.globalCompositeOperation = 'source-over';


    const grad = ctx.createRadialGradient(-s * 0.28, -s * 0.32, s * 0.08, 0, 0, s * 1.15);
    grad.addColorStop(0, rgba(hi, opacity * 0.96));
    grad.addColorStop(0.55, rgba(baseRgb, opacity * 0.92));
    grad.addColorStop(1, rgba(deep, opacity * 0.9));


    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.72);
    ctx.bezierCurveTo(-s * 1.08, s * 0.08, -s * 0.96, -s * 0.85, 0, -s * 0.24);
    ctx.bezierCurveTo(s * 0.96, -s * 0.85, s * 1.08, s * 0.08, 0, s * 0.72);
    ctx.closePath();
    ctx.fill();


    // Glossy specular catchlight dot
    ctx.fillStyle = rgba(WHITE, opacity * 0.78);
    ctx.beginPath();
    ctx.ellipse(-s * 0.34, -s * 0.28, s * 0.16, s * 0.09, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}


/**
 * FALLING PETALS: Graceful shaded botanical flower petals drifting along the stroke curve.
 */
function stampFallingPetals(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const tipTint = mixRgb(baseRgb, WHITE, 0.5);
  const baseTint = shiftHsl(baseRgb, -10, 0.12, -0.14);


  const count = 2;
  for (let i = 0; i < count; i++) {
    const r1 = hash(seed, i * 9 + 1);
    const r2 = hash(seed, i * 9 + 2);
    const r3 = hash(seed, i * 9 + 3);
    const px = x + (r1 - 0.5) * radius * 1.3;
    const py = y + (r2 - 0.5) * radius * 1.3;
    const len = radius * (0.45 + r3 * 0.42);
    const wid = len * (0.52 + r1 * 0.22);
    const rot = angle + (r2 - 0.5) * 1.8;


    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalCompositeOperation = 'source-over';


    const grad = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
    grad.addColorStop(0, rgba(baseTint, opacity * 0.9));
    grad.addColorStop(0.6, rgba(baseRgb, opacity * 0.88));
    grad.addColorStop(1, rgba(tipTint, opacity * 0.92));


    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.bezierCurveTo(-len * 0.2, -wid, len * 0.42, -wid * 0.82, len * 0.55, -wid * 0.12);
    ctx.quadraticCurveTo(len * 0.36, 0, len * 0.55, wid * 0.12);
    ctx.bezierCurveTo(len * 0.42, wid * 0.82, -len * 0.2, wid, -len * 0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}


/**
 * DREAMY BOKEH: Translucent soft-focus photographic light discs with crisp optical rims.
 */
function stampDreamyBokeh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opacity: number,
  baseRgb: SpecialtyRgb,
  seed: number
): void {
  const bright = mixRgb(shiftHsl(baseRgb, (hash(seed, 1) - 0.5) * 28, 0.14, 0.16), WHITE, 0.42);
  const count = 2;


  for (let i = 0; i < count; i++) {
    const r1 = hash(seed, 10 + i * 5);
    const r2 = hash(seed, 11 + i * 5);
    const r3 = hash(seed, 12 + i * 5);
    const bx = x + (r1 - 0.5) * radius * 1.4;
    const by = y + (r2 - 0.5) * radius * 1.4;
    const br = radius * (0.34 + r3 * 0.56);


    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    const rimColor = mixRgb(baseRgb, WHITE, 0.28);
    const grad = ctx.createRadialGradient(bx, by, br * 0.08, bx, by, br);
    grad.addColorStop(0, rgba(bright, opacity * 0.24));
    grad.addColorStop(0.72, rgba(baseRgb, opacity * 0.3));
    grad.addColorStop(0.9, rgba(rimColor, opacity * 0.65));
    grad.addColorStop(1, rgba(baseRgb, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, opacity * 0.5);
    ctx.lineWidth = Math.max(0.8, br * 0.07);
    ctx.beginPath();
    ctx.arc(bx, by, br * 0.88, -Math.PI * 0.78, -Math.PI * 0.18);
    ctx.stroke();
    ctx.restore();
  }
}


/**
 * SATIN RIBBON: Calligraphic silky ribbon band whose width and highlight sheen twist smoothly with stroke angle.
 */
function stampSatinRibbon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  opacity: number,
  baseRgb: SpecialtyRgb
): void {
  const silkHi = mixRgb(baseRgb, WHITE, 0.62);
  const silkDeep = shiftHsl(baseRgb, -8, 0.12, -0.2);
  // Calligraphic nib angle fixed at ~-35 deg creates natural thick/thin silk ribbon twists!
  const nibAngle = -0.62;
  const twist = Math.abs(Math.sin(angle - nibAngle));
  const halfLen = radius * 1.05;
  const halfThick = Math.max(1.2, radius * (0.14 + twist * 0.26));


  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(nibAngle);
  ctx.globalCompositeOperation = 'source-over';


  const grad = ctx.createLinearGradient(-halfLen, 0, halfLen, 0);
  grad.addColorStop(0, rgba(silkDeep, opacity * 0.92));
  grad.addColorStop(0.32, rgba(baseRgb, opacity * 0.95));
  grad.addColorStop(0.55, rgba(silkHi, opacity * 0.96));
  grad.addColorStop(0.8, rgba(baseRgb, opacity * 0.94));
  grad.addColorStop(1, rgba(silkDeep, opacity * 0.88));


  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, halfLen, halfThick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}


function getSpecialtySpacing(type: SpecialtyBrushType, baseRadius: number): number {
  switch (type) {
    case 'chrome':
    case 'foil':
    case 'ribbon':
      return Math.max(1.2, baseRadius * 0.16);
    case 'brushedmetal':
    case 'woodgrain':
      return Math.max(2.5, baseRadius * 0.34);
    case 'goldleaf':
    case 'rust':
    case 'fur':
      return Math.max(3.5, baseRadius * 0.44);
    case 'plaid':
      return Math.max(3, baseRadius * 0.36);
    case 'snow':
    case 'clouds':
      return Math.max(4, baseRadius * 0.42);
    case 'grass':
    case 'foliage':
      return Math.max(5, baseRadius * 0.56);
    case 'knit':
      return Math.max(4.5, baseRadius * 0.54);
    case 'lace':
      return Math.max(7, baseRadius * 1.08);
    case 'hearts':
    case 'petals':
    case 'bokeh':
      return Math.max(9, baseRadius * 1.15);
    default:
      return Math.max(4, baseRadius * 0.45);
  }
}


/**
 * Renders any of the 18 specialty material, nature, texture, or whimsy brushes
 * with accurate stroke-distance accumulation so 120Hz Apple Pencil drags stay crisp.
 */
export function renderSpecialtyBrushSegment(
  ctx: CanvasRenderingContext2D,
  from: SpecialtyPoint,
  to: SpecialtyPoint,
  settings: BrushSettings,
  baseRgb: SpecialtyRgb,
  resolvePressureFn: (p: SpecialtyPoint, enabled: boolean) => number,
  state: SpecialtyStampState
): void {
  if (!isSpecialtyBrush(settings.type)) return;
  const brushType = settings.type;


  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const baseRadius = Math.max(1.8, settings.size / 2);
  const spacing = getSpecialtySpacing(brushType, baseRadius);
  const strokeAngle = dist > 0.25 ? Math.atan2(dy, dx) : -0.35;


  const pStart = resolvePressureFn(from, settings.pressureSensitivity);
  const pEnd = resolvePressureFn(to, settings.pressureSensitivity);


  const emitStamp = (sx: number, sy: number, pressure: number) => {
    const radius = Math.max(1.8, baseRadius * (0.42 + pressure * 0.68));
    const opacity = clamp(settings.opacity * (0.72 + pressure * 0.28), 0.12, 1);
    const idx = state.fxStampIndex;
    const stampSeed = state.fxSeed + idx * 17.53;
    state.fxStampIndex += 1;


    switch (brushType) {
      case 'chrome':
        stampLiquidChrome(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb, idx);
        break;
      case 'goldleaf':
        stampGoldLeaf(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'brushedmetal':
        stampBrushedMetal(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb, stampSeed);
        break;
      case 'foil':
        stampIridescentFoil(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb, idx);
        break;
      case 'rust':
        stampWeatheredRust(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'grass':
        stampLushGrass(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'snow':
        stampFreshSnow(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'fur':
        stampPlushFur(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb, stampSeed);
        break;
      case 'clouds':
        stampSoftClouds(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'foliage':
        stampFoliage(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb, stampSeed);
        break;
      case 'knit':
        stampKnitSweater(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb);
        break;
      case 'woodgrain':
        stampWoodGrain(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb, idx);
        break;
      case 'lace':
        stampDelicateLace(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb);
        break;
      case 'plaid':
        stampSoftPlaid(ctx, sx, sy, radius, opacity, baseRgb);
        break;
      case 'hearts':
        stampFloatingHearts(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'petals':
        stampFallingPetals(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb, stampSeed);
        break;
      case 'bokeh':
        stampDreamyBokeh(ctx, sx, sy, radius, opacity, baseRgb, stampSeed);
        break;
      case 'ribbon':
        stampSatinRibbon(ctx, sx, sy, radius, strokeAngle, opacity, baseRgb);
        break;
    }
  };


  ctx.save();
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
    emitStamp(from.x + dx * t, from.y + dy * t, pStart + (pEnd - pStart) * t);
    nextDist += spacing;
  }
  state.fxDistCarry = Math.max(0, dist - (nextDist - spacing));
  ctx.restore();
}