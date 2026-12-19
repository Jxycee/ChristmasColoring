import type { BrushSettings, BrushType } from '../types';
import { paintBand, paintOffset, type PaintFrame } from './paintHistory';
import type { StrokePoint } from './brushEngine';

export const materialStyles: Partial<Record<BrushType, readonly string[]>> = {
  pencil: ['Classic', 'Fine', 'Soft'],
  crayon: ['Classic Wax', 'Broad Side', 'Creamy Wax'],
  pastel: ['Soft Pastel', 'Chalk Pastel', 'Oil Pastel'],
  marker: ['Alcohol', 'Felt Tip', 'Chisel'],
  watercolor: ['Soft Wash', 'Organic', 'Defined'],
  charcoal: ['Pressed', 'Vine', 'Broad Side'],
  gouache: ['Creamy', 'Flat', 'Dry Brush'],
  airbrush: ['Velvet', 'Focused'],
  calligraphy: ['Soft Italic', 'Broad Edge', 'Pointed Pen'],
};

const polished = new Set<BrushType>([
  'copper',
  'rosegold',
  'enamel',
  'pearl',
  'waxseal',
  'nosesheen',
  'lipgloss',
  'candywrap',
  'wrappingbow',
  'chocdrizzle',
  'caramelglaze',
  'jamglaze',
  'royalicing',
  'buttercream',
]);
const fibers = new Set<BrushType>(['hairstrands', 'sleekfur', 'tabby', 'fur', 'plushfur']);

// Additional catalog presets share the same pigment or nib as their parent medium.
export const sweptMedia = new Set<BrushType>([
  ...(Object.keys(materialStyles).filter((id) => id !== 'airbrush') as BrushType[]),
  ...polished,
  ...fibers,
  'alcoholblender',
  'wetbloom',
  'watercolorbloom',
  'drybrush',
  'tempera',
  'chalkpastel',
  'chiselmarker',
]);

const side = 32;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
function tooth(x: number, y: number) {
  let n = Math.imul(x, 1327217885) ^ Math.imul(y, 1597334677);
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296 - 0.5;
}

