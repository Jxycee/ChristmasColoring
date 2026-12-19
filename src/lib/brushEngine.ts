import type { PaintFrame } from './paintHistory';
import { MaterialStroke, sweptMedia } from './materialStroke';
import { OilStroke } from './oilStroke';
import { depositInk, PenStroke } from './penInk';
import type { BrushSettings } from '../types';
import { isLightFxBrush, renderLightFxSegment } from './fxBrushes';
import { isSpecialtyBrush, renderSpecialtyBrushSegment } from './specialtyBrushes';
import {
  isExtraBrush,
  renderExtraBrushSegment,
  type ExtraBrushState,
} from './brushPackExtra';
import {
  isWave2Brush,
  renderWave2BrushSegment,
  type Wave2BrushState,
} from './brushPackWave2';
import {
  isWave3Brush,
  renderWave3BrushSegment,
  createWave3BrushState,
  resetWave3BrushState,
  type Wave3BrushState,
} from './brushPackWave3';
import {
  isWave4Brush,
  renderWave4BrushSegment,
  createWave4BrushState,
  resetWave4BrushState,
  type Wave4BrushState,
} from './brushPackWave4';
import {
  PooledStrokeBuffer,
  shouldUseStrokeBuffer,
  shouldBufferStroke,
  getStrokeCompositeOp,
  getPooledStrokeBuffer,
  buildLineArtBarrierMask,
  computeColorLockRegionMask,
  type LineArtBarrierCache,
  type ColorLockRegion,
} from './brushStrokeBuffer';

export {
  PooledStrokeBuffer,
  shouldUseStrokeBuffer,
  shouldBufferStroke,
  getStrokeCompositeOp,
  getPooledStrokeBuffer,
  buildLineArtBarrierMask,
  computeColorLockRegionMask,
  type LineArtBarrierCache,
  type ColorLockRegion,
};

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  tiltX: number;
  tiltY: number;
  pointerType: string;
  /** Optional event timestamp (ms) for accurate finger-first velocity tapering */
  timestamp?: number;
}

export interface BrushEngineState {
  /** Floating-point unpremultiplied pigment buffer used by the Wet Color Blender */
  blendR: Float32Array;
  blendG: Float32Array;
  blendB: Float32Array;
  blendA: Float32Array;
  blendMask?: Uint8Array;
  blendRadius: number;
  blendDiam: number;
  blendInitialized: boolean;
  /** Oil brush mixed RGB state picked up from canvas */
  oilR: number;
  oilG: number;
  oilB: number;
  oilInitialized: boolean;
  material?: MaterialStroke;
  oil?: OilStroke;
  pen?: PenStroke;
  /** Accurate stroke-distance accumulator for Specialty & Light FX stamps */
  pencilNext: number;
  fxDistCarry: number;
  fxStampIndex: number;
  fxHasStamped: boolean;
  fxSeed: number;
  /** Finger-first velocity taper & arc-length state (zero effect on real Apple Pencil pressure) */
  lastTimestamp: number;
  smoothedVelocity: number;
  strokeArcLength: number;
  lastEffectivePressure: number;
  extraState: ExtraBrushState;
  wave2State: Wave2BrushState;
  wave3State: Wave3BrushState;
  wave4State: Wave4BrushState;
}

export function createBrushEngineState(): BrushEngineState {
  return {
    blendR: new Float32Array(0),
    blendG: new Float32Array(0),
    blendB: new Float32Array(0),
    blendA: new Float32Array(0),
    blendRadius: 0,
    blendDiam: 0,
    blendInitialized: false,
    oilR: 0,
    oilG: 0,
    oilB: 0,
    oilInitialized: false,
    pencilNext: 0,
    fxDistCarry: 0,
    fxStampIndex: 0,
    fxHasStamped: false,
    fxSeed: Math.random() * 10000,
    lastTimestamp: 0,
    smoothedVelocity: 0.45,
    strokeArcLength: 0,
    lastEffectivePressure: 0.72,
    extraState: { distCarry: 0, stampIndex: 0, hasStamped: false, seed: Math.random() * 10000, smoothAngle: 0, angleInit: false },
    wave2State: { distCarry: 0, stampIndex: 0, hasStamped: false, seed: Math.random() * 10000, smoothAngle: 0, angleInit: false },
    wave3State: createWave3BrushState(),
    wave4State: createWave4BrushState(),
  };
}

