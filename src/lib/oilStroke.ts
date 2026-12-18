import type { BrushSettings } from '../types';
import type { StrokePoint } from './brushEngine';

const side = 32;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
class Patch {
  image = new ImageData(side, side);
  nearest = new Float32Array(side * side).fill(Infinity);
}

// A single pre-stroke paint snapshot supports pickup without reading the preview or line art.
// Coverage is the available proxy for accumulated pigment in flattened saved artwork.
export class OilStroke {
  private patches = new Map<number, Patch>();
  private travel = 0;
  constructor(private paint?: ImageData) {}

  draw(
    ctx: CanvasRenderingContext2D,
    a: StrokePoint,
    b: StrokePoint,
    cfg: BrushSettings,
    mask?: Uint8Array,
  ) {
    const w = ctx.canvas.width,
      h = ctx.canvas.height,
      under = this.paint?.data;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      length = Math.hypot(dx, dy);
    const ux = length ? dx / length : 1,
      uy = length ? dy / length : 0;
    const glaze = cfg.oilStyle === 'glaze',
      heavy = cfg.oilStyle === 'impasto';
    const radius = cfg.size * 0.56,
      pad = radius + 2;
    const color = parseInt(cfg.color.slice(1), 16);
    const bottom = Math.min(h, Math.ceil(Math.max(a.y, b.y) + pad)),
      right = Math.min(w, Math.ceil(Math.max(a.x, b.x) + pad));
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - pad)),
      y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - pad));
    for (let top = y0 - (y0 % side); top < bottom; top += side) {
      for (let left = x0 - (x0 % side); left < right; left += side) {
        const cx = left + side / 2 - a.x,
          cy = top + side / 2 - a.y;
        const mid = Math.max(0, Math.min(length, cx * ux + cy * uy));
        if (Math.hypot(cx - mid * ux, cy - mid * uy) > pad + side * Math.SQRT1_2) continue;
        const key = top * w + left;
        let tile = this.patches.get(key);
        if (!tile) {
          tile = new Patch();
          this.patches.set(key, tile);
        }
        const data = tile.image.data;
        let dirty = false;
        for (let y = Math.max(top, y0); y < Math.min(bottom, top + side); y++) {
          for (let x = Math.max(left, x0); x < Math.min(right, left + side); x++) {
            const p = y * w + x;
            if (mask && !mask[p]) continue;
            const rx = x + 0.5 - a.x,
              ry = y + 0.5 - a.y,
              s = Math.max(0, Math.min(length, rx * ux + ry * uy));
            const d = (rx - s * ux) ** 2 + (ry - s * uy) ** 2,
              j = (y - top) * side + x - left;
            if (d > pad * pad || d >= tile.nearest[j]) continue;
            const pressure = length ? a.pressure + ((b.pressure - a.pressure) * s) / length : b.pressure;
            const grain =
              ((Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)) >>> 0) / 4294967296 - 0.5;
            const lateral = ry * ux - rx * uy;
            const q =
              lateral + 0.55 * Math.sin((this.travel + s) * 0.085 + lateral * 0.62) + 0.48 * grain;
            const hair =
              0.48 * Math.sin(q * 2.8) +
              0.32 * Math.cos(q * 1.31) +
              0.2 * Math.sin(q * 5.6 + (this.travel + s) * 0.025);
            const old = (under?.[4 * p + 3] ?? 0) / 255;
            const weave =
              (Math.sin(x * 1.91) * Math.cos(y * 1.83) * 0.5 + 0.68 * grain) / (1 + old * 1.3);
            const edge =
              radius * (0.69 + 0.32 * pressure) -
              Math.sqrt(d) +
              hair * Math.min(1.5, cfg.size * 0.12) +
              weave;
            const coverage = clamp(0.52 + edge / (glaze ? 1 + 2 * clamp(cfg.size / 25) : 1.15));
            if (!coverage) continue;
            const film = coverage * cfg.flow * (0.67 + 0.16 * pressure + 0.14 * hair + 0.18 * weave);
            const alpha = glaze
              ? 1 - Math.exp(-film * (1.01 + 0.72 * clamp(1 - cfg.size / 12)))
              : coverage * clamp(cfg.flow * (1.09 + 0.17 * hair + 0.14 * weave + (heavy ? 0.1 : 0)));
            const index = j * 4;
            tile.nearest[j] = d;
            if (alpha * 255 < data[index + 3] - 0.5) continue;
            // Follow the incoming tangent only as far as the brush has moved.
            const reach = Math.min(12, Math.floor(radius * 0.65), Math.floor(this.travel + s));
            let source = p;
            if (under && !glaze && length) {
              for (let n = 1; n <= reach; n++) {
                const sx = x - Math.round(ux * n),
                  sy = y - Math.round(uy * n);
                if (sx < 0 || sy < 0 || sx >= w || sy >= h || (mask && !mask[sy * w + sx])) break;
                if (n > s) {
                  const prior = this.patches.get((sy - (sy % side)) * w + sx - (sx % side));
                  if (!prior?.image.data[((sy % side) * side + (sx % side)) * 4 + 3]) break;
                }
                source = sy * w + sx;
              }
            }
            const pickup = source === p ? 0 : (under![source * 4 + 3] / 255) * (0.25 + 0.13 * pressure);
            // Directional derivative of the bristle ridges under fixed upper-left light.
            const slope =
              (0.54 * uy - ux) *
              (0.8 * Math.cos(q * 2.8) -
                0.36 * Math.sin(q * 1.31) -
                Math.sign(lateral) * Math.exp(-Math.abs(edge - 1)));
            const light =
              (heavy ? 14 : glaze ? 2 : 4) * slope + weave * 13 + hair * 5 + grain * (heavy ? 14 : 6);
            for (let c = 0; c < 3; c++) {
              const tint = (color >>> (16 - 8 * c)) & 255;
              const base = under?.[p * 4 + c] ?? 0;
              let mixed = tint + pickup * ((under?.[source * 4 + c] ?? tint) - tint);
              if (glaze && old && tint < base) {
                // Compensate for source-over so dark glazes approach optical-density mixing.
                const weight = alpha * cfg.opacity;
                if (weight > 0) {
                  const target = (base + 12) * Math.pow((tint + 12) / (base + 12), weight) - 12;
                  mixed += old * (base + (target - base) / weight - tint);
                }
              }
              data[index + c] = mixed + light;
            }
            data[index + 3] = alpha * 255;
            dirty = true;
          }
        }
        if (dirty) ctx.putImageData(tile.image, left, top);
      }
    }
    this.travel += length;
  }
}
