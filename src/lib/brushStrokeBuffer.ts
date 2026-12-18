import type { BrushType } from '../types';

/**
 * Translucent / glazing media that benefit from rendering onto a single pooled
 * offscreen stroke buffer and compositing at uniform stroke opacity (eliminating
 * overlapping "sausage" alpha banding within a single stroke).
 */
const BUFFERED_GLAZE_BRUSHES: ReadonlySet<BrushType> = new Set<BrushType>([
  'marker',
  'pen',
  'oil',
  'watercolor',
  'wetbloom',
  'watercolorbloom',
  'highlighter',
  'chiselmarker',
  'skinvelvet',
  'porcelainblush',
  'alcoholblender',
  'colordodge',
  'candlelight',
  'lantern',
  'jackoglow',
  'neonmarker',
  'airbrush',
  'frostedglass',
]);

/**
 * Returns true if the brush should render through the pooled offscreen stroke buffer
 * to prevent self-overlapping alpha banding.
 */
export function shouldUseStrokeBuffer(type: BrushType): boolean {
  return BUFFERED_GLAZE_BRUSHES.has(type);
}

/**
 * Returns true if the active stroke should route through the pooled offscreen buffer,
 * either because the brush is a translucent glazing medium OR because Stay-in-Lines
 * (Color-Lock) clipping is active for a drawable brush.
 */
export function shouldBufferStroke(type: BrushType, stayInLines: boolean): boolean {
  if (type === 'fill' || type === 'eyedropper' || type === 'blender') {
    return false;
  }
  return stayInLines || BUFFERED_GLAZE_BRUSHES.has(type);
}

/**
 * Returns the canvas composite operation used when previewing or committing
 * a buffered stroke onto the paint canvas.
 */
export function getStrokeCompositeOp(type: BrushType): GlobalCompositeOperation {
  if (type === 'eraser') return 'destination-out';
  if (type === 'highlighter' || type === 'chiselmarker' || type === 'watercolorbloom') {
    return 'multiply';
  }
  if (type === 'colordodge' || type === 'candlelight' || type === 'lantern' || type === 'jackoglow') {
    return 'lighter';
  }
  return 'source-over';
}

/**
 * Compact 1-channel cached barrier map extracted once per coloring page load.
 * Uses 1 byte per pixel (~1.08 MB at 900x1200) instead of 4-byte RGBA (~4.32 MB)
 * and eliminates per-tap `getImageData` stalls on `lineArtCanvas`.
 */
export interface LineArtBarrierCache {
  width: number;
  height: number;
  /** 1 = opaque ink line barrier (alpha > alphaThreshold), 0 = open paintable region */
  barrier: Uint8Array;
  /** 1 = semi-transparent anti-aliased ink edge (alpha > 20) eligible for 1px anti-halo dilation */
  edgeInk: Uint8Array;
}

/**
 * Enclosed region mask computed at pointerdown when Stay-in-Lines (Color-Lock) is enabled.
 */
export interface ColorLockRegion {
  width: number;
  height: number;
  /** 1 = inside enclosed region (including 1px dilation under anti-aliased ink), 0 = outside */
  mask: Uint8Array;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  pixelCount: number;
}

/**
 * Extracts a lightweight 1-channel barrier cache from `lineArtCanvas`.
 * Call once whenever a new coloring page finishes loading.
 */
export function buildLineArtBarrierMask(
  lineArtCanvas: HTMLCanvasElement,
  alphaThreshold = 110
): LineArtBarrierCache | null {
  const width = lineArtCanvas.width;
  const height = lineArtCanvas.height;
  if (width <= 0 || height <= 0) return null;

  const ctx = lineArtCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const rgba = ctx.getImageData(0, 0, width, height).data;
  const total = width * height;
  const barrier = new Uint8Array(total);
  const edgeInk = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    const a = rgba[i * 4 + 3];
    if (a > alphaThreshold) {
      barrier[i] = 1;
      edgeInk[i] = 1;
    } else if (a > 20) {
      edgeInk[i] = 1;
    }
  }

  return { width, height, barrier, edgeInk };
}