// Only the current stroke owns these patches. Resolve the strongest contact at
// each pixel once, leaving the pooled canvas responsible for opacity and clipping.
export class MaterialStroke {
  private patches = new Map<number, { image: ImageData; nearest?: Float32Array }>();
  private arc = 0;
  private pressure?: number;
  private pool = 0;
  private ux = 0;
  private uy = 0;
  private phase: number;
  constructor(
    start: StrokePoint,
    private readonly base?: PaintFrame,
  ) {
    this.phase = tooth(start.x * 16, start.y * 16) * 37;
  }
  draw(
    ctx: CanvasRenderingContext2D,
    a: StrokePoint,
    b: StrokePoint,
    cfg: BrushSettings,
    mask?: Uint8Array,
  ) {
    const w = ctx.canvas.width,
      h = ctx.canvas.height;
    const type = cfg.type;
    const gloss = polished.has(type),
      strands = fibers.has(type);
    const style =
      type === 'drybrush' || type === 'chiselmarker'
        ? 2
        : type === 'tempera' || type === 'chalkpastel' || type === 'wetbloom'
          ? 1
          : type === 'watercolorbloom'
            ? 2
            : (cfg.styles?.[type] ?? 0);
    const water = type === 'watercolor' || type === 'wetbloom' || type === 'watercolorbloom';
    const marker = type === 'marker' || type === 'chiselmarker',
      chisel = marker && style === 2;
    const pencil = type === 'pencil',
      wax = type === 'crayon',
      pastel = type === 'pastel' || type === 'chalkpastel';
    const bloom = clamp((cfg.bloomAmount ?? 50) / 100);
    const oilPastel = pastel && style === 2;
    const nib = cfg.type === 'calligraphy',
      charcoal = cfg.type === 'charcoal';
    const color = parseInt(cfg.color.slice(1), 16);
    const luminance = ((color >>> 16) & 255) * 0.3 + ((color >>> 8) & 255) * 0.59 + (color & 255) * 0.11;
    const size = cfg.size,
      tilt = clamp(Math.hypot(b.tiltX || 0, b.tiltY || 0) / 65);
    const angle = chisel
      ? -0.6
      : nib
        ? (style === 1 ? -0.62 : -0.42) + (tilt * (b.tiltX || 0)) / 230
        : 0;
    const cos = Math.cos(angle),
      sin = Math.sin(angle),
      aspect = chisel ? 0.32 : nib ? [0.49, 0.18, 1][style] : 1;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    const pickup = oilPastel
      ? 0.38
      : pastel && style === 0
        ? 0.29
        : charcoal && style === 1
          ? 0.23
          : type === 'alcoholblender'
            ? 0.68
            : water && style === 1
              ? 0.18
              : marker && style === 0
                ? 0.12
                : 0;
    const carry = pickup && len ? Math.min(10, Math.ceil(cfg.size * 0.25)) : 0;
    const u = dx * cos + dy * sin,
      v = (dy * cos - dx * sin) / aspect,
      denom = u * u + v * v;
    const start = this.pressure ?? a.pressure,
      wet = this.pool;
    const response = 1 - Math.exp(-len / Math.max(0.8, size * 0.125));
    this.pressure = start + (b.pressure - start) * response;
    if (nib && len) {
      const turn = 1 - (this.ux * dx + this.uy * dy) / len;
      const speed = len / Math.max(1, (b.timestamp ?? 0) - (a.timestamp ?? 0) || 10);
      this.pool += ((0.25 + 0.75 * clamp(turn * 10)) * clamp(1 - speed / 0.29) - wet) * response;
      this.ux = dx / len;
      this.uy = dy / len;
    }
    const spread = pencil
      ? (style === 1 ? 0.55 : style === 2 ? 1.1 : 0.86) + tilt * 0.68
      : wax || pastel
        ? (wax && style === 1 ? 1.28 : 1) + tilt * 0.35
        : water
          ? 1.34
          : charcoal
            ? (style === 2 ? 1.22 : style === 1 ? 0.94 : 1) + 0.35 * tilt
            : 1;
    const pad = Math.ceil(size * 0.7 * spread + 3);
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x)) - pad),
      y0 = Math.max(0, Math.floor(Math.min(a.y, b.y)) - pad);
    const x1 = Math.min(w, Math.ceil(Math.max(a.x, b.x)) + pad),
      y1 = Math.min(h, Math.ceil(Math.max(a.y, b.y)) + pad);
    for (let top = y0 - (y0 % side); top < y1; top += side) {
      for (let left = x0 - (x0 % side); left < x1; left += side) {
        const cx = left + side / 2 - a.x,
          cy = top + side / 2 - a.y;
        const mid = len ? clamp((cx * dx + cy * dy) / (len * len)) : 0;
        if (Math.hypot(cx - mid * dx, cy - mid * dy) > pad + side * Math.SQRT1_2) continue;
        const key = top * w + left;
        let patch = this.patches.get(key);
        if (!patch) {
          patch = { image: new ImageData(side, side) };
          // Recompute the rim from the closest centerline so old end caps
          // cannot leave rings in the interior of a growing stroke.
          if (water || gloss || strands) patch.nearest = new Float32Array(side * side).fill(Infinity);
          this.patches.set(key, patch);
        }
        const data = patch.image.data;
        let dirty = false;
        for (let y = Math.max(top, y0); y < Math.min(top + side, y1); y++) {
          for (let x = Math.max(left, x0); x < Math.min(left + side, x1); x++) {
            if (mask && !mask[y * w + x]) continue;
            const rx = x + 0.5 - a.x,
              ry = y + 0.5 - a.y,
              X = rx * cos + ry * sin,
              Y = (ry * cos - rx * sin) / aspect;
            const t = denom ? clamp((X * u + Y * v) / denom) : 0;
            const ax = X - t * u,
              ay = Y - t * v,
              d2 = ax * ax + ay * ay;
            if (d2 > pad * pad) continue;
            const d = Math.sqrt(d2),
              raw = a.pressure + (b.pressure - a.pressure) * t;
            const grain = tooth(x, y);
            const pixel = (y - top) * side + x - left;
            const radius = size * (0.33 + 0.2 * raw);
            const radial = d / radius;
            if (patch.nearest && radial >= patch.nearest[pixel]) continue;
            let opacity = 0,
              tone = 0,
              multiplier = 1;
            if (type === 'alcoholblender') {
              opacity = clamp(1 - radial * radial) * 0.84;
              multiplier = 0.12;
              tone = 211;
            } else if (gloss) {
              // Light from the top left stays fixed as the path turns. Axial
              // highlights follow the ridge instead of repeating at each dab.
              if (radial > 1.2) continue;
              const normal = (ax * 0.46 + ay * 0.89) / radius;
              const z = Math.sqrt(Math.max(0, 1 - radial * radial));
              const travel = this.arc + len * t;
              const metal = type === 'copper' || type === 'rosegold' || type === 'pearl';
              const fold = type === 'wrappingbow' || type === 'candywrap';
              const icing = type === 'buttercream' || type === 'royalicing';
              const sticky = type === 'jamglaze' || type === 'caramelglaze' || type === 'chocdrizzle';
              const bend = 0.06 * Math.sin(travel * 0.09 + this.phase) + 0.03 * grain;
              const spec = normal + 0.43 + bend;
              const shine = Math.exp(-spec * spec * (metal ? 42 : icing ? 12 : 85));
              const bounce = Math.exp(-((normal - 0.66) ** 2) * 52);
              const groove =
                type === 'buttercream' ? Math.cos(radial * 16 + Math.sin(travel * 0.06) * 0.4) : 0;
              const glint =
                type === 'nosesheen' || type === 'lipgloss' ? 1.1 : icing ? 0.23 : sticky ? 0.58 : 0.85;
              const highlight =
                shine * glint * (0.62 + 0.18 * Math.cos(travel * 0.14)) + bounce * (metal ? 0.48 : 0.15);
              multiplier = (0.61 + 0.42 * z - 0.17 * normal + 0.07 * groove) * (1 - highlight);
              tone = highlight * 249 + grain * (type === 'nosesheen' ? 32 : metal ? 14 : 5);
              if (metal) tone += 26 * Math.sin(8 * normal + 2 * bend);
              if (fold)
                tone +=
                  22 * Math.sin(13 * normal + travel * 0.065) + 15 * Math.sin(travel * 0.19 + normal);
              if (type === 'jamglaze' && grain > 0.45) tone -= 33;
              opacity = clamp(0.5 + radius - d) * 1.25;
            } else if (strands) {
              const along = this.arc + t * len;
              const off = len ? (ry * dx - rx * dy) / len : ry;
              const plush = type === 'plushfur',
                long = type === 'hairstrands';
              const fur =
                off +
                0.85 * Math.sin(0.073 * along + off * 0.44 + this.phase) +
                grain * (plush ? 2 : 0.46);
              const lock = Math.sin(fur * 1.1) + 0.6 * Math.sin(fur * 2.67 + this.phase);
              const shine = Math.max(0, Math.cos(along * 0.073 + fur * 0.14 + this.phase)) ** 4;
              const stripe =
                type === 'tabby'
                  ? Math.sin(along * 0.158 + 0.48 * Math.sin(off * 0.19) + lock * 0.18)
                  : 0;
              opacity =
                clamp((1 - radial) * 2.7 + lock * 0.22 + grain * (plush ? 0.75 : 0.19)) *
                clamp(0.82 + lock * 0.23);
              tone = lock * 20 + grain * (plush ? 50 : 17) + shine * (long ? 58 : 22) + stripe * 45;
              multiplier = 0.87 + 0.13 * Math.cos(fur * 0.4);
            } else if (marker) {
              const r = size * (0.36 + 0.18 * raw);
              const fiber = style === 1 ? grain * 0.76 : grain * 0.16;
              const rim = (r - d) * (chisel ? 0.48 : 1) + fiber;
              opacity =
                clamp(0.5 + rim / (style === 0 ? Math.max(2, size * 0.16) : 1.4)) *
                (cfg.evenMarker ? 1 : style === 1 ? 1.19 : 1.04);
              tone = cfg.evenMarker
                ? 0
                : grain * (style === 1 ? 14 : 4) - 6 * Math.exp(-Math.abs(rim - 1));
            } else if (water) {
              // A diffuse film with an irregular pigment front, fixed to the paper.
              const pool =
                tooth(x >> 2, y >> 2) * 0.34 +
                Math.sin(x * 0.21 + Math.sin(y * 0.24)) * 0.33 +
                Math.cos(y * 0.17 + x * 0.08) * 0.33;
              const organic = style === 1,
                defined = style === 2;
              const radius = size * (0.45 + 0.14 * raw);
              const warp =
                (organic ? 0.15 : defined ? 0.055 : 0.02) * (pool + 0.28 * grain) * (1 + bloom);
              const distance = d / radius - warp;
              const softness = organic ? 0.53 : defined ? 0.21 : 0.79;
              const fade = clamp((1.17 - distance) / softness);
              const wash = fade * fade * (3 - 2 * fade);
              const tide = Math.exp(-(((distance - 0.94) / (organic ? 0.12 : 0.065)) ** 2));
              const edge = style === 0 ? 0 : bloom * tide;
              opacity = wash * (1.18 + raw * 0.43 + grain * (organic ? 0.42 : 0.13)) + edge * 0.42;
              tone = grain * (organic ? 30 : 8) - edge * 60 + pool * (organic ? 15 : 4);
            } else if (nib) {
              const p = 0.35 * raw + 0.65 * (start + (this.pressure - start) * t);
              const lift = clamp(raw / 0.32),
                pool = wet + (this.pool - wet) * t;
              const shape =
                style === 0 ? 0.18 + 0.85 * p : style === 1 ? 0.75 + 0.27 * p : 0.055 + 0.99 * p ** 1.72;
              const taper = style === 1 ? 0.92 + 0.08 * lift : 0.34 + 0.66 * lift;
              const r = Math.max(0.48, shape * taper * size * 0.56 + pool * 0.85);
              const edge = (r - d) * (d ? d / Math.sqrt(ax * ax + (ay * ay) / (aspect * aspect)) : 1);
              const fiber = (0.27 + 0.3 * clamp((r * aspect) / 3)) * (grain + 0.43 * tooth(x - 1, y));
              opacity = clamp(0.5 + edge + fiber);
              tone = grain * 10 - pool * 25 - Math.max(0, 1 - Math.abs(edge - 0.65)) * 8 + 5 * (1 - p);
            } else {
              const s = this.arc + t * len;
              const q = (len ? (ry * dx - rx * dy) / len : ry) + 0.44 * Math.sin(s * 0.085 + this.phase);
              const hair =
                0.48 * Math.sin(q * 2.8 + this.phase) +
                0.32 * Math.cos(q * 1.31 - this.phase) +
                0.2 * Math.sin(q * 5.6 + s * 0.025);
              const edge =
                size * 0.56 * spread * (0.69 + 0.32 * raw) -
                d +
                hair * Math.min(1.5, size * 0.12) +
                grain * 0.74;
              if (pencil || wax || pastel) {
                const existing = this.base
                  ? paintBand(this.base, y).data[paintOffset(w, x, y) + 3] / 255
                  : 0;
                const toothField =
                  (grain + 0.48 * tooth(x >> 1, y >> 1) + 0.24 * tooth(x >> 2, y >> 2)) /
                  (1 + existing * (wax ? 0.95 : 0.52));
                const drag = Math.sin(q * 1.9 + 0.44 * Math.sin(s * 0.11) + this.phase);
                const rim = clamp(0.5 + edge / (pastel && style === 0 ? size * 0.46 + 1 : 1.6));
                if (pencil) {
                  const broken = cfg.spacedPencil ? 0.51 : style === 2 ? 0.61 : 0.8;
                  opacity =
                    rim *
                    clamp(0.42 + 0.49 * raw + broken * toothField + 0.2 * hair + 0.11 * drag) *
                    1.4;
                  tone = grain * 24 + hair * 14;
                } else if (wax) {
                  const waxy = style === 2;
                  const skip = (waxy ? 0.42 : 0.78) * toothField + 0.16 * drag + 0.19 * hair;
                  opacity = rim * clamp((waxy ? 0.68 : 0.41) + 0.48 * raw + skip) * 1.18;
                  tone = grain * 30 + drag * 8 + 8;
                } else {
                  const chalk = style === 1;
                  const dust = chalk ? 0.9 : oilPastel ? 0.35 : 0.54;
                  opacity =
                    rim *
                    clamp((oilPastel ? 0.67 : 0.39) + raw * 0.49 + toothField * dust + hair * 0.18) *
                    1.55;
                  tone = toothField * (chalk ? 41 : 23) + (oilPastel ? drag * 10 : 13);
                  multiplier = oilPastel ? 1 : 0.95;
                }
              } else if (charcoal) {
                const vine = style === 1,
                  broad = style === 2;
                const g =
                  grain + 0.44 * tooth(x >> 1, y >> 1) + 0.23 * tooth((x + 1) >> 2, (y + 1) >> 2);
                const drag =
                  Math.sin(0.78 * q + this.phase + 0.28 * Math.sin(s * 0.11)) +
                  0.55 * Math.sin(q * 2.2 + this.phase);
                const contact = broad
                  ? 0.68 + 0.18 * drag + (0.13 * q) / size
                  : vine
                    ? 0.52
                    : 0.91 + drag * 0.07;
                const load = clamp(
                  contact + 0.62 * (raw - 0.72) + 0.06 * hair + g * (vine ? 0.5 : broad ? 0.62 : 0.58),
                );
                const rim = clamp(0.5 + (edge + g * 1.8) / (vine ? 4 : broad ? 2 : 2 + size * 0.21));
                const dust = vine ? 0.23 : broad ? 0.14 : 0.04;
                opacity = rim * (dust + (1 - dust) * load);
                // Compressed carbon darkens the pigment and mutes its chroma.
                multiplier = vine ? 0.78 : broad ? 0.92 : 0.61;
                tone =
                  (vine ? 35 : broad ? 12 : 0.21 * luminance) +
                  g * (vine ? 25 : broad ? 34 : 29) +
                  (broad ? drag * 9 : hair * 4);
              } else {
                const flat = style === 1,
                  dry = style === 2;
                const bundle = dry
                  ? 0.58 * Math.sin(0.83 * q + this.phase + 0.32 * Math.sin(s * 0.12)) +
                    0.42 * Math.cos(0.39 * q - this.phase + s * 0.025)
                  : 0;
                const drag = clamp(s / (45 + size * 3));
                const contact = dry
                  ? clamp(
                      0.63 +
                        0.46 * raw -
                        0.27 * drag +
                        0.31 * bundle +
                        (0.24 + 0.25 * drag) * hair +
                        grain * (0.39 + 0.19 * drag),
                    )
                  : flat
                    ? 1
                    : clamp(0.71 + 0.24 * raw + 0.13 * hair + 0.19 * grain);
                opacity =
                  contact *
                  clamp(
                    0.5 +
                      (edge +
                        (dry ? (bundle + hair) * Math.min(1.6, size * 0.14) : flat ? -0.7 * hair : 0)) /
                        (flat ? 0.86 : 1.6),
                  );
                const chalk = flat ? 0.012 : dry ? 0.042 : 0.035;
                multiplier = 1 - chalk;
                tone =
                  255 * chalk +
                  (dry ? bundle * 7 + hair * 9 + grain * 18 : flat ? grain * 5 : hair * 6 + grain * 12);
              }
            }
            const i = pixel * 4;
            const alpha = Math.round(
              255 * clamp(opacity * (marker && cfg.evenMarker ? 1 : cfg.flow * (charcoal ? 1.28 : 1.1))),
            );
            if (patch.nearest) {
              if (!alpha) continue;
              patch.nearest[pixel] = radial;
            } else if (alpha <= data[i + 3]) continue;
            // Drag existing pigment forward only along traversed, unlocked pixels.
            let mix = 0,
              offset = 0,
              source: Uint8ClampedArray | undefined;
            if (carry && this.base) {
              const reach = Math.min(carry, Math.floor(this.arc + t * len));
              for (let step = 1; step <= reach; step++) {
                const sx = x - Math.round((step * dx) / len),
                  sy = y - Math.round((step * dy) / len);
                if (sx < 0 || sy < 0 || sx >= w || sy >= h || (mask && !mask[sy * w + sx])) break;
                if (step > t * len) {
                  const prev = this.patches.get((sy - (sy % side)) * w + sx - (sx % side));
                  if (!prev?.image.data[((sy % side) * side + (sx % side)) * 4 + 3]) break;
                }
                if (step !== reach) continue;
                source = paintBand(this.base, sy).data;
                offset = paintOffset(w, sx, sy);
                mix = (pickup * source[offset + 3]) / 255;
              }
            }
            for (let c = 0; c < 3; c++) {
              const shade = ((color >>> (16 - 8 * c)) & 255) * multiplier + tone;
              data[i + c] = source ? shade + (source[offset + c] - shade) * mix : shade;
            }
            data[i + 3] = alpha;
            dirty = true;
          }
        }
        if (dirty) ctx.putImageData(patch.image, left, top);
      }
    }
    this.arc += len;
  }
}
