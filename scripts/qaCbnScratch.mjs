#!/usr/bin/env node
/**
 * Fast offline 100/100 Color-by-Number Scratch QA & Contact-Sheet Auditor.
 *
 * Strictly READ-ONLY on repo assets; writes all outputs into `.scratch-qa/`:
 *   - `.scratch-qa/cbn-qa-report.json`
 *   - `.scratch-qa/sheets/<category>-sheet-XX.jpg` (4x3 grid, 50% / 100% split reveal)
 *
 * Usage:
 *   node scripts/qaCbnScratch.mjs [--dir public/cbn] [--no-sheets]
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const args = process.argv.slice(2);
const noSheets = args.includes('--no-sheets');
const dirArgIdx = args.indexOf('--dir');
const customDir = dirArgIdx >= 0 ? args[dirArgIdx + 1] : null;

const rootDir = process.cwd();
const outRoot = resolve(rootDir, '.scratch-qa');
const sheetsDir = join(outRoot, 'sheets');

function findCbnRoot() {
  const candidates = [
    customDir ? resolve(rootDir, customDir) : null,
    resolve(rootDir, 'public/assets/cbn'),
    resolve(rootDir, 'public/cbn'),
    resolve(rootDir, 'public/cbn-baked'),
    resolve(rootDir, 'src/assets/cbn'),
  ].filter(Boolean);

  for (const dir of candidates) {
    if (existsSync(dir)) return dir;
  }
  return null;
}

function discoverPuzzles(baseDir) {
  const puzzles = [];
  const entries = readdirSync(baseDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const pDir = join(baseDir, entry.name);
    const metaPath = join(pDir, 'meta.json');
    const idmapPath = join(pDir, 'idmap.png');
    if (existsSync(metaPath) && existsSync(idmapPath)) {
      puzzles.push({ id: entry.name, dir: pDir, metaPath, idmapPath });
    }
  }
  puzzles.sort((a, b) => a.id.localeCompare(b.id));
  return puzzles;
}

function findArtFile(dir) {
  for (const name of ['art.jpg', 'art.jpeg', 'art.png', 'art.webp', 'color.jpg', 'color.png']) {
    const full = join(dir, name);
    if (existsSync(full)) return full;
  }
  return null;
}

function findLineArtFile(dir) {
  for (const name of ['lineart.png', 'lines.png', 'outline.png']) {
    const full = join(dir, name);
    if (existsSync(full)) return full;
  }
  return null;
}

function parseHex(hex) {
  const clean = String(hex || '#888888').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbDist(a, b) {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function inferCategory(id, meta) {
  if (meta && typeof meta.category === 'string' && meta.category.trim()) {
    return meta.category.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }
  const s = id.toLowerCase();
  if (s.includes('spider') || s.includes('flower') || s.includes('tulip') || s.includes('sunflower') || s.includes('lavender') || s.includes('orchid') || s.includes('poppy') || s.includes('dahlia') || s.includes('lotus') || s.includes('blossom') || s.includes('hydrangea') || s.includes('iris') || s.includes('magnolia')) {
    return 'spiders-and-flowers';
  }
  if (s.includes('cat') || s.includes('kitten') || s.includes('tabby') || s.includes('calico') || s.includes('siamese') || s.includes('tuxedo') || s.includes('ragdoll') || s.includes('maine-coon')) {
    return 'cats';
  }
  if (s.includes('room') || s.includes('kitchen') || s.includes('home') || s.includes('cottage') || s.includes('balcony') || s.includes('library') || s.includes('conservatory') || s.includes('nook') || s.includes('porch') || s.includes('loft') || s.includes('studio')) {
    return 'home-layouts';
  }
  return 'seasonal-and-other';
}

/**
 * Auto-detects whether idmap.png encodes IDs as little-endian (r + g*256 + b*65536)
 * or big-endian ((r<<8)|g) by probing region label centers from meta.json.
 */
