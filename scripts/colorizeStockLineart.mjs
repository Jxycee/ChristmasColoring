import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const STOCK_TS = path.join(ROOT, 'src', 'data', 'stockPages.ts');
const OUT_DIR = path.join(ROOT, 'src', 'assets', 'cbn');
const MANIFEST_OUT = path.join(OUT_DIR, 'stock_cbn_manifest.json');

const W = 896;
const H = 1200;

const THEME_PALETTES = {
  Christmas: [
    '#F5EFE6', '#D8C7B2', '#8C5E3C', '#5C3A21', '#B8332A', '#D94E41',
    '#2D5A3C', '#4A7C59', '#8AB094', '#E3B23C', '#F2D06B', '#3E5C76',
    '#748CAB', '#D4A373', '#A44A3F', '#E6CCB2', '#6B705C', '#C97B63',
  ],
  'Holiday Baking': [
    '#FAF3E8', '#EBD9C1', '#C68B59', '#8C583A', '#D96B43', '#E89973',
    '#D94E4E', '#6B8E6E', '#9FC490', '#F2C14E', '#F7D97E', '#7A5195',
    '#577590', '#A3B18A', '#B56576', '#E5989B', '#6D597A', '#DDA15E',
  ],
  'Cozy Winter': [
    '#F4F6F8', '#DCE4EC', '#8FA8BE', '#4A6B82', '#2E4756', '#B5654B',
    '#D98A6C', '#4E6E58', '#83A58C', '#E6B85C', '#C9A27E', '#7A543E',
    '#A47148', '#C8B6A6', '#6B7D8D', '#D9B99B', '#3F5E4D', '#B85D43',
  ],
  'Weenie Dogs': [
    '#F7F1E5', '#E2D0B8', '#A6633C', '#7A4225', '#4E2A17', '#C94C4C',
    '#E07A5F', '#3D7A5A', '#81B29A', '#F2CC8F', '#5C7AEA', '#8FA6CB',
    '#D4A373', '#B5838D', '#6D6875', '#E9C46A', '#2A9D8F', '#A8DADC',
  ],
  'Cozy Hamsters': [
    '#FAF4EB', '#E8D5C4', '#D4A373', '#B07D52', '#E08E6D', '#F2B59B',
    '#7FB069', '#A8C686', '#E6B89C', '#F4D35E', '#5D8AA8', '#9BB7D4',
    '#C97C5D', '#B5838D', '#93A8AC', '#FFE5B4', '#6B9080', '#D98282',
  ],
  'Cute Couples': [
    '#FAF0E6', '#E6D3C1', '#C88D70', '#8F5D46', '#D96B6B', '#F2A29B',
    '#6B8E78', '#98B4A0', '#E9C46A', '#F4D58D', '#5B7B99', '#94B0C9',
    '#B5838D', '#D4A5A5', '#7B6D8D', '#E29578', '#83C5BE', '#C9ADA7',
  ],
  '2000s Fall': [
    '#F5EDE0', '#DFCBB2', '#C86D3B', '#A34824', '#6E352C', '#D99B26',
    '#E8B954', '#586F4E', '#849B74', '#B55D4C', '#8C5E3C', '#524136',
    '#78866B', '#C98A5B', '#9E4747', '#D6B896', '#4A5D4E', '#C47451',
  ],
  '2000s Halloween': [
    '#F0EBF4', '#D4C8DF', '#E07A2F', '#B85318', '#5E3A73', '#8B5FA6',
    '#3B5249', '#6B8F71', '#E6B84C', '#F2D06B', '#3D405B', '#6C7596',
    '#A44A3F', '#7A543E', '#9B89B3', '#C97B63', '#4F6D7A', '#D9A05B',
  ],
};

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function parseStockPages() {
  const src = fs.readFileSync(STOCK_TS, 'utf8');
  const items = [];
  const blockRe = /\{\s*id:\s*'([^']+)'[\s\S]*?title:\s*'([^']+)'[\s\S]*?category:\s*'([^']+)'[\s\S]*?imageUrl:\s*'(\/src\/assets\/images\/[^']+)'/g;
  for (const m of src.matchAll(blockRe)) {
    const file = path.join(ROOT, m[4].replace(/^\//, ''));
    if (fs.existsSync(file)) {
      items.push({ id: m[1], title: m[2], category: m[3], file });
    }
  }
  return items;
}

const EXCLUDE_SUBSTRINGS = [
  'burrito', 'hamster_teacup', 'cookie_decorating_table', 'fall_cafe', 'pumpkin_carving',
  'cozy_fireplace', 'gingerbread_bakery', 'dachshund_sled', 'snowglobe', 'hot_cocoa_bar',
];

async function colorizeOne(item, tier) {
  const slug = 'stock_cbn_' + item.id.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
  const outPath = path.join(OUT_DIR, `${slug}.jpg`);

  const { data: gray } = await sharp(item.file)
    .resize(W, H, { fit: 'cover' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const total = W * H;
  const isInk = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (gray[i] < 145) isInk[i] = 1;
  }

  // Dilate ink by 1px for region separation so tiny 1px pinholes don't leak
  const wall = new Uint8Array(total);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      if (isInk[idx]) {
        wall[idx] = 1;
        if (x > 0) wall[idx - 1] = 1;
        if (x + 1 < W) wall[idx + 1] = 1;
        if (y > 0) wall[idx - W] = 1;
        if (y + 1 < H) wall[idx + W] = 1;
      }
    }
  }

  const labels = new Int32Array(total).fill(-1);
  const compAreas = [];
  const compSumY = [];
  const queue = new Int32Array(total);
  let numComps = 0;

  for (let i = 0; i < total; i++) {
    if (wall[i] || labels[i] !== -1) continue;
    const cid = numComps++;
    let head = 0, tail = 0;
    queue[tail++] = i;
    labels[i] = cid;
    let area = 0;
    let sumY = 0;
    while (head < tail) {
      const p = queue[head++];
      area++;
      const py = (p / W) | 0;
      const px = p - py * W;
      sumY += py;
      if (px > 0 && !wall[p - 1] && labels[p - 1] === -1) { labels[p - 1] = cid; queue[tail++] = p - 1; }
      if (px + 1 < W && !wall[p + 1] && labels[p + 1] === -1) { labels[p + 1] = cid; queue[tail++] = p + 1; }
      if (py > 0 && !wall[p - W] && labels[p - W] === -1) { labels[p - W] = cid; queue[tail++] = p - W; }
      if (py + 1 < H && !wall[p + W] && labels[p + W] === -1) { labels[p + W] = cid; queue[tail++] = p + W; }
    }
    compAreas.push(area);
    compSumY.push(sumY);
  }

  // Adjacency across ink walls (step 5px)
  const adj = Array.from({ length: numComps }, () => new Set());
  for (let y = 2; y < H - 2; y += 2) {
    for (let x = 2; x < W - 2; x += 2) {
      const a = labels[y * W + x];
      if (a === -1) continue;
      const b = labels[y * W + (x + 5 < W ? x + 5 : x)];
      if (b !== -1 && b !== a) { adj[a].add(b); adj[b].add(a); }
      const c = labels[(y + 5 < H ? y + 5 : y) * W + x];
      if (c !== -1 && c !== a) { adj[a].add(c); adj[c].add(a); }
    }
  }

  const palHex = THEME_PALETTES[item.category] || THEME_PALETTES.Christmas;
  const palRgb = palHex.map(hexToRgb);
  const compColor = new Int32Array(numComps).fill(-1);

  // Order components largest-first so backgrounds get soft neutral indices 0..1
  const order = Array.from({ length: numComps }, (_, i) => i).sort((a, b) => compAreas[b] - compAreas[a]);
  for (let oi = 0; oi < order.length; oi++) {
    const cid = order[oi];
    const used = new Set();
    for (const nb of adj[cid]) {
      if (compColor[nb] !== -1) used.add(compColor[nb]);
    }
    // Prefer soft light tones for top 2 giant regions, then varied rich tones
    const startIdx = oi < 2 ? 0 : (cid * 7 + oi * 3) % palRgb.length;
    let chosen = startIdx;
    for (let k = 0; k < palRgb.length; k++) {
      const cand = (startIdx + k) % palRgb.length;
      if (!used.has(cand)) { chosen = cand; break; }
    }
    compColor[cid] = chosen;
  }

  // Render RGB with crisp flat fills + original anti-aliased ink lines
  const rgb = Buffer.alloc(total * 3);
  for (let i = 0; i < total; i++) {
    let cid = labels[i];
    if (cid === -1 && !isInk[i]) {
      // 1px border around ink: borrow nearest neighbor label
      const py = (i / W) | 0;
      const px = i - py * W;
      if (px > 0 && labels[i - 1] !== -1) cid = labels[i - 1];
      else if (px + 1 < W && labels[i + 1] !== -1) cid = labels[i + 1];
      else if (py > 0 && labels[i - W] !== -1) cid = labels[i - W];
      else if (py + 1 < H && labels[i + W] !== -1) cid = labels[i + W];
    }
    if (cid !== -1) {
      const [r, g, b] = palRgb[compColor[cid]];
      // Blend crisp ink anti-aliasing smoothly
      const inkWeight = gray[i] < 165 ? (165 - gray[i]) / 165 : 0;
      const k = 1 - inkWeight * 0.92;
      rgb[i * 3] = Math.round(r * k);
      rgb[i * 3 + 1] = Math.round(g * k);
      rgb[i * 3 + 2] = Math.round(b * k);
    } else {
      const v = Math.min(255, Math.max(18, gray[i]));
      rgb[i * 3] = v;
      rgb[i * 3 + 1] = v;
      rgb[i * 3 + 2] = v;
    }
  }

  await sharp(rgb, { raw: { width: W, height: H, channels: 3 } })
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(outPath);

  return {
    id: `cbn-${item.id}`,
    title: item.title,
    category: item.category,
    tier,
    artFile: `${slug}.jpg`,
  };
}

async function main() {
  const all = parseStockPages().filter(
    (p) => !EXCLUDE_SUBSTRINGS.some((sub) => p.file.toLowerCase().includes(sub) || p.id.toLowerCase().includes(sub))
  );

  // Pick 45 diverse pages evenly across categories
  const byCat = new Map();
  for (const p of all) {
    if (!byCat.has(p.category)) byCat.set(p.category, []);
    byCat.get(p.category).push(p);
  }
  const picked = [];
  const cats = [...byCat.keys()];
  let idx = 0;
  while (picked.length < 70 && picked.length < all.length) {
    let added = false;
    for (const c of cats) {
      const list = byCat.get(c);
      if (idx < list.length && picked.length < 70) {
        picked.push(list[idx]);
        added = true;
      }
    }
    if (!added) break;
    idx++;
  }

  const tiers = ['Cozy', 'Detailed', 'Masterpiece'];
  const manifest = [];
  for (let i = 0; i < picked.length; i++) {
    const tier = tiers[i % tiers.length];
    const entry = await colorizeOne(picked[i], tier);
    manifest.push(entry);
    console.log(`[${i + 1}/${picked.length}] ${entry.id} (${entry.category}, ${entry.tier})`);
  }
  fs.writeFileSync(MANIFEST_OUT, JSON.stringify(manifest, null, 2));
  console.log('Wrote', MANIFEST_OUT, 'count=', manifest.length);
}

main().catch((e) => { console.error(e); process.exit(1); });
