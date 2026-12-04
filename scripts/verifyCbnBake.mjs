import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const CBN_DIR = path.join('public', 'assets', 'cbn');

async function verifyAll() {
  const quiet = process.argv.includes('--quiet');
  const dirs = await fs.readdir(CBN_DIR);
  let allPassed = true;
  let passCount = 0;
  let maxGap = 0;
  let minRadius = Infinity;

  for (const id of dirs) {
    const metaPath = path.join(CBN_DIR, id, 'meta.json');
    const idMapPath = path.join(CBN_DIR, id, 'idmap.png');
    const meta = JSON.parse(await fs.readFile(metaPath, 'utf8'));
    const png = PNG.sync.read(await fs.readFile(idMapPath));

    const errors = [];
    if (png.width !== meta.width || png.height !== meta.height) {
      errors.push(`Dimension mismatch: png ${png.width}x${png.height} vs meta ${meta.width}x${meta.height}`);
    }

    const total = png.width * png.height;
    const regionSet = new Set(meta.regions.map((r) => r.id));
    const pixelCounts = new Int32Array(meta.regions.length + 1);
    const idMap = new Uint16Array(total);
    let zeroCount = 0;

    for (let i = 0, p = 0; i < total; i++, p += 4) {
      const rid = png.data[p] | (png.data[p + 1] << 8);
      idMap[i] = rid;
      if (rid === 0) {
        zeroCount++;
      } else if (!regionSet.has(rid)) {
        errors.push(`Orphan pixel ID ${rid} not in meta.regions`);
        break;
      } else {
        pixelCounts[rid]++;
      }
    }

    // Palette contiguity & usage
    const usedColors = new Set();
    for (let k = 0; k < meta.palette.length; k++) {
      if (meta.palette[k].num !== k + 1) {
        errors.push(`Non-contiguous palette num ${meta.palette[k].num} at index ${k}`);
        break;
      }
    }

    for (const r of meta.regions) {
      usedColors.add(r.colorNum);
      if (pixelCounts[r.id] < 1) {
        errors.push(`Empty region id=${r.id}`);
        break;
      }
      const lx = Math.round(r.labelX);
      const ly = Math.round(r.labelY);
      const hit = idMap[ly * png.width + lx];
      if (hit !== r.id) {
        errors.push(`Label (${lx},${ly}) for region ${r.id} landed on ${hit}`);
        break;
      }
    }

    if (usedColors.size !== meta.palette.length) {
      errors.push(`Unused palette swatches (${usedColors.size}/${meta.palette.length})`);
    }

    const zeroPct = (zeroCount / total) * 100;
    if (zeroPct > maxGap) maxGap = zeroPct;
    for (const r of meta.regions) {
      if (r.inscribedRadius < minRadius) minRadius = r.inscribedRadius;
    }
    if (zeroPct > 4.0) {
      errors.push(`Too many id=0 seam pixels: ${zeroPct.toFixed(2)}%`);
    }

    if (errors.length > 0) {
      allPassed = false;
      console.error(`FAIL ${id}:`, errors);
    } else {
      passCount++;
      if (!quiet) {
        console.log(
          `PASS ${id} [${meta.tier || '?'}]: ${meta.regions.length} regions, ${meta.palette.length} colors, gap=${zeroPct.toFixed(2)}%`
        );
      }
    }
  }

  if (quiet && allPassed) {
    console.log(
      `${passCount}/${dirs.length} PASS · 0 orphans · maxGap=${maxGap.toFixed(2)}% · minR=${minRadius}`
    );
  }

  if (!allPassed) process.exit(1);
}

verifyAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
