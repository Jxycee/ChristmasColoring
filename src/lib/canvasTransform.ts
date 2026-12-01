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