/**
 * Fast scanline flood fill over the cached 1-channel barrier map to lock a stroke
 * inside the enclosed shape tapped by the user.
 *
 * - Require open paper. Ink has no reliable side.
 * - Dilates the resulting mask by 1px strictly into anti-aliased edge ink pixels
 *   so strokes tuck cleanly under outlines with zero white halo.
 */
export function computeColorLockRegionMask(
  cache: LineArtBarrierCache,
  startX: number,
  startY: number,
  reuseMask?: Uint8Array
): ColorLockRegion | null {
  const { width, height, barrier, edgeInk } = cache;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (!(sx >= 0 && sy >= 0 && sx < width && sy < height) || barrier[sy * width + sx]) return null;

  const total = width * height;
  const mask =
    reuseMask && reuseMask.length === total ? reuseMask : new Uint8Array(total);
  mask.fill(0);

  const stack: number[] = [sx, sy];
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;
  let pixelCount = 0;

  while (stack.length > 0) {
    const cy = stack.pop()!;
    let cx = stack.pop()!;
    const rowOffset = cy * width;

    if (barrier[rowOffset + cx] || mask[rowOffset + cx]) continue;

    while (cx > 0 && !barrier[rowOffset + cx - 1] && !mask[rowOffset + cx - 1]) {
      cx--;
    }

    let spanAbove = false;
    let spanBelow = false;

    while (cx < width) {
      const idx = rowOffset + cx;
      if (barrier[idx] || mask[idx]) break;

      mask[idx] = 1;
      pixelCount++;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      if (cy > 0) {
        const upIdx = idx - width;
        const openUp = !barrier[upIdx] && !mask[upIdx];
        if (!spanAbove && openUp) {
          stack.push(cx, cy - 1);
          spanAbove = true;
        } else if (spanAbove && !openUp) {
          spanAbove = false;
        }
      }

      if (cy < height - 1) {
        const downIdx = idx + width;
        const openDown = !barrier[downIdx] && !mask[downIdx];
        if (!spanBelow && openDown) {
          stack.push(cx, cy + 1);
          spanBelow = true;
        } else if (spanBelow && !openDown) {
          spanBelow = false;
        }
      }

      cx++;
    }
  }

  if (pixelCount === 0) return null;

  // 1px anti-halo dilation strictly inside the tight bounding box onto anti-aliased edge ink
  const dMinX = Math.max(0, minX - 1);
  const dMaxX = Math.min(width - 1, maxX + 1);
  const dMinY = Math.max(0, minY - 1);
  const dMaxY = Math.min(height - 1, maxY + 1);

  for (let y = dMinY; y <= dMaxY; y++) {
    const row = y * width;
    for (let x = dMinX; x <= dMaxX; x++) {
      const idx = row + x;
      if (mask[idx] === 0 && edgeInk[idx] === 1) {
        if (
          (x > 0 && mask[idx - 1] === 1) ||
          (x + 1 < width && mask[idx + 1] === 1) ||
          (y > 0 && mask[idx - width] === 1) ||
          (y + 1 < height && mask[idx + width] === 1)
        ) {
          mask[idx] = 2; // Mark dilated pixel without chaining further
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          pixelCount++;
        }
      }
    }
  }

  return { width, height, mask, minX, minY, maxX, maxY, pixelCount };
}

/**
 * Shared pooled offscreen stroke buffer + Color-Lock mask canvas.
 * Keeps at most 1 stroke canvas and 1 mask canvas in RAM across all 150 brushes
 * to respect iPad Safari memory budgets while delivering 60fps glazing & Stay-in-Lines.
 */
export class PooledStrokeBuffer {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;

  private readonly maskCanvas: HTMLCanvasElement;
  private readonly maskCtx: CanvasRenderingContext2D;
  private uploadedRegion: ColorLockRegion | null = null;
  private maskImageData: ImageData | null = null;
  private reusableMaskArray: Uint8Array | null = null;

  private activeColorLock: ColorLockRegion | null = null;
  private active = false;

