import assert from 'node:assert/strict';
import { airbrushBed } from './airbrush-study.mjs';

function spray(focused, pressure, steps = 1, passes = 1) {
  const data = new Uint8ClampedArray(240 * 120 * 4);
  const bed = airbrushBed(
    { canvas: { width: 240, height: 120 }, createImageData: () => ({ data }), putImageData() {} },
    focused,
    true,
  );
  const path = Array.from({ length: steps + 1 }, (_, i) => ({
    x: 24 + (i * 192) / steps,
    y: 60,
    pressure,
  }));
  for (let i = 0; i < passes; i++) bed.stroke(path, 32, 0.8, '#225550');
  return data.filter((_, i) => i % 4 === 3);
}
function band(a, y) {
  return a.slice(240 * y + 64, 240 * y + 176).reduce((sum, v) => sum + v, 0) / 112;
}
for (const focused of [false, true]) {
  const medium = spray(focused, 0.65),
    dense = spray(focused, 0.65, 96);
  assert.deepEqual(medium, spray(focused, 0.65));
  assert.ok(!spray(focused, 0).some(Boolean));
  const drift = Math.max(...medium.map((v, i) => Math.abs(v - dense[i])));
  assert.ok(drift <= 2, 'sampling drift ' + drift);
  const light = spray(focused, 0.25),
    firm = spray(focused, 0.95);
  assert.ok(band(light, 60) < band(firm, 60));
  assert.ok(band(light, 75) / band(light, 60) > band(firm, 75) / band(firm, 60));
  assert.ok(band(spray(focused, 0.65, 1, 2), 60) > band(medium, 60));
  assert.equal(band(medium, 0), 0);
  console.log({ focused, drift, center: band(medium, 60), fringe: band(medium, 75) });
}
assert.ok(band(spray(true, 0.65), 75) < band(spray(false, 0.65), 75));
