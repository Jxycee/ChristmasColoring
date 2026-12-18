import type { BrushSettings } from '../types';
import type { StrokePoint } from './brushEngine';

function tooth(x: number, y: number) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296 - 0.5;
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function filament(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = x - a,
    v = y - b;
  return (
    (1 - v) * ((1 - u) * tooth(a, b) + u * tooth(a + 1, b)) +
    v * ((1 - u) * tooth(a, b + 1) + u * tooth(a + 1, b + 1))
  );
}

// Only allocate tiles touched by this stroke. The studio composites the pooled
// canvas once, so crossing ink stays intact without reading the paint layer.
const SIDE = 32;
class InkTile {
  readonly patch = new ImageData(SIDE, SIDE);
  readonly packed = new Uint32Array(this.patch.data.buffer);
  readonly nearest?: Float32Array;
  readonly lastVisit?: Uint32Array;
  prior?: Uint32Array;
  constructor(flexible: boolean) {
    if (flexible) {
      this.nearest = new Float32Array(SIDE * SIDE).fill(Infinity);
      this.lastVisit = new Uint32Array(SIDE * SIDE);
    }
  }
}
export class PenStroke {
  readonly tiles = new Map<number, InkTile>();
  direction = 0;
  step = 0;
  arc = 0;
  readonly seed: number;
  constructor(first: StrokePoint) {
    this.seed = first.x * 0.19 + first.y * 0.31;
  }
}

export function depositInk(
  ctx: CanvasRenderingContext2D,
  a: StrokePoint,
  b: StrokePoint,
  cfg: BrushSettings,
  state: PenStroke,
  rgb: number,
) {
  const size = cfg.size,
    pad = Math.ceil(size * 0.8 + 2);
  const style = cfg.penStyle === 'brush' ? 2 : cfg.penStyle === 'dip' ? 1 : 0;
  const load = cfg.inkLoad ?? 50;
  const k = state.step++,
    arc = state.arc,
    seed = state.seed;
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const len = Math.hypot(dx, dy),
    down = len ? Math.max(0, dy / len) : 0;
  const speed = len / Math.max(1, (b.timestamp ?? 0) - (a.timestamp ?? 0) || 9);
  const dwell = clamp(1 - speed / 0.38);
  const opening = state.direction;
  const direction = (state.direction =
    opening + (down - opening) * (1 - Math.exp(-len / Math.max(1, size * 0.18))));

  state.arc += len;
  const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x)) - pad),
    y0 = Math.max(0, Math.floor(Math.min(a.y, b.y)) - pad);
  const right = Math.min(ctx.canvas.width, Math.ceil(Math.max(a.x, b.x)) + pad),
    bottom = Math.min(ctx.canvas.height, Math.ceil(Math.max(a.y, b.y)) + pad);
  for (let top = y0 - (y0 % SIDE); top < bottom; top += SIDE) {
    for (let left = x0 - (x0 % SIDE); left < right; left += SIDE) {
      // Reject tiles beyond the swept nib before allocating any pixel history.
      const cx = left + SIDE / 2 - a.x,
        cy = top + SIDE / 2 - a.y;
      const tCenter = len ? clamp((cx * dx + cy * dy) / (len * len)) : 0;
      if (Math.hypot(cx - tCenter * dx, cy - tCenter * dy) > pad + SIDE * Math.SQRT1_2) continue;
      const xStart = Math.max(x0, left),
        yStart = Math.max(y0, top);
      const x1 = Math.min(right, left + SIDE),
        y1 = Math.min(bottom, top + SIDE);
      if (x1 <= xStart || y1 <= yStart) continue;
      const key = top * ctx.canvas.width + left;
      let tile = state.tiles.get(key);
      if (!tile) {
        tile = new InkTile(style !== 0);
        state.tiles.set(key, tile);
      }
      const { packed, nearest, lastVisit } = tile;
      const d = tile.patch.data;
      for (let y = yStart; y < y1; y++) {
        for (let x = xStart; x < x1; x++) {
          const u = x + 0.5 - a.x,
            v = y + 0.5 - a.y;
          const t = len ? Math.max(0, Math.min(1, (u * dx + v * dy) / (len * len))) : 0;
          const pressure = a.pressure + (b.pressure - a.pressure) * t;
          const dist = Math.sqrt((u - dx * t) ** 2 + (v - dy * t) ** 2);
          const grain = tooth(x, y);
          const index = (y - top) * SIDE + x - left;
          const j = index * 4;
          const travel = arc + t * len;
          if (nearest && lastVisit) {
            if (dist > pad) continue;
            // After the tip leaves a pixel, a new pass can cross that pixel.
            // Keep the stronger deposit from either pass, including hairlines.
            if (lastVisit[index] && lastVisit[index] < k) {
              if (!tile.prior) {
                tile.prior = new Uint32Array(SIDE * SIDE);
              }
              tile.prior[index] = packed[index];
              nearest[index] = Infinity;
            }
            lastVisit[index] = k + 1;
            if (dist >= nearest[index]) continue;
            nearest[index] = dist;
            d[j + 3] = 0;
          }
          let radius,
            ink = 0.97 + grain * 0.06,
            tone = grain * 7;
          if (style === 0) {
            radius = Math.max(0.5, size * 0.255);
          } else if (style === 1) {
            // Flex on the pull, recover into a hairline on the return.
            const flex = opening + t * (direction - opening);
            const pool = dwell * pressure;
            radius =
              0.36 +
              size * (0.032 + pressure ** 1.18 * (0.14 + 0.46 * flex) + 0.105 * pool) +
              Math.max(0, size - 12) * 0.095;
            const rim = clamp(1 - Math.abs(dist - radius + 0.65));
            ink = 0.88 + 0.085 * rim + 0.11 * pool + 0.055 * grain;
            tone += 3 - 10 * pool - 6 * rim;
          } else {
            const strand = len ? (v * dx - u * dy) / len : 0;
            // At 50 the tip follows the approved depletion curve. Full load stays wet.
            const dry = clamp(clamp((travel - 1.7 * size) / (100 + size * 9)) + 1 - load / 50);
            const split = Math.max(0.18, clamp((size - 2) / 6)) * dry;
            const lane = strand + 0.48 * Math.sin(travel * 0.06 + seed) + 0.32 * grain;
            const bundle = filament(lane * 0.69 + seed, travel / 38);
            const hairs = filament(lane * 1.53 - seed, travel / 13);
            radius = 0.32 + size * (0.05 * pressure + 0.61 * pressure ** 1.45);
            radius += split * (bundle * 1.6 + hairs * 0.72);
            const edge = clamp(dist / Math.max(1, radius));
            const gaps = clamp(
              (0.46 * edge + 0.23 - pressure * 0.14 - bundle * 1.55 - hairs * 0.72) * split,
            );
            ink = (0.98 + 0.08 * grain) * (1 - 0.97 * gaps);
            tone += split * (8 + 14 * hairs);
          }
          const cover = clamp(radius - dist + 0.5 + grain * 0.32);
          if (tile.prior) packed[index] = tile.prior[index];
          if (cover <= 0) continue;
          const alpha = 255 * cover * cfg.flow * ink;
          if (alpha <= d[j + 3]) continue;
          d[j] = (rgb >> 16) + tone;
          d[j + 1] = ((rgb >> 8) & 255) + tone;
          d[j + 2] = (rgb & 255) + tone;
          d[j + 3] = alpha;
        }
      }

      ctx.putImageData(tile.patch, left, top, xStart - left, yStart - top, x1 - xStart, y1 - yStart);
    }
  }
}