  private dirtyMinX = 0;
  private dirtyMinY = 0;
  private dirtyMaxX = 0;
  private dirtyMaxY = 0;
  private hasDirty = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('PooledStrokeBuffer: unable to acquire 2D stroke context');
    }
    this.ctx = ctx;

    this.maskCanvas = document.createElement('canvas');
    const maskCtx = this.maskCanvas.getContext('2d');
    if (!maskCtx) {
      throw new Error('PooledStrokeBuffer: unable to acquire 2D mask context');
    }
    this.maskCtx = maskCtx;
  }

  public get paintRows() {
    return this.hasDirty ? { top: this.dirtyMinY, bottom: this.dirtyMaxY } : undefined;
  }

  public get isActive(): boolean {
    return this.active;
  }

  public get colorLockRegion(): ColorLockRegion | null {
    return this.activeColorLock;
  }

  /**
   * Returns a reusable 1-channel mask buffer sized for `width * height` to avoid GC churn.
   */
  public getReusableMaskArray(width: number, height: number): Uint8Array {
    const total = width * height;
    if (!this.reusableMaskArray || this.reusableMaskArray.length !== total) {
      this.reusableMaskArray = new Uint8Array(total);
    }
    return this.reusableMaskArray;
  }

  private ensureSize(width: number, height: number): void {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.maskCanvas.width = width;
      this.maskCanvas.height = height;
      this.uploadedRegion = null;
      this.maskImageData = null;
      this.hasDirty = false;
    }
  }

  /**
   * Starts a new buffered stroke. Clears only the prior dirty rect and uploads
   * the Color-Lock region mask (if provided) strictly inside its tight bounding box.
   */
  public beginStroke(
    width: number,
    height: number,
    colorLock: ColorLockRegion | null = null
  ): CanvasRenderingContext2D {
    this.ensureSize(width, height);
    this.clearDirtyRect();

    this.activeColorLock = colorLock;
    this.active = true;
    this.hasDirty = false;

    if (colorLock && colorLock.pixelCount > 0) {
      if (this.uploadedRegion !== colorLock) {
        this.uploadedRegion = null;
        this.uploadColorLockMask(colorLock);
        // QA and direct callers may recycle their mask arrays between strokes.
        if (selectedRegions.has(colorLock)) this.uploadedRegion = colorLock;
      }
    }

    return this.ctx;
  }

  private uploadColorLockMask(region: ColorLockRegion): void {
    const { width, height, mask, minX, minY, maxX, maxY } = region;
    this.maskCtx.clearRect(0, 0, width, height);

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw <= 0 || bh <= 0) return;

    if (
      !this.maskImageData ||
      this.maskImageData.width !== bw ||
      this.maskImageData.height !== bh
    ) {
      this.maskImageData = this.maskCtx.createImageData(bw, bh);
    }

    const out = new Uint32Array(this.maskImageData.data.buffer);

    for (let y = 0; y < bh; y++) {
      const srcRow = (minY + y) * width + minX;
      const dstRow = y * bw;
      for (let x = 0; x < bw; x++) {
        out[dstRow + x] = mask[srcRow + x] ? 0xffffffff : 0;
      }
    }

    this.maskCtx.putImageData(this.maskImageData, minX, minY);
  }

  /**
   * Expands the tracked dirty bounding box for a single dab or point.
   */
  public markDirty(x: number, y: number, pad: number): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w <= 0 || h <= 0) return;

    const x0 = Math.max(0, Math.floor(x - pad));
    const y0 = Math.max(0, Math.floor(y - pad));
    const x1 = Math.min(w, Math.ceil(x + pad));
    const y1 = Math.min(h, Math.ceil(y + pad));
    if (x1 <= x0 || y1 <= y0) return;

    if (!this.hasDirty) {
      this.dirtyMinX = x0;
      this.dirtyMinY = y0;
      this.dirtyMaxX = x1;
      this.dirtyMaxY = y1;
      this.hasDirty = true;
    } else {
      if (x0 < this.dirtyMinX) this.dirtyMinX = x0;
      if (y0 < this.dirtyMinY) this.dirtyMinY = y0;
      if (x1 > this.dirtyMaxX) this.dirtyMaxX = x1;
      if (y1 > this.dirtyMaxY) this.dirtyMaxY = y1;
    }
  }

  /**
   * Expands the tracked dirty bounding box for a stroke segment and returns
   * the clamped segment rectangle `{ x, y, w, h }`.
   */
  public markSegmentDirty(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    pad: number
  ): { x: number; y: number; w: number; h: number } | null {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    if (cw <= 0 || ch <= 0) return null;

    const rx0 = Math.max(0, Math.floor(Math.min(x0, x1) - pad));
    const ry0 = Math.max(0, Math.floor(Math.min(y0, y1) - pad));
    const rx1 = Math.min(cw, Math.ceil(Math.max(x0, x1) + pad));
    const ry1 = Math.min(ch, Math.ceil(Math.max(y0, y1) + pad));
    if (rx1 <= rx0 || ry1 <= ry0) return null;

    if (!this.hasDirty) {
      this.dirtyMinX = rx0;
      this.dirtyMinY = ry0;
      this.dirtyMaxX = rx1;
      this.dirtyMaxY = ry1;
      this.hasDirty = true;
    } else {
      if (rx0 < this.dirtyMinX) this.dirtyMinX = rx0;
      if (ry0 < this.dirtyMinY) this.dirtyMinY = ry0;
      if (rx1 > this.dirtyMaxX) this.dirtyMaxX = rx1;
      if (ry1 > this.dirtyMaxY) this.dirtyMaxY = ry1;
    }

    return { x: rx0, y: ry0, w: rx1 - rx0, h: ry1 - ry0 };
  }

  /**
   * Clips a specific rectangle of the stroke buffer against the active Color-Lock mask
   * via GPU-accelerated `destination-in`. Safe to call per segment during live drag!
   */
  public clipRectToMask(x: number, y: number, w: number, h: number): void {
    if (!this.activeColorLock || w <= 0 || h <= 0) return;
    this.ctx.save();
    // Bound destination-in itself so it cannot clear earlier segments.
    this.ctx.beginPath();
    this.ctx.rect(x, y, w, h);
    this.ctx.clip();
    this.ctx.globalCompositeOperation = 'destination-in';
    this.ctx.drawImage(this.maskCanvas, x, y, w, h, x, y, w, h);
    this.ctx.restore();
  }

  /**
   * Clips the entire tracked dirty rect against the active Color-Lock mask.
   */
  public clipActiveStrokeToMask(): void {
    if (!this.activeColorLock || !this.hasDirty) return;
    this.clipRectToMask(
      this.dirtyMinX,
      this.dirtyMinY,
      this.dirtyMaxX - this.dirtyMinX,
      this.dirtyMaxY - this.dirtyMinY
    );
  }

  /**
   * Composites the active stroke buffer onto a live preview overlay canvas without
   * mutating the main `paintCanvas` mid-stroke.
   */
  public renderPreviewTo(
    previewCtx: CanvasRenderingContext2D,
    opacity: number,
    compositeOp: GlobalCompositeOperation = 'source-over'
  ): void {
    previewCtx.clearRect(0, 0, previewCtx.canvas.width, previewCtx.canvas.height);
    if (!this.active || !this.hasDirty) return;

    const rw = this.dirtyMaxX - this.dirtyMinX;
    const rh = this.dirtyMaxY - this.dirtyMinY;
    if (rw <= 0 || rh <= 0) return;

    previewCtx.save();
    previewCtx.globalAlpha = Math.max(0.02, Math.min(1, opacity));
    previewCtx.globalCompositeOperation = compositeOp;
    previewCtx.drawImage(
      this.canvas,
      this.dirtyMinX,
      this.dirtyMinY,
      rw,
      rh,
      this.dirtyMinX,
      this.dirtyMinY,
      rw,
      rh
    );
    previewCtx.restore();
  }

  /**
   * Finalizes the active buffered stroke onto `paintCtx` with uniform stroke opacity
   * and composite operation, then resets the dirty rect for the next stroke.
   */
  public commitTo(
    paintCtx: CanvasRenderingContext2D,
    opacity: number,
    compositeOp: GlobalCompositeOperation = 'source-over'
  ): boolean {
    if (!this.active) return false;
    if (!this.hasDirty) {
      this.cancelStroke();
      return false;
    }

    if (this.activeColorLock) {
      this.clipActiveStrokeToMask();
    }

    const rw = this.dirtyMaxX - this.dirtyMinX;
    const rh = this.dirtyMaxY - this.dirtyMinY;
    if (rw > 0 && rh > 0) {
      paintCtx.save();
      paintCtx.globalAlpha = Math.max(0.02, Math.min(1, opacity));
      paintCtx.globalCompositeOperation = compositeOp;
      paintCtx.drawImage(
        this.canvas,
        this.dirtyMinX,
        this.dirtyMinY,
        rw,
        rh,
        this.dirtyMinX,
        this.dirtyMinY,
        rw,
        rh
      );
      paintCtx.restore();
    }

    this.cancelStroke();
    return true;
  }

  /**
   * Discards the current buffered stroke and clears its dirty rectangle.
   */
  public cancelStroke(): void {
    this.clearDirtyRect();
    this.activeColorLock = null;
    this.active = false;
  }

  private clearDirtyRect(): void {
    if (!this.hasDirty) {
      if (this.canvas.width > 0 && this.canvas.height > 0) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
      return;
    }
    const rw = this.dirtyMaxX - this.dirtyMinX;
    const rh = this.dirtyMaxY - this.dirtyMinY;
    if (rw > 0 && rh > 0) {
      this.ctx.clearRect(this.dirtyMinX, this.dirtyMinY, rw, rh);
    }
    this.hasDirty = false;
  }

  /**
   * Releases backing canvas memory if the studio unmounts.
   */
  public dispose(): void {
    this.cancelStroke();
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.uploadedRegion = null;
    this.maskCanvas.width = 0;
    this.maskCanvas.height = 0;
    this.maskImageData = null;
    this.reusableMaskArray = null;
  }
}

