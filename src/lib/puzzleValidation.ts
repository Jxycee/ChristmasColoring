import type { BakedCbnMeta } from './colorByNumber';

// Validate the exact decoded map before looking up progress. Disconnected
// components may share an intentional fill ID, so never relabel them here.
export function validatePuzzle(meta: BakedCbnMeta, ids: Uint16Array) {
  const { width, height, palette, regions } = meta;
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    width * height !== ids.length ||
    !Array.isArray(regions) ||
    !regions.length ||
    !Array.isArray(palette) ||
    !palette.length
  )
    throw Error('Invalid puzzle dimensions or empty puzzle.');
  const colors = new Set<number>();
  for (const swatch of palette) {
    if (
      !Number.isInteger(swatch.num) ||
      swatch.num < 1 ||
      colors.has(swatch.num) ||
      !/^#[0-9a-f]{6}$/i.test(swatch.hex)
    )
      throw Error('Invalid puzzle palette.');
    colors.add(swatch.num);
  }
  const area = new Uint32Array(65536);
  for (const id of ids) area[id]++;
  const bounds: number[][] = [];
  let accounted = area[0];
  for (const reg of regions) {
    const { id, labelX: x, labelY: y, bbox, colorNum } = reg;
    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      id > 65535 ||
      bounds[id] !== undefined ||
      !colors.has(colorNum) ||
      !area[id] ||
      area[id] !== reg.areaPx ||
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 ||
      x >= width ||
      y < 0 ||
      y >= height ||
      ids[y * width + x] !== id
    )
      throw Error('Puzzle map and region labels disagree.');
    if (!Array.isArray(bbox) || bbox.length !== 4 || !bbox.every(Number.isInteger))
      throw Error('Invalid puzzle bounds.');
    const [left, top, w, h] = bbox;
    if (
      left < 0 ||
      top < 0 ||
      left + w > width ||
      top + h > height ||
      x < left ||
      x >= left + w ||
      y < top ||
      y >= top + h
    )
      throw Error('Puzzle label outside region bounds.');
    bounds[id] = [left, top, left + w, top + h];
    accounted += area[id];
  }
  if (accounted !== ids.length) throw Error('Puzzle contains unknown region IDs.');
  // A valid label alone cannot guarantee that a clipped fill reaches every island.
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const id = ids[i];
      if (!id) continue;
      const box = bounds[id];
      if (x < box[0] || y < box[1] || x >= box[2] || y >= box[3])
        throw Error('Puzzle pixels extend outside the region bounds.');
    }
  }
}