export function resetBrushStrokeState(state: BrushEngineState): void {
  state.blendInitialized = false;
  state.blendMask = undefined;
  state.oilInitialized = false;
  state.material = undefined;
  state.oil = undefined;
  state.pen = undefined;
  state.pencilNext = 0;
  state.fxDistCarry = 0;
  state.fxStampIndex = 0;
  state.fxHasStamped = false;
  state.fxSeed = Math.random() * 10000;
  state.lastTimestamp = 0;
  state.smoothedVelocity = 0.45;
  state.strokeArcLength = 0;
  state.lastEffectivePressure = 0.72;
  state.extraState = { distCarry: 0, stampIndex: 0, hasStamped: false, seed: Math.random() * 10000, smoothAngle: 0, angleInit: false };
  state.wave2State = { distCarry: 0, stampIndex: 0, hasStamped: false, seed: Math.random() * 10000, smoothAngle: 0, angleInit: false };
  resetWave3BrushState(state.wave3State);
  resetWave4BrushState(state.wave4State);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Deterministic lightweight paper-grain hash for realistic colored pencil & crayon tooth.
 */
function paperGrain(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Computes effective Apple Pencil / touch pressure in [0.08, 1.0].
 */
function resolvePressure(p: StrokePoint, enabled: boolean): number {
  if (!enabled) return 0.78;
  if (p.pointerType === 'pen') {
    return Math.max(0.08, Math.min(1, p.pressure > 0 ? p.pressure : 0.5));
  }
  // Touch / mouse fallback with comfortable default pressure
  const raw = p.pressure > 0 && p.pressure !== 0.5 ? p.pressure : 0.72;
  return Math.max(0.15, Math.min(1, raw));
}

/**
 * Finger-first velocity taper: when drawing with a finger or mouse (where PointerEvent
 * reports a flat `pressure === 0.5`), modulates pressure organically from stroke speed
 * and entry arc length so casual swipes feel expressive and tapered without touching
 * real Apple Pencil hardware pressure curves.
 */
function applyFingerVelocityTaper(
  from: StrokePoint,
  to: StrokePoint,
  dist: number,
  enabled: boolean,
  state: BrushEngineState
): { effFrom: StrokePoint; effTo: StrokePoint } {
  const isFlatTouchOrMouse =
    enabled &&
    to.pointerType !== 'pen' &&
    (to.pressure === 0.5 || to.pressure <= 0);

  if (!isFlatTouchOrMouse) {
    state.strokeArcLength += dist;
    if (to.timestamp !== undefined) state.lastTimestamp = to.timestamp;
    return { effFrom: from, effTo: to };
  }

  const prevPressure = state.strokeArcLength === 0 ? 0.58 : state.lastEffectivePressure;

  // Estimate frame delta cleanly whether or not caller passes PointerEvent.timeStamp
  let dtMs = 16;
  if (to.timestamp !== undefined && from.timestamp !== undefined && to.timestamp > from.timestamp) {
    dtMs = Math.max(4, Math.min(80, to.timestamp - from.timestamp));
  } else if (to.timestamp !== undefined && state.lastTimestamp > 0 && to.timestamp > state.lastTimestamp) {
    dtMs = Math.max(4, Math.min(80, to.timestamp - state.lastTimestamp));
  }
  if (to.timestamp !== undefined) {
    state.lastTimestamp = to.timestamp;
  }

  const instantVelocity = dist / dtMs; // px per ms
  state.smoothedVelocity = state.smoothedVelocity * 0.68 + instantVelocity * 0.32;
  state.strokeArcLength += dist;

  // Slow careful strokes (~0.25 px/ms) => fuller 0.86; brisk flicks (~2.2 px/ms) => tapered 0.38
  const speedNorm = Math.max(0, Math.min(1, (state.smoothedVelocity - 0.3) / 1.9));
  const speedPressure = 0.86 - speedNorm * 0.48;

  // Gentle organic entry ramp over first 14px of stroke so taps/starts never look blunt
  const entryRamp = Math.min(1, 0.64 + (state.strokeArcLength / 14) * 0.36);
  const nextPressure = Math.max(0.24, Math.min(0.92, speedPressure * entryRamp));
  state.lastEffectivePressure = nextPressure;

  return {
    effFrom: { ...from, pressure: prevPressure },
    effTo: { ...to, pressure: nextPressure },
  };
}

/**
 * Draws a physically modeled stroke segment between `from` and `to` on the paint canvas.
 */
export function renderBrushSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  settings: BrushSettings,
  state: BrushEngineState
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const baseRadius = Math.max(0.8, settings.size / 2);

  // Blender / Smudge tool uses pixel-buffer sampling directly on paint canvas
  if (settings.type === 'blender') {
    renderBlenderSegment(ctx, from, to, settings, state);
    return;
  }

  // Apply finger-first velocity taper (no-op for Apple Pencil hardware pressure)
  const { effFrom, effTo } = applyFingerVelocityTaper(
    from,
    to,
    dist,
    settings.pressureSensitivity,
    state
  );

  // Specialty material, nature, cozy texture & whimsical accent brushes (18 brushes)
  if (isSpecialtyBrush(settings.type)) {
    renderSpecialtyBrushSegment(
      ctx,
      effFrom,
      effTo,
      settings,
      hexToRgb(settings.color),
      resolvePressure,
      state
    );
    return;
  }

  // Wave 1 High-Craft Procedural Brush Pack (20 brushes)
  if (isExtraBrush(settings.type)) {
    renderExtraBrushSegment(
      ctx,
      effFrom,
      effTo,
      settings.type,
      settings.size,
      settings.opacity,
      settings.flow,
      settings.color,
      settings.pressureSensitivity,
      state.extraState,
      settings.styles?.airbrush === 1
    );
    return;
  }

  // Wave 2 High-Craft Procedural Brush Pack (16 brushes)
  if (isWave2Brush(settings.type)) {
    renderWave2BrushSegment(
      ctx,
      effFrom,
      effTo,
      settings.type,
      settings.size,
      settings.opacity,
      settings.flow,
      settings.color,
      settings.pressureSensitivity,
      state.wave2State
    );
    return;
  }

  if (isWave3Brush(settings.type)) {
    renderWave3BrushSegment(ctx, effFrom, effTo, settings, state.wave3State);
    return;
  }

  if (isWave4Brush(settings.type)) {
    renderWave4BrushSegment(ctx, effFrom, effTo, settings, state.wave4State);
    return;
  }

  // Static Light FX fallback (used for brush preview rendering or static baking)
  if (isLightFxBrush(settings.type)) {
    renderLightFxSegment(
      ctx,
      effFrom,
      effTo,
      settings,
      hexToRgb(settings.color),
      resolvePressure,
      state
    );
    return;
  }

  // Spacing tuned per brush medium for smooth 120Hz Apple Pencil rendering
  const spacingRatio =
    settings.type === 'pen' || settings.type === 'gelpen'
      ? 0.16
      : settings.type === 'marker'
      ? 0.16
      : settings.type === 'oil'
      ? 0.2
      : settings.type === 'watercolor'
      ? 0.26
      : settings.type === 'pastel'
      ? 0.28
      : settings.type === 'eraser'
      ? 0.16
      : 0.24;

  const stepSize = Math.max(0.75, baseRadius * spacingRatio);
  const steps = Math.max(1, Math.ceil(dist / stepSize));
  const rgb = hexToRgb(settings.color);

  if (settings.type === 'oil' && !state.oilInitialized) {
    state.oilR = rgb.r;
    state.oilG = rgb.g;
    state.oilB = rgb.b;
    try {
      const sx = Math.max(0, Math.min(ctx.canvas.width - 1, Math.round(effFrom.x)));
      const sy = Math.max(0, Math.min(ctx.canvas.height - 1, Math.round(effFrom.y)));
      const under = ctx.getImageData(sx, sy, 1, 1).data;
      if (under[3] > 20) {
        const pickup = 0.22 * (1 - settings.flow * 0.35);
        state.oilR = rgb.r * (1 - pickup) + under[0] * pickup;
        state.oilG = rgb.g * (1 - pickup) + under[1] * pickup;
        state.oilB = rgb.b * (1 - pickup) + under[2] * pickup;
      }
    } catch {
      // Ignore tainted canvas
    }
    state.oilInitialized = true;
  }

  ctx.save();

  const pStart = resolvePressure(effFrom, settings.pressureSensitivity);
  const pEnd = resolvePressure(effTo, settings.pressureSensitivity);

  // Page-space spacing survives coalescing and zoom. A tap deposits once.
  const spaced = settings.type === 'pencil' && settings.spacedPencil;
  const start = state.pencilNext;
  const last = spaced ? Math.floor((dist - start) / stepSize) : steps;
  if (spaced) state.pencilNext = start + (last + 1) * stepSize - dist;
  for (let i = 0; i <= last; i++) {
    const t = spaced ? (dist ? (start + i * stepSize) / dist : 1) : i / steps;
    const x = effFrom.x + dx * t;
    const y = effFrom.y + dy * t;
    const pressure = pStart + (pEnd - pStart) * t;
    const tiltMag = Math.min(1, Math.hypot(effTo.tiltX || 0, effTo.tiltY || 0) / 65);
    const tiltAngle = Math.atan2(effTo.tiltY || 0.2, effTo.tiltX || 0.8);

    const radius = Math.max(0.8, baseRadius * (0.35 + pressure * 0.75));
    const alphaBase = Math.max(0.02, settings.opacity * settings.flow);

    switch (settings.type) {
      case 'eraser': {
        ctx.globalCompositeOperation = 'destination-out';
        const grad = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius);
        grad.addColorStop(0, `rgba(0,0,0,${Math.min(1, settings.opacity * (0.5 + pressure * 0.5))})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'pen': {
        // Crisp tapered ink nib
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${Math.min(1, settings.opacity * (0.75 + pressure * 0.25))})`;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.6, baseRadius * (0.25 + pressure * 0.85)), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'marker': {
        // Alcohol marker: silky continuous chisel stroke with soft feathered edges (zero coin-stacking)
        ctx.globalCompositeOperation = 'source-over';
        const rx = radius * (1.08 + tiltMag * 0.38);
        const ry = radius * (0.62 + (1 - tiltMag) * 0.2);
        // Even mode puts an opaque core in the pooled surface. Apply flow and
        // opacity only once at preview/commit so retracing does not leave seams.
        const passAlpha = settings.evenMarker ? 1 : Math.min(0.32, alphaBase * 0.16 * (0.7 + pressure * 0.4));
        const flowAngle = dist > 0.6 ? Math.atan2(dy, dx) : tiltAngle;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(flowAngle + 0.35);
        const grad = ctx.createRadialGradient(0, 0, rx * 0.35, 0, 0, rx);
        grad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${passAlpha})`);
        grad.addColorStop(0.78, `rgba(${rgb.r},${rgb.g},${rgb.b},${settings.evenMarker ? 0.14 : (passAlpha * 0.72).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'pencil': {
        // Colored pencil: pressure-sensitive dry waxy stipple grain across paper tooth
        ctx.globalCompositeOperation = 'source-over';
        const grains = Math.max(8, Math.round(radius * (spaced ? 4.6 : 2.4) * (0.4 + pressure * 0.8)));
        const spread = radius * (1 + tiltMag * 0.65);
        const dotAlpha = Math.min(0.65, alphaBase * (0.22 + pressure * 0.55));
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${dotAlpha})`;
        for (let g = 0; g < grains; g++) {
          const ang = paperGrain(x + g * 3.1, y - g * 1.7) * Math.PI * 2;
          const rad = Math.sqrt(paperGrain(y + g * 2.3, x + g * 4.7)) * spread;
          const gx = x + Math.cos(ang) * rad;
          const gy = y + Math.sin(ang) * rad;
          const tooth = paperGrain(Math.floor(gx * 0.7), Math.floor(gy * 0.7));
          if (tooth < 0.35 + pressure * 0.58) {
            const dotR = 0.6 + tooth * 0.9;
            ctx.fillRect(gx, gy, dotR, dotR);
          }
        }
        break;
      }

      case 'crayon': {
        // Chunky wax crayon: dense speckled organic flecks
        ctx.globalCompositeOperation = 'source-over';
        const flecks = Math.max(14, Math.round(radius * 3.2));
        const dotAlpha = Math.min(0.75, alphaBase * (0.35 + pressure * 0.45));
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${dotAlpha})`;
        for (let f = 0; f < flecks; f++) {
          const ang = paperGrain(x * 0.9 + f * 5.1, y * 1.1 + f * 2.9) * Math.PI * 2;
          const rad = Math.sqrt(paperGrain(x + f * 1.3, y + f * 7.1)) * radius * 1.08;
          const fx = x + Math.cos(ang) * rad;
          const fy = y + Math.sin(ang) * rad;
          const tooth = paperGrain(Math.floor(fx * 0.45), Math.floor(fy * 0.45));
          if (tooth < 0.42 + pressure * 0.45) {
            const sz = 1.2 + tooth * 2.2;
            ctx.fillRect(fx, fy, sz, sz);
          }
        }
        break;
      }

      case 'oil': {
        // Thick oil paint: samples underlying pigment subtly and paints directional bristle streaks
        ctx.globalCompositeOperation = 'source-over';
        if (i % 4 === 0) {
          // Gradually replenish brush with selected color (zero per-dab GPU readback!)
          state.oilR = state.oilR * 0.92 + rgb.r * 0.08;
          state.oilG = state.oilG * 0.92 + rgb.g * 0.08;
          state.oilB = state.oilB * 0.92 + rgb.b * 0.08;
        }

        const strokeAngle = dist > 0.5 ? Math.atan2(dy, dx) : tiltAngle;
        const bristles = Math.max(5, Math.round(radius * 0.6));
        const rMixed = Math.round(state.oilR);
        const gMixed = Math.round(state.oilG);
        const bMixed = Math.round(state.oilB);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(strokeAngle);
        for (let b = 0; b < bristles; b++) {
          const frac = bristles === 1 ? 0 : (b / (bristles - 1) - 0.5) * 2;
          const jitter = (paperGrain(b * 3.7, x * 0.1) - 0.5) * 2.5;
          const by = frac * radius * 0.82 + jitter;
          const br = Math.max(1.2, (radius / bristles) * 1.45 * (0.7 + pressure * 0.4));
          const shadeOffset = (b % 2 === 0 ? 7 : -7);
          const brR = Math.max(0, Math.min(255, rMixed + shadeOffset));
          const brG = Math.max(0, Math.min(255, gMixed + shadeOffset));
          const brB = Math.max(0, Math.min(255, bMixed + shadeOffset));
          ctx.fillStyle = `rgba(${brR},${brG},${brB},${Math.min(0.85, alphaBase * 0.55)})`;
          ctx.beginPath();
          ctx.ellipse(0, by, br * 1.4, br * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        break;
      }

      case 'watercolor': {
        // Feathered wet watercolor wash with soft pooling outer ring
        ctx.globalCompositeOperation = 'source-over';
        const washAlpha = Math.min(0.18, alphaBase * 0.22 * (0.55 + pressure * 0.55));
        const grad = ctx.createRadialGradient(x, y, radius * 0.08, x, y, radius * 1.15);
        grad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${washAlpha * 0.72})`);
        grad.addColorStop(0.75, `rgba(${rgb.r},${rgb.g},${rgb.b},${washAlpha})`);
        grad.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.15, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'pastel': {
        // Soft chalk pastel cloud with velvety scatter
        ctx.globalCompositeOperation = 'source-over';
        const puffs = Math.max(10, Math.round(radius * 1.8));
        const puffAlpha = Math.min(0.32, alphaBase * 0.28 * (0.45 + pressure * 0.65));
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${puffAlpha})`;
        for (let k = 0; k < puffs; k++) {
          const ang = paperGrain(x + k * 4.3, y + k * 2.1) * Math.PI * 2;
          const rDist = Math.pow(paperGrain(y + k * 3.9, x - k * 1.9), 0.75) * radius * 1.1;
          const px = x + Math.cos(ang) * rDist;
          const py = y + Math.sin(ang) * rDist;
          const sz = 1.4 + paperGrain(px, py) * 2.4;
          ctx.beginPath();
          ctx.arc(px, py, sz, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'gelpen': {
        // Creamy, high-opacity highlight gel pen (sits brightly on top of markers/oils for glossy shine marks)
        ctx.globalCompositeOperation = 'source-over';
        const gelR = Math.max(0.9, baseRadius * (0.38 + pressure * 0.68));
        const gelAlpha = Math.min(1, settings.opacity * (0.9 + pressure * 0.1));
        const grad = ctx.createRadialGradient(x, y, gelR * 0.65, x, y, gelR * 1.05);
        grad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${gelAlpha})`);
        grad.addColorStop(0.84, `rgba(${rgb.r},${rgb.g},${rgb.b},${gelAlpha * 0.96})`);
        grad.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, gelR * 1.05, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      default:
        break;
    }
  }

  ctx.restore();
}

/**
 * Convenience helper for rendering a stroke segment into the shared `PooledStrokeBuffer`.
 *
 * - For translucent glazing brushes, deposits into the buffer at full stroke opacity (`1`)
 *   so overlapping dabs never form darker "sausage" bands; the caller applies `settings.opacity`
 *   once when previewing or committing the stroke buffer.
 * - For `eraser` under Stay-in-Lines, deposits opaque black into the buffer so `commitTo`
 *   can erase cleanly with `destination-out` strictly inside the locked region.
 * - Immediately clips the segment's dirty rect against the active Color-Lock mask (if any)
 *   for real-time 60fps Stay-in-Lines preview.
 */
export function renderBufferedBrushSegment(
  buffer: PooledStrokeBuffer,
  from: StrokePoint,
  to: StrokePoint,
  settings: BrushSettings,
  state: BrushEngineState,
  paint?: CanvasRenderingContext2D,
  previous?: PaintFrame
): void {
  if (!buffer.isActive) return;

  const isGlaze = shouldUseStrokeBuffer(settings.type);
  const depositSettings: BrushSettings =
    settings.type === 'eraser'
      ? { ...settings, type: 'pen', color: '#000000', opacity: 1 }
      : isGlaze
      ? { ...settings, opacity: 1 }
      : settings;

  if (sweptMedia.has(settings.type)) {
    const { effFrom, effTo } = applyFingerVelocityTaper(
      from, to, Math.hypot(to.x - from.x, to.y - from.y), settings.pressureSensitivity, state
    );
    state.material ??= new MaterialStroke(from, previous);
    state.material.draw(
      buffer.ctx,
      { ...effFrom, pressure: resolvePressure(effFrom, settings.pressureSensitivity) },
      { ...effTo, pressure: resolvePressure(effTo, settings.pressureSensitivity) },
      settings, buffer.colorLockRegion?.mask
    );
  } else if (settings.type === 'oil') {
    const { effFrom, effTo } = applyFingerVelocityTaper(
      from, to, Math.hypot(to.x - from.x, to.y - from.y), settings.pressureSensitivity, state
    );
    state.oil ??= new OilStroke(paint?.getImageData(0, 0, paint.canvas.width, paint.canvas.height));
    state.oil.draw(
      buffer.ctx,
      { ...effFrom, pressure: resolvePressure(effFrom, settings.pressureSensitivity) },
      { ...effTo, pressure: resolvePressure(effTo, settings.pressureSensitivity) },
      settings,
      buffer.colorLockRegion?.mask
    );
  } else if (settings.type === 'pen') {
    const { effFrom, effTo } = applyFingerVelocityTaper(
      from, to, Math.hypot(to.x - from.x, to.y - from.y), settings.pressureSensitivity, state
    );
    const { r, g, b } = hexToRgb(settings.color);
    depositInk(
      buffer.ctx,
      { ...effFrom, pressure: resolvePressure(effFrom, settings.pressureSensitivity) },
      { ...effTo, pressure: resolvePressure(effTo, settings.pressureSensitivity) },
      settings,
      (state.pen ??= new PenStroke(from)),
      (r << 16) | (g << 8) | b,
    );
  } else {
    // Locked erasing keeps its original round mask regardless of selected nib.
    renderBrushSegment(buffer.ctx, from, to, depositSettings, state);
  }

  // Generous pad covers tilted chisel markers, scatter brushes, and watercolor blooms
  const pad = Math.max(12, settings.size * 1.35 + 8);
  const segRect = buffer.markSegmentDirty(from.x, from.y, to.x, to.y, pad);
  if (segRect && buffer.colorLockRegion) {
    buffer.clipRectToMask(segRect.x, segRect.y, segRect.w, segRect.h);
  }
}

let blendFalloff = new Float64Array(0);

/**
 * True floating-point alpha-weighted Wet Color Blender / Smudge engine.
 * Gently carries and melts neighboring pigments into one another like alcohol markers or oil paints.
 * Unpainted transparent pixels have zero RGB weight so strokes NEVER darken or turn black.
 */
function renderBlenderSegment(
  ctx: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  settings: BrushSettings,
  state: BrushEngineState
): void {
  const canvasW = ctx.canvas.width;
  const canvasH = ctx.canvas.height;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);

  const pStart = resolvePressure(from, settings.pressureSensitivity);
  const pEnd = resolvePressure(to, settings.pressureSensitivity);

  // Lock buffer radius at stroke start so Apple Pencil pressure changes never wipe the carried pigment buffer
  if (!state.blendInitialized || state.blendRadius < 4) {
    const r = Math.max(5, Math.min(46, Math.round(settings.size / 2)));
    const diam = r * 2 + 1;
    const total = diam * diam;
    state.blendRadius = r;
    state.blendDiam = diam;
    if (state.blendR.length !== total) {
      state.blendR = new Float32Array(total);
      state.blendG = new Float32Array(total);
      state.blendB = new Float32Array(total);
      state.blendA = new Float32Array(total);
    }
  }

  const r = state.blendRadius;
  const diam = state.blendDiam;
  const rSq = r * r;
  // Integer squared distances repeat across every stamp of the same size.
  if (blendFalloff.length !== rSq + 1) {
    blendFalloff = new Float64Array(rSq + 1);
    for (let i = 0; i <= rSq; i++) blendFalloff[i] = Math.pow(1 - Math.sqrt(i) / r, 1.35);
  }
  const bR = state.blendR;
  const bG = state.blendG;
  const bB = state.blendB;
  const bA = state.blendA;

  /** Reads a circular patch centered at (cx, cy) into the floating-point tip buffer on stroke start */
  const initializeTipAt = (cx: number, cy: number) => {
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const x0 = Math.max(0, icx - r);
    const y0 = Math.max(0, icy - r);
    const x1 = Math.min(canvasW - 1, icx + r);
    const y1 = Math.min(canvasH - 1, icy + r);
    bA.fill(0);
    if (x1 < x0 || y1 < y0) {
      state.blendInitialized = true;
      return;
    }

    const patchW = x1 - x0 + 1;
    const patchH = y1 - y0 + 1;
    const imgData = ctx.getImageData(x0, y0, patchW, patchH);
    const data = imgData.data;

    for (let py = 0; py < patchH; py++) {
      const oy = y0 + py - (icy - r);
      const dyc = y0 + py - icy;
      for (let px = 0; px < patchW; px++) {
        if (state.blendMask && !state.blendMask[(y0 + py) * canvasW + x0 + px]) continue;
        const ox = x0 + px - (icx - r);
        const dxc = x0 + px - icx;
        if (dxc * dxc + dyc * dyc > rSq) continue;
        const pOff = (py * patchW + px) * 4;
        const a = data[pOff + 3] / 255;
        const bIdx = oy * diam + ox;
        if (a > 0.004) {
          bR[bIdx] = data[pOff];
          bG[bIdx] = data[pOff + 1];
          bB[bIdx] = data[pOff + 2];
          bA[bIdx] = a;
        }
      }
    }
    state.blendInitialized = true;
  };

  if (!state.blendInitialized) {
    initializeTipAt(from.x, from.y);
    if (dist < 0.25) return;
  }

  const strength = Math.max(0.15, Math.min(0.92, settings.blendStrength));
  const carry = Math.min(0.92, 0.52 + strength * 0.38);
  const stepSize = Math.max(2, r * 0.28);
  const steps = Math.max(1, Math.ceil(dist / stepSize));

  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const cx = Math.round(from.x + dx * t);
    const cy = Math.round(from.y + dy * t);
    const pressure = pStart + (pEnd - pStart) * t;

    const x0 = Math.max(0, cx - r);
    const y0 = Math.max(0, cy - r);
    const x1 = Math.min(canvasW - 1, cx + r);
    const y1 = Math.min(canvasH - 1, cy + r);
    if (x1 < x0 || y1 < y0) continue;

    const patchW = x1 - x0 + 1;
    const patchH = y1 - y0 + 1;
    const imgData = ctx.getImageData(x0, y0, patchW, patchH);
    const data = imgData.data;

    // 1. Compute alpha-weighted mean pigment of the current footprint + carried tip for smooth alcohol-marker melting
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let sumW = 0;
    for (let py = 0; py < patchH; py++) {
      const oy = y0 + py - (cy - r);
      const dyc = y0 + py - cy;
      for (let px = 0; px < patchW; px++) {
        if (state.blendMask && !state.blendMask[(y0 + py) * canvasW + x0 + px]) continue;
        const ox = x0 + px - (cx - r);
        const dxc = x0 + px - cx;
        if (dxc * dxc + dyc * dyc > rSq) continue;
        const pOff = (py * patchW + px) * 4;
        const da = data[pOff + 3] / 255;
        if (da > 0.004) {
          sumR += data[pOff] * da;
          sumG += data[pOff + 1] * da;
          sumB += data[pOff + 2] * da;
          sumW += da;
        }
        const bIdx = oy * diam + ox;
        const ta = bA[bIdx];
        if (ta > 0.004) {
          sumR += bR[bIdx] * ta;
          sumG += bG[bIdx] * ta;
          sumB += bB[bIdx] * ta;
          sumW += ta;
        }
      }
    }

    // Neither tip nor paper contains depositable pigment.
    if (!sumW) continue;
    const hasMean = sumW > 0.01;
    const meanR = hasMean ? sumR / sumW : 252;
    const meanG = hasMean ? sumG / sumW : 251;
    const meanB = hasMean ? sumB / sumW : 248;

    const depositScale = Math.min(0.72, strength * 0.62 * (0.55 + pressure * 0.45));
    const softenMix = 0.24; // Softly melts neighboring colors into one another

    // 2. Deposit & pick up pigment with strict alpha-weighted RGB mixing (zero transparent-black contamination!)
    for (let py = 0; py < patchH; py++) {
      const oy = y0 + py - (cy - r);
      const dyc = y0 + py - cy;
      for (let px = 0; px < patchW; px++) {
        if (state.blendMask && !state.blendMask[(y0 + py) * canvasW + x0 + px]) continue;
        const ox = x0 + px - (cx - r);
        const dxc = x0 + px - cx;
        const dSq = dxc * dxc + dyc * dyc;
        if (dSq > rSq) continue;

        const falloff = blendFalloff[dSq];
        const w = falloff * depositScale;
        if (w <= 0.001) continue;

        const pOff = (py * patchW + px) * 4;
        const dstR = data[pOff];
        const dstG = data[pOff + 1];
        const dstB = data[pOff + 2];
        const dstA = data[pOff + 3] / 255;

        const bIdx = oy * diam + ox;
        const tipA = bA[bIdx];
        // Blend tip pixel slightly with neighborhood mean for silky marker transitions
        const tipR = tipA > 0.004 ? bR[bIdx] * (1 - softenMix) + meanR * softenMix : meanR;
        const tipG = tipA > 0.004 ? bG[bIdx] * (1 - softenMix) + meanG * softenMix : meanG;
        const tipB = tipA > 0.004 ? bB[bIdx] * (1 - softenMix) + meanB * softenMix : meanB;

        if (dstA > 0.004 || tipA > 0.004) {
          const wDst = dstA * (1 - w);
          const wTip = tipA * w;
          const outA = wDst + wTip;

          if (outA > 0.004) {
            const invOutA = 1 / outA;
            const outR = (dstR * wDst + tipR * wTip) * invOutA;
            const outG = (dstG * wDst + tipG * wTip) * invOutA;
            const outB = (dstB * wDst + tipB * wTip) * invOutA;

            data[pOff] = Math.max(0, Math.min(255, Math.round(outR)));
            data[pOff + 1] = Math.max(0, Math.min(255, Math.round(outG)));
            data[pOff + 2] = Math.max(0, Math.min(255, Math.round(outB)));
            data[pOff + 3] = Math.max(0, Math.min(255, Math.round(outA * 255)));
          } else {
            data[pOff + 3] = 0;
          }

          // Update carried brush tip toward newly encountered canvas pigment
          const twTip = tipA * carry;
          const twDst = dstA * (1 - carry);
          const nextTipA = twTip + twDst;
          if (nextTipA > 0.004) {
            const invNextA = 1 / nextTipA;
            bR[bIdx] = (tipR * twTip + dstR * twDst) * invNextA;
            bG[bIdx] = (tipG * twTip + dstG * twDst) * invNextA;
            bB[bIdx] = (tipB * twTip + dstB * twDst) * invNextA;
            bA[bIdx] = nextTipA;
          } else {
            bA[bIdx] = 0;
          }
        }
      }
    }

    ctx.putImageData(imgData, x0, y0);
  }
}

/**
 * Fast scanline flood-fill that stops cleanly at dark ink line art boundaries AND different paint hues.
 */
export function floodFillRegion(
  paintCanvas: HTMLCanvasElement,
  region: import('./brushStrokeBuffer').ColorLockRegion,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 36
): boolean {
  const w = paintCanvas.width;
  const h = paintCanvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return false;

  const paintCtx = paintCanvas.getContext('2d', { willReadFrequently: true });
  if (!paintCtx || !region || region.width !== w || region.height !== h) return false;
  const paintData = paintCtx.getImageData(0, 0, w, h);
  const p = paintData.data;
  const startOffset = (sy * w + sx) * 4;
  if (region.mask[sy * w + sx] !== 1) return false;

  const targetR = p[startOffset];
  const targetG = p[startOffset + 1];
  const targetB = p[startOffset + 2];
  const targetA = p[startOffset + 3];

  const fill = hexToRgb(fillHex);
  if (
    targetA > 240 &&
    Math.abs(targetR - fill.r) < 5 &&
    Math.abs(targetG - fill.g) < 5 &&
    Math.abs(targetB - fill.b) < 5
  ) {
    return false;
  }

  const visited = new Uint8Array(w * h);
  const startIsTranslucentWash = targetA < 175;
  const matches = (idx: number): boolean => {
    if (visited[idx]) return false;
    const o = idx * 4;
    if (region.mask[idx] !== 1) return false; // Stop cleanly at black ink outline
    const pa = p[o + 3];
    // When filling blank paper or over a light translucent watercolor/pastel wash,
    // glide smoothly across wash mottling right up to ink outlines & solid opaque shapes.
    if (startIsTranslucentWash && pa < 185) {
      return true;
    }
    const dr = Math.abs(p[o] - targetR);
    const dg = Math.abs(p[o + 1] - targetG);
    const db = Math.abs(p[o + 2] - targetB);
    const da = Math.abs(pa - targetA);
    return dr <= tolerance && dg <= tolerance && db <= tolerance && da <= tolerance + 20;
  };

  const stack: number[] = [sx, sy];
  let filledCount = 0;

  while (stack.length > 0) {
    const cy = stack.pop()!;
    let cx = stack.pop()!;

    let idx = cy * w + cx;
    if (!matches(idx)) continue;

    while (cx > 0 && matches(cy * w + (cx - 1))) {
      cx--;
    }

    let spanAbove = false;
    let spanBelow = false;

    while (cx < w) {
      idx = cy * w + cx;
      if (!matches(idx)) break;

      visited[idx] = 1;
      const o = idx * 4;
      p[o] = fill.r;
      p[o + 1] = fill.g;
      p[o + 2] = fill.b;
      p[o + 3] = 255;
      filledCount++;

      if (cy > 0) {
        const up = matches((cy - 1) * w + cx);
        if (!spanAbove && up) {
          stack.push(cx, cy - 1);
          spanAbove = true;
        } else if (spanAbove && !up) {
          spanAbove = false;
        }
      }

      if (cy < h - 1) {
        const down = matches((cy + 1) * w + cx);
        if (!spanBelow && down) {
          stack.push(cx, cy + 1);
          spanBelow = true;
        } else if (spanBelow && !down) {
          spanBelow = false;
        }
      }

      cx++;
    }
  }

  if (filledCount === 0) return false;

  // Dilate fill by 1px strictly underneath semi-transparent anti-aliased line edges to eliminate white halo
  const expanded = new Uint8ClampedArray(p);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (region.mask[idx] === 2) {
        if (
          visited[idx - 1] ||
          visited[idx + 1] ||
          visited[idx - w] ||
          visited[idx + w]
        ) {
          const o = idx * 4;
          expanded[o] = fill.r;
          expanded[o + 1] = fill.g;
          expanded[o + 2] = fill.b;
          expanded[o + 3] = 255;
        }
      }
    }
  }
  paintData.data.set(expanded);
  paintCtx.putImageData(paintData, 0, 0);
  return true;
}

/**
 * Samples the visible color at (x, y) from the paint layer (defaulting to paper white if unpainted).
 */
export function sampleCanvasColor(
  paintCanvas: HTMLCanvasElement,
  x: number,
  y: number
): string {
  const ctx = paintCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#9E2A3B';
  const sx = Math.max(0, Math.min(paintCanvas.width - 1, Math.round(x)));
  const sy = Math.max(0, Math.min(paintCanvas.height - 1, Math.round(y)));
  const d = ctx.getImageData(sx, sy, 1, 1).data;
  if (d[3] < 10) return '#FAF9F7';
  return rgbToHex(d[0], d[1], d[2]);
}
