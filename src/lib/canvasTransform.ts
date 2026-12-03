/**
 * Maps a viewport client coordinate (clientX, clientY) onto the internal pixel space
 * of a canvas transformed by translate3d(pan) + scale(zoom) + rotate(rotationDeg)
 * around `transform-origin: center center`.
 */
export function mapClientPointToRotatedCanvas(params: {
  clientX: number;
  clientY: number;
  rectLeft: number;
  rectTop: number;
  rectWidth: number;
  rectHeight: number;
  offsetWidth: number;
  offsetHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  zoom: number;
  rotationDeg: number;
}): { x: number; y: number } {
  const cx = params.rectLeft + params.rectWidth / 2;
  const cy = params.rectTop + params.rectHeight / 2;

  const dx = params.clientX - cx;
  const dy = params.clientY - cy;

  const rad = (-params.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;

  const dispW = Math.max(1, params.offsetWidth * params.zoom);
  const dispH = Math.max(1, params.offsetHeight * params.zoom);

  return {
    x: (rx / dispW + 0.5) * params.canvasWidth,
    y: (ry / dispH + 0.5) * params.canvasHeight,
  };
}

/**
 * Computes shortest signed angular difference (in degrees, [-180, 180]) between two angles in radians.
 */
export function shortestAngleDeltaDeg(startRad: number, currentRad: number): number {
  let delta = ((currentRad - startRad) * 180) / Math.PI;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  return delta;
}

/**
 * Normalizes any angle in degrees into (-180, 180].
 */
export function normalizeAngleDeg(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return a;
}

export const MIN_STUDIO_ZOOM = 0.65;
export const MAX_STUDIO_ZOOM = 12.0;

/**
 * Applies gentle magnetic snapping near cardinal angles (0, ±90, ±180) for effortless straight pages.
 */
export function snapAngleNearCardinals(deg: number, thresholdDeg = 3.5): number {
  const norm = normalizeAngleDeg(deg);
  const cardinals = [0, 90, -90, 180, -180];
  for (const target of cardinals) {
    if (Math.abs(norm - target) <= thresholdDeg) {
      return target === -180 ? 180 : target;
    }
  }
  return Math.round(norm * 10) / 10;
}

/**
 * Computes the updated (panX, panY) when zooming from `startZoom` to `nextZoom`
 * (and optionally rotating from `startRotDeg` to `nextRotDeg`) around a focal screen point
 * relative to the viewport center, plus any midpoint translation (deltaMidX, deltaMidY).
 * Keeps the exact pixel beneath the user's fingers or cursor anchored even at 1200% zoom.
 */
export function computeFocalZoomPan(params: {
  startZoom: number;
  nextZoom: number;
  startPanX: number;
  startPanY: number;
  startRotDeg: number;
  nextRotDeg: number;
  /** Focal point offset relative to viewport center at gesture start */
  focalRelX: number;
  focalRelY: number;
  /** Midpoint drag delta since gesture start */
  deltaMidX?: number;
  deltaMidY?: number;
}): { x: number; y: number } {
  const scaleRatio = params.nextZoom / Math.max(0.01, params.startZoom);
  const dRad = ((params.nextRotDeg - params.startRotDeg) * Math.PI) / 180;
  const cos = Math.cos(dRad);
  const sin = Math.sin(dRad);

  // Vector from start canvas center to start focal point
  const vx = params.focalRelX - params.startPanX;
  const vy = params.focalRelY - params.startPanY;

  // After scaling and rotating around canvas center, that same paper point sits at:
  const svx = (vx * cos - vy * sin) * scaleRatio;
  const svy = (vx * sin + vy * cos) * scaleRatio;

  const targetFocalX = params.focalRelX + (params.deltaMidX ?? 0);
  const targetFocalY = params.focalRelY + (params.deltaMidY ?? 0);

  return {
    x: targetFocalX - svx,
    y: targetFocalY - svy,
  };
}

/**
 * Computes the normalized [0..1] paper center and viewport window extents shown on the Mini Navigator.
 */
export function computeMinimapViewport(params: {
  viewportW: number;
  viewportH: number;
  paperBaseW: number;
  paperBaseH: number;
  zoom: number;
  panX: number;
  panY: number;
  rotationDeg: number;
}): {
  centerU: number;
  centerV: number;
  boxWFrac: number;
  boxHFrac: number;
  rotDeg: number;
} {
  const baseW = Math.max(1, params.paperBaseW);
  const baseH = Math.max(1, params.paperBaseH);
  const z = Math.max(0.1, params.zoom);

  // Viewport center in screen space relative to transformed canvas center is (-panX, -panY)
  const rad = (-params.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rx = -params.panX * cos - -params.panY * sin;
  const ry = -params.panX * sin + -params.panY * cos;

  const centerU = 0.5 + rx / (baseW * z);
  const centerV = 0.5 + ry / (baseH * z);

  return {
    centerU,
    centerV,
    boxWFrac: params.viewportW / (baseW * z),
    boxHFrac: params.viewportH / (baseH * z),
    rotDeg: -params.rotationDeg,
  };
}

/**
 * Maps a normalized (u, v) click/drag point on the Mini Corner Navigator back to canvas (panX, panY)
 * so dragging the minimap glides smoothly straight to that spot on the page.
 */
export function mapMinimapPointToPan(params: {
  u: number;
  v: number;
  paperBaseW: number;
  paperBaseH: number;
  zoom: number;
  rotationDeg: number;
}): { x: number; y: number } {
  const rx = (params.u - 0.5) * params.paperBaseW * params.zoom;
  const ry = (params.v - 0.5) * params.paperBaseH * params.zoom;

  const rad = (params.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const sx = rx * cos - ry * sin;
  const sy = rx * sin + ry * cos;

  return {
    x: -sx,
    y: -sy,
  };
}

/**
 * Clamps viewport pan (panX, panY) so the page can never be accidentally flung off-screen,
 * while still allowing effortless scrolling to every corner even at 1200% zoom and any rotation.
 */
export function clampPanToViewport(params: {
  panX: number;
  panY: number;
  viewportW: number;
  viewportH: number;
  paperBaseW: number;
  paperBaseH: number;
  zoom: number;
  rotationDeg: number;
}): { x: number; y: number } {
  const rad = (params.rotationDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));

  const scaledW = Math.max(1, params.paperBaseW * params.zoom);
  const scaledH = Math.max(1, params.paperBaseH * params.zoom);

  // Axis-aligned bounding half-extents of the rotated, scaled page
  const boundHalfW = (scaledW * absCos + scaledH * absSin) * 0.5;
  const boundHalfH = (scaledW * absSin + scaledH * absCos) * 0.5;

  // Keep a generous margin so every corner can be centered, without letting the page vanish
  const maxPanX = Math.max(120, boundHalfW + params.viewportW * 0.18);
  const maxPanY = Math.max(120, boundHalfH + params.viewportH * 0.18);

  return {
    x: Math.max(-maxPanX, Math.min(maxPanX, params.panX)),
    y: Math.max(-maxPanY, Math.min(maxPanY, params.panY)),
  };
}