function detectIdDecoder(png, regions) {
  const { width, height, data } = png;
  const decoders = [
    (o) => data[o] + (data[o + 1] << 8) + (data[o + 2] << 16),
    (o) => (data[o] << 8) | data[o + 1],
    (o) => (data[o] << 16) | (data[o + 1] << 8) | data[o + 2],
  ];
  const sample = regions.slice(0, 25);
  let best = decoders[0];
  let bestHits = -1;

  for (const dec of decoders) {
    let hits = 0;
    for (const reg of sample) {
      const lx = Math.round(reg.labelX ?? reg.cx ?? 0);
      const ly = Math.round(reg.labelY ?? reg.cy ?? 0);
      if (lx >= 0 && ly >= 0 && lx < width && ly < height) {
        const o = (ly * width + lx) * 4;
        if (dec(o) === reg.id) hits++;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      best = dec;
    }
  }
  return best;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function buildTileBuffer(sharp, puzzle, png, decodeId, artPath, statusBadge) {
  const tileW = 360;
  const tileH = 480;
  const footerH = 38;
  const imgH = tileH - footerH;

  // Build 50% / 100% split-reveal composite from art + idmap
  const { data: artRaw, info: artInfo } = await sharp(artPath)
    .resize(png.width, png.height, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const splitBuf = Buffer.from(artRaw);
  const halfX = Math.floor(png.width / 2);

  for (let y = 0; y < png.height; y++) {
    const row = y * png.width;
    for (let x = 0; x < halfX; x++) {
      const idx = row + x;
      const o = idx * 4;
      const regId = decodeId(o);
      if (regId > 0 && regId % 2 === 1) {
        // Left half: leave odd regions unfilled warm paper to visualize 50% reveal cleanly
        splitBuf[o] = 247;
        splitBuf[o + 1] = 244;
        splitBuf[o + 2] = 238;
        splitBuf[o + 3] = 255;
      }
    }
    // Crisp 2px center divider line
    const divO = (row + halfX) * 4;
    splitBuf[divO] = 245;
    splitBuf[divO + 1] = 158;
    splitBuf[divO + 2] = 11;
    splitBuf[divO + 3] = 255;
  }

  const resizedSplit = await sharp(splitBuf, {
    raw: { width: artInfo.width, height: artInfo.height, channels: 4 },
  })
    .resize(tileW, imgH, { fit: 'cover' })
    .png()
    .toBuffer();

  const label = escapeXml(puzzle.id.replace(/^cbn-/, '').slice(0, 28));
  const sub = escapeXml(`${puzzle.regionCount}r · ${puzzle.paletteCount}c · ${statusBadge}`);
  const badgeColor = statusBadge === 'PASS' ? '#16a34a' : '#d97706';

  const footerSvg = Buffer.from(
    `<svg width="${tileW}" height="${footerH}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${tileW}" height="${footerH}" fill="#1c1917"/>
      <text x="10" y="16" font-family="sans-serif" font-size="12" font-weight="700" fill="#fafaf9">${label}</text>
      <text x="10" y="31" font-family="sans-serif" font-size="11" fill="${badgeColor}">${sub}</text>
      <text x="${tileW - 10}" y="31" text-anchor="end" font-family="sans-serif" font-size="10" fill="#a8a29e">50% | 100%</text>
    </svg>`
  );

  return sharp({
    create: {
      width: tileW,
      height: tileH,
      channels: 4,
      background: { r: 28, g: 25, b: 23, alpha: 1 },
    },
  })
    .composite([
      { input: resizedSplit, top: 0, left: 0 },
      { input: footerSvg, top: imgH, left: 0 },
    ])
    .jpeg({ quality: 84 })
    .toBuffer();
}

async function main() {
  const t0 = performance.now();
  const cbnRoot = findCbnRoot();
  if (!cbnRoot) {
    console.log('[qaCbnScratch] SKIP — no baked CBN directory found (checked public/cbn, src/assets/cbn)');
    process.exit(0);
  }

  let sharpMod;
  let pngjsMod;
  try {
    sharpMod = (await import('sharp')).default;
    pngjsMod = await import('pngjs');
  } catch (err) {
    console.error(`[qaCbnScratch] Missing dependency (sharp/pngjs): ${err.message}`);
    process.exit(1);
  }
  const { PNG } = pngjsMod;

  const puzzles = discoverPuzzles(cbnRoot);
  mkdirSync(outRoot, { recursive: true });
  if (!noSheets) mkdirSync(sheetsDir, { recursive: true });

  const report = {
    generatedAt: new Date().toISOString(),
    cbnRoot,
    totalPuzzles: puzzles.length,
    passCount: 0,
    warnCount: 0,
    failCount: 0,
    sheetsWritten: [],
    puzzles: [],
  };

  const categoryBuckets = new Map();

  for (const p of puzzles) {
    const meta = JSON.parse(readFileSync(p.metaPath, 'utf8'));
    const regions = Array.isArray(meta.regions) ? meta.regions : [];
    const palette = Array.isArray(meta.palette)
      ? meta.palette
      : Array.isArray(meta.colors)
      ? meta.colors
      : [];

    const png = PNG.sync.read(readFileSync(p.idmapPath));
    const decodeId = detectIdDecoder(png, regions);
    const artPath = findArtFile(p.dir);
    const lineArtPath = findLineArtFile(p.dir);

    const issues = [];
    const warnings = [];

    if (!artPath || statSync(artPath).size < 1024) {
      issues.push('missing or corrupt art image');
    }

    // 1. Check label centers & 1px margin from ink boundaries
    let badLabels = 0;
    let tightLabels = 0;
    const { width, height, data } = png;
    for (const reg of regions) {
      const lx = Math.round(reg.labelX ?? reg.cx ?? -1);
      const ly = Math.round(reg.labelY ?? reg.cy ?? -1);
      if (lx < 1 || ly < 1 || lx >= width - 1 || ly >= height - 1) {
        badLabels++;
        continue;
      }
      const centerId = decodeId((ly * width + lx) * 4);
      if (centerId !== reg.id) {
        badLabels++;
        continue;
      }
      // Check 4-neighbor margin so label doesn't sit directly on a black outline
      const nUp = decodeId(((ly - 1) * width + lx) * 4);
      const nDn = decodeId(((ly + 1) * width + lx) * 4);
      const nLt = decodeId((ly * width + (lx - 1)) * 4);
      const nRt = decodeId((ly * width + (lx + 1)) * 4);
      if (nUp !== reg.id || nDn !== reg.id || nLt !== reg.id || nRt !== reg.id) {
        tightLabels++;
      }
    }
    if (badLabels > 0) issues.push(`${badLabels} labelX/Y outside own region`);
    if (tightLabels > Math.max(4, Math.floor(regions.length * 0.08))) {
      warnings.push(`${tightLabels} tight label margins (<1px from outline)`);
    }

    // 2. Check unmapped bright/non-lineart holes (id === 0 where lineart is transparent)
    let unmappedHoles = 0;
    if (lineArtPath) {
      const linePng = PNG.sync.read(readFileSync(lineArtPath));
      if (linePng.width === width && linePng.height === height) {
        for (let i = 0; i < width * height; i++) {
          const o = i * 4;
          if (decodeId(o) === 0 && linePng.data[o + 3] < 40) {
            unmappedHoles++;
          }
        }
      }
    }
    if (unmappedHoles > 250) {
      warnings.push(`${unmappedHoles} unmapped open pixels (id=0 outside lineart)`);
    }

    // 3. Check near-duplicate palette colors (Delta-RGB < 18)
    const hexes = palette.map((c) => (typeof c === 'string' ? c : c.hex || c.color || '#888888'));
    const rgbs = hexes.map(parseHex);
    const closePairs = [];
    for (let i = 0; i < rgbs.length; i++) {
      for (let j = i + 1; j < rgbs.length; j++) {
        const d = rgbDist(rgbs[i], rgbs[j]);
        if (d < 18) {
          closePairs.push(`#${i + 1}/#${j + 1} (d=${d.toFixed(1)})`);
        }
      }
    }
    if (closePairs.length > 0) {
      warnings.push(`close swatches (<18 RGB): ${closePairs.slice(0, 3).join(', ')}`);
    }

    const status = issues.length > 0 ? 'FAIL' : warnings.length > 0 ? 'WARN' : 'PASS';
    if (status === 'PASS') report.passCount++;
    else if (status === 'WARN') report.warnCount++;
    else report.failCount++;

    const category = inferCategory(p.id, meta);
    const entry = {
      id: p.id,
      category,
      regionCount: regions.length,
      paletteCount: palette.length,
      badLabels,
      tightLabels,
      unmappedHoles,
      closeSwatchPairs: closePairs.length,
      status,
      issues,
      warnings,
    };
    report.puzzles.push(entry);

    if (!noSheets && artPath) {
      if (!categoryBuckets.has(category)) categoryBuckets.set(category, []);
      categoryBuckets.get(category).push({ entry, png, decodeId, artPath });
    }
  }

  // 4. Stitch 4x3 (12 puzzles/sheet) split 50%/100% contact sheets per category
  if (!noSheets) {
    const cols = 4;
    const rows = 3;
    const perSheet = cols * rows;
    const tileW = 360;
    const tileH = 480;
    const pad = 12;
    const sheetW = cols * tileW + (cols + 1) * pad;
    const sheetH = rows * tileH + (rows + 1) * pad;

    for (const [category, items] of categoryBuckets.entries()) {
      for (let start = 0; start < items.length; start += perSheet) {
        const slice = items.slice(start, start + perSheet);
        const sheetIdx = Math.floor(start / perSheet) + 1;
        const composites = [];

        for (let i = 0; i < slice.length; i++) {
          const item = slice[i];
          const tileBuf = await buildTileBuffer(
            sharpMod,
            item.entry,
            item.png,
            item.decodeId,
            item.artPath,
            item.entry.status
          );
          const col = i % cols;
          const row = Math.floor(i / cols);
          composites.push({
            input: tileBuf,
            left: pad + col * (tileW + pad),
            top: pad + row * (tileH + pad),
          });
        }

        const sheetName = `${category}-sheet-${String(sheetIdx).padStart(2, '0')}.jpg`;
        const sheetPath = join(sheetsDir, sheetName);
        await sharpMod({
          create: {
            width: sheetW,
            height: sheetH,
            channels: 4,
            background: { r: 20, g: 18, b: 17, alpha: 1 },
          },
        })
          .composite(composites)
          .jpeg({ quality: 86 })
          .toFile(sheetPath);

        report.sheetsWritten.push(`.scratch-qa/sheets/${sheetName}`);
      }
    }
  }

  writeFileSync(join(outRoot, 'cbn-qa-report.json'), JSON.stringify(report, null, 2));
  const sec = ((performance.now() - t0) / 1000).toFixed(1);

  console.log(
    `[qaCbnScratch] ${report.failCount === 0 ? 'PASS' : 'FAIL'} (${sec}s) — ${report.passCount} PASS, ${report.warnCount} WARN, ${report.failCount} FAIL / ${report.totalPuzzles} puzzles`
  );
  console.log(`Outputs: .scratch-qa/cbn-qa-report.json | ${report.sheetsWritten.length} contact sheets in .scratch-qa/sheets/`);
  const topIssue = report.puzzles.find((x) => x.status !== 'PASS');
  console.log(
    topIssue
      ? `First flag: ${topIssue.id} (${topIssue.status}) -> ${(topIssue.issues[0] || topIssue.warnings[0])}`
      : 'All puzzles clean — zero label, hole, or palette anomalies.'
  );

  process.exit(report.failCount > 0 ? 1 : 0);
}

main();