let sharedStrokeBuffer: PooledStrokeBuffer | null = null;

/**
 * Returns the singleton pooled offscreen stroke buffer shared across the studio.
 */
export function getPooledStrokeBuffer(): PooledStrokeBuffer {
  if (!sharedStrokeBuffer) {
    sharedStrokeBuffer = new PooledStrokeBuffer();
  }
  return sharedStrokeBuffer;
}

// A single open pixel can also be a real passage. Only bridge straight
// hairline breaks by explicit choice. Never edit the line-art canvas or
// chain inferred barriers into a wider closure.
export function bridgeHairlines(cache: LineArtBarrierCache): LineArtBarrierCache {
  const {width, height, barrier} = cache;
  const closed = barrier.slice();
  const edgeInk = cache.edgeInk.slice();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (barrier[i]) continue;
      const vertical = y >= 2 && y+2 < height && barrier[i-width] && barrier[i+width] &&
        barrier[i-2*width] && barrier[i+2*width];
      const horizontal = x >= 2 && x+2 < width && barrier[i-1] && barrier[i+1] &&
        barrier[i-2] && barrier[i+2];
      if (vertical || horizontal) closed[i] = edgeInk[i] = 1;
    }
  }
  return {width, height, barrier: closed, edgeInk};
}

// Retain only the most recent region per line layer. Never seed from fringe ink.
const selectedRegions = new WeakSet<ColorLockRegion>();
const lastRegion = new WeakMap<LineArtBarrierCache, ColorLockRegion>();
export function selectRegion(cache: LineArtBarrierCache | null, x: number, y: number) {
  if (!cache || !(x >= 0 && x < cache.width && y >= 0 && y < cache.height)) return null;
  const prior = lastRegion.get(cache);
  if (prior?.mask[Math.floor(y) * cache.width + Math.floor(x)] === 1) return prior;
  const next = computeColorLockRegionMask(cache, x, y);
  if (next) {
    selectedRegions.add(next);
    lastRegion.set(cache, next);
  }
  return next;
}
