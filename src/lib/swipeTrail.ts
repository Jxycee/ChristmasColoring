/**
 * Zero-allocation 8-point fading ribbon renderer for Color-by-Number Hold-and-Drag
 * swipe-to-fill feedback. Uses fixed typed arrays (0 per-frame GC allocations,
 * 0 `ctx.shadowBlur`) and automatically disables itself when `calmMotion` is active.
 */

const MAX_TRAIL_POINTS = 8;
const DEFAULT_MAX_AGE_MS = 260;

export interface SwipeTrailRenderOptions {
  /** When true (Calm Motion accessibility mode), skips all trail rendering */
  calmMotion?: boolean;
  /** Base ribbon width in canvas pixels (default: 10) */
  lineWidth?: number;
  /** Lifetime of each trail point in milliseconds (default: 260) */
  maxAgeMs?: number;
  /** Optional current timestamp in ms (defaults to performance.now()) */
  now?: number;
}

export class SwipeTrail {
  private readonly xs = new Float32Array(MAX_TRAIL_POINTS);
  private readonly ys = new Float32Array(MAX_TRAIL_POINTS);
  private readonly ts = new Float64Array(MAX_TRAIL_POINTS);
  private count = 0;

  /**
   * Appends a new pointer coordinate if it moved at least `minStepPx` from the last point.
   */
  public push(x: number, y: number, now = performance.now(), minStepPx = 2.5): void {
    if (this.count > 0) {
      const lastIdx = this.count - 1;
      const dx = x - this.xs[lastIdx];
      const dy = y - this.ys[lastIdx];
      if (dx * dx + dy * dy < minStepPx * minStepPx) {
        // Refresh tip timestamp so slow deliberate swipes stay alive
        this.ts[lastIdx] = now;
        return;
      }
    }

    if (this.count < MAX_TRAIL_POINTS) {
      this.xs[this.count] = x;
      this.ys[this.count] = y;
      this.ts[this.count] = now;
      this.count++;
    } else {
      // Shift left in-place (MAX_TRAIL_POINTS = 8 -> tiny constant-time loop, zero allocations)
      for (let i = 1; i < MAX_TRAIL_POINTS; i++) {
        this.xs[i - 1] = this.xs[i];
        this.ys[i - 1] = this.ys[i];
        this.ts[i - 1] = this.ts[i];
      }
      this.xs[MAX_TRAIL_POINTS - 1] = x;
      this.ys[MAX_TRAIL_POINTS - 1] = y;
      this.ts[MAX_TRAIL_POINTS - 1] = now;
    }
  }

  /**
   * Immediately clears all stored trail points.
   */
  public clear(): void {
    this.count = 0;
  }

  /**
   * Returns true if at least one point is still within `maxAgeMs`.
   */
  public isActive(now = performance.now(), maxAgeMs = DEFAULT_MAX_AGE_MS): boolean {
    this.pruneExpired(now, maxAgeMs);
    return this.count > 1;
  }

  private pruneExpired(now: number, maxAgeMs: number): void {
    let drop = 0;
    while (drop < this.count && now - this.ts[drop] > maxAgeMs) {
      drop++;
    }
    if (drop === 0) return;
    const remaining = this.count - drop;
    for (let i = 0; i < remaining; i++) {
      this.xs[i] = this.xs[i + drop];
      this.ys[i] = this.ys[i + drop];
      this.ts[i] = this.ts[i + drop];
    }
    this.count = remaining;
  }

  /**
   * Renders the fading 8-point luminous ribbon onto `ctx` without `shadowBlur`.
   * Returns `true` if the trail is still visible and should continue fading on the next rAF.
   */
  public render(
    ctx: CanvasRenderingContext2D,
    colorHex: string,
    options: SwipeTrailRenderOptions = {}
  ): boolean {
    if (options.calmMotion) {
      if (this.count > 0) this.count = 0;
      return false;
    }

    const now = options.now ?? performance.now();
    const maxAgeMs = options.maxAgeMs ?? DEFAULT_MAX_AGE_MS;
    const baseWidth = options.lineWidth ?? 10;

    this.pruneExpired(now, maxAgeMs);
    if (this.count < 2) return false;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const segCount = this.count - 1;
    for (let i = 0; i < segCount; i++) {
      const x0 = this.xs[i];
      const y0 = this.ys[i];
      const x1 = this.xs[i + 1];
      const y1 = this.ys[i + 1];

      const progress = (i + 1) / segCount; // 0 (tail) -> 1 (pointer tip)
      const ageNorm = Math.max(0, 1 - (now - this.ts[i + 1]) / maxAgeMs);
      const strength = progress * ageNorm;
      if (strength <= 0.02) continue;

      // Outer tinted ribbon halo (no shadowBlur!)
      ctx.globalAlpha = 0.36 * strength;
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = Math.max(1.5, baseWidth * (0.28 + 0.72 * strength));
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // Inner crisp luminous core
      ctx.globalAlpha = 0.72 * strength;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(0.8, baseWidth * 0.34 * strength);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // Subtle tip sparkle dot
    const tipIdx = this.count - 1;
    const tipAge = Math.max(0, 1 - (now - this.ts[tipIdx]) / maxAgeMs);
    if (tipAge > 0.05) {
      ctx.globalAlpha = 0.8 * tipAge;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(this.xs[tipIdx], this.ys[tipIdx], Math.max(1.5, baseWidth * 0.24 * tipAge), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return true;
  }
}
