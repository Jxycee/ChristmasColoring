import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CBN_ASSETS = path.join(ROOT, 'src', 'assets', 'cbn');
const PUB_CBN = path.join(ROOT, 'public', 'assets', 'cbn');
const OUT_TS = path.join(ROOT, 'src', 'collection', 'colorByNumberPages.ts');

const CORE_PAGES = [
  { id: 'cbn-cozy-fireplace-scene', title: 'Cozy Fireplace & Cat', category: 'Cozy Winter', description: 'Warm stone hearth, Christmas tree, and a sleeping ginger tabby.' },
  { id: 'cbn-gingerbread-bakery-scene', title: 'Gingerbread Bakery', category: 'Holiday Baking', description: 'Festive pastry shop glowing with frosted gingerbread houses and treats.' },
  { id: 'cbn-dachshund-sled-scene', title: 'Dachshund Winter Sled', category: 'Weenie Dogs', description: 'Bundle-up dachshunds gliding across a snowy pine-tree lane.' },
  { id: 'cbn-snowglobe-express-scene', title: 'Snowglobe Winter Express', category: 'Christmas', description: 'Miniature holiday steam train chugging inside a carved brass snowglobe.' },
  { id: 'cbn-hot-cocoa-bar-scene', title: 'Hot Cocoa & Marshmallows', category: 'Cozy Winter', description: 'Steaming peppermint cocoa bar topped with toasted marshmallows.' },
  { id: 'cbn-stock-burrito-weenie', title: 'Burrito Blanket Weenie', category: 'Weenie Dogs', description: 'Cozy dachshund tucked into a warm plaid blanket with cocoa.' },
  { id: 'cbn-stock-teacup-hamster', title: 'Teacup Hamster Nap', category: 'Cozy Hamsters', description: 'Tiny hamster snoozing inside a floral porcelain teacup.' },
  { id: 'cbn-stock-cookie-table', title: 'Holiday Cookie Decorating', category: 'Holiday Baking', description: 'Overhead baking table full of iced sugar cookies and sprinkles.' },
  { id: 'cbn-stock-fall-cafe', title: 'Autumn Corner Cafe', category: '2000s Fall', description: 'Warm autumn window booth with spiced lattes and falling leaves.' },
  { id: 'cbn-stock-pumpkin-carving', title: 'Porch Pumpkin Carving', category: '2000s Halloween', description: 'Cozy lantern-lit porch with carved jack-o-lanterns and autumn gourds.' },
];

const allEntries = [...CORE_PAGES];
const seen = new Set(allEntries.map((e) => e.id));

for (const manifestFile of ['track_a_manifest.json']) {
  const mp = path.join(CBN_ASSETS, manifestFile);
  if (!fs.existsSync(mp)) continue;
  const items = JSON.parse(fs.readFileSync(mp, 'utf8'));
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    allEntries.push({
      id: item.id,
      title: item.title,
      category: item.category,
      description: item.description || `${item.category} Color-by-Number illustration.`,
    });
  }
}

const records = [];
for (const entry of allEntries) {
  const dir = path.join(PUB_CBN, entry.id);
  const metaPath = path.join(dir, 'meta.json');
  if (!fs.existsSync(metaPath)) continue;
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  records.push({
    id: entry.id,
    title: entry.title,
    category: entry.category,
    difficulty: meta.tier || 'Detailed',
    description: entry.description,
    kind: 'baked',
    artImageUrl: `/assets/cbn/${entry.id}/art.jpg`,
    thumbUrl: `/assets/cbn/${entry.id}/thumb.webp`,
    stockImageUrl: `/assets/cbn/${entry.id}/art.jpg`,
    referenceColorUrl: `/assets/cbn/${entry.id}/art.jpg`,
    idMapUrl: `/assets/cbn/${entry.id}/idmap.png`,
    metaUrl: `/assets/cbn/${entry.id}/meta.json`,
    regionCount: meta.regions.length,
    palette: meta.palette,
  });
}

const ts = `import type { CbnPaletteEntry } from '../lib/colorByNumber';

export type CbnDifficulty = 'Relaxing' | 'Cozy' | 'Detailed' | 'Masterpiece';

export interface ColorByNumberPageDef {
  id: string;
  title: string;
  category: string;
  difficulty: CbnDifficulty;
  description: string;
  kind: 'baked';
  artImageUrl: string;
  thumbUrl: string;
  stockImageUrl: string;
  referenceColorUrl: string;
  idMapUrl: string;
  metaUrl: string;
  regionCount: number;
  palette: CbnPaletteEntry[];
}

export const COLOR_BY_NUMBER_PAGES: ColorByNumberPageDef[] = ${JSON.stringify(records, null, 2)};
`;

fs.writeFileSync(OUT_TS, ts);
console.log(`Synced ${records.length} Color-by-Number pages to src/collection/colorByNumberPages.ts`);
