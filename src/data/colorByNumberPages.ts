import type { CbnPaletteEntry, VectorCbnShape, VectorCbnSpec } from '../lib/colorByNumber';

export type CbnCategory =
  | 'Christmas'
  | 'Holiday Baking'
  | 'Cute Pets'
  | 'Cozy Winter'
  | '2000s Fall'
  | '2000s Halloween';

export type CbnDifficulty = 'Relaxing' | 'Cozy' | 'Detailed';

export interface ColorByNumberPageDef {
  id: string;
  title: string;
  category: CbnCategory;
  difficulty: CbnDifficulty;
  kind: 'vector' | 'raster-optimized';
  /** Present when kind === 'vector' */
  vectorSpec?: VectorCbnSpec;
  /** Present when kind === 'raster-optimized' */
  stockImageUrl?: string;
  /** Optional aligned colored reference used for gallery preview & palette extraction */
  referenceColorUrl?: string;
  palette: CbnPaletteEntry[];
  previewThumbnailSvg?: string;
}

/**
 * Generates an inline SVG data URL preview (colored silhouette preview) from a VectorCbnSpec
 * so the Color-by-Number library cards render sharp previews instantly at 0ms cost.
 */
export function buildVectorCbnPreviewUrl(spec: VectorCbnSpec, showCompleted = false): string {
  const colorByNum = new Map<number, string>();
  for (const p of spec.palette) colorByNum.set(p.num, p.hex);

  const bgFill = showCompleted ? colorByNum.get(spec.backgroundColorNum) || '#FAF9F7' : '#FAF9F7';
  const shapeEls = spec.shapes
    .map((s) => {
      const fill = s.strokeOnly
        ? 'none'
        : showCompleted
        ? colorByNum.get(s.colorNum) || '#FFFFFF'
        : '#FFFFFF';
      const sw = s.strokeWidth ?? 3.6;
      const stroke = '#1D1B18';

      if (s.kind === 'path' && s.d) {
        return `<path d="${s.d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
      if (s.kind === 'rect') {
        return `<rect x="${s.x ?? 0}" y="${s.y ?? 0}" width="${s.w ?? 0}" height="${s.h ?? 0}" rx="${s.rx ?? 0}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
      }
      if (s.kind === 'circle') {
        return `<circle cx="${s.cx ?? 0}" cy="${s.cy ?? 0}" r="${s.r ?? 10}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
      }
      if (s.kind === 'ellipse') {
        return `<ellipse cx="${s.cx ?? 0}" cy="${s.cy ?? 0}" rx="${s.rx ?? 10}" ry="${s.ry ?? 10}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
      }
      if (s.kind === 'polygon' && s.points) {
        const pts = s.points.map((pt) => `${pt[0]},${pt[1]}`).join(' ');
        return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      }
      return '';
    })
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${spec.width} ${spec.height}"><rect width="${spec.width}" height="${spec.height}" fill="${bgFill}"/>${shapeEls}<rect x="3" y="3" width="${spec.width - 6}" height="${spec.height - 6}" fill="none" stroke="#1D1B18" stroke-width="6"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// ─── 1. Fireside Stockings & Cocoa ────────────────────────────────────────────
const SPEC_FIRESIDE_STOCKINGS: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#EFE4D2', name: 'Warm Cream Wall' },
    { num: 2, hex: '#8A5A3B', name: 'Cedar Mantel' },
    { num: 3, hex: '#7A6F67', name: 'Hearth Stone' },
    { num: 4, hex: '#A5303F', name: 'Cranberry Red' },
    { num: 5, hex: '#235340', name: 'Evergreen Pine' },
    { num: 6, hex: '#E6A83A', name: 'Gilded Gold' },
    { num: 7, hex: '#E36C2D', name: 'Ember Flame' },
    { num: 8, hex: '#2D2724', name: 'Firebox Slate' },
    { num: 9, hex: '#F6F1E7', name: 'Fluffy Cuff' },
    { num: 10, hex: '#5A7B8C', name: 'Winter Blue' },
  ],
  shapes: [
    // Hearth base & brick column
    { kind: 'rect', x: 80, y: 240, w: 740, h: 780, rx: 12, colorNum: 3 },
    // Wooden mantel shelf & trim
    { kind: 'rect', x: 50, y: 200, w: 800, h: 58, rx: 14, colorNum: 2 },
    { kind: 'rect', x: 85, y: 258, w: 730, h: 28, rx: 4, colorNum: 2 },
    // Firebox opening
    { kind: 'path', d: 'M 210 1020 L 210 640 Q 210 510 450 510 Q 690 510 690 640 L 690 1020 Z', colorNum: 8 },
    // Hearth stones along sides & top arch
    { kind: 'rect', x: 96, y: 520, w: 96, h: 110, rx: 10, colorNum: 3 },
    { kind: 'rect', x: 96, y: 646, w: 96, h: 110, rx: 10, colorNum: 3 },
    { kind: 'rect', x: 96, y: 772, w: 96, h: 110, rx: 10, colorNum: 3 },
    { kind: 'rect', x: 708, y: 520, w: 96, h: 110, rx: 10, colorNum: 3 },
    { kind: 'rect', x: 708, y: 646, w: 96, h: 110, rx: 10, colorNum: 3 },
    { kind: 'rect', x: 708, y: 772, w: 96, h: 110, rx: 10, colorNum: 3 },
    // Hearth floor slab & rug
    { kind: 'rect', x: 40, y: 1005, w: 820, h: 55, rx: 12, colorNum: 3 },
    { kind: 'ellipse', cx: 450, cy: 1135, rx: 320, ry: 52, colorNum: 4 },
    { kind: 'ellipse', cx: 450, cy: 1135, rx: 220, ry: 30, colorNum: 6 },
    // Logs & flames inside firebox
    { kind: 'rect', x: 285, y: 920, w: 330, h: 58, rx: 24, colorNum: 2 },
    { kind: 'rect', x: 325, y: 880, w: 250, h: 48, rx: 22, colorNum: 2 },
    { kind: 'path', d: 'M 330 890 C 310 770 390 710 410 620 C 445 680 465 650 475 595 C 515 675 590 740 570 890 Z', colorNum: 7 },
    { kind: 'path', d: 'M 385 890 C 375 805 425 770 448 705 C 475 765 520 800 515 890 Z', colorNum: 6 },
    // Garland on mantel
    { kind: 'path', d: 'M 100 200 Q 275 260 450 205 Q 625 260 800 200 Q 795 160 760 155 Q 610 195 450 165 Q 290 195 140 155 Q 105 160 100 200 Z', colorNum: 5 },
    { kind: 'circle', cx: 210, cy: 192, r: 18, colorNum: 4 },
    { kind: 'circle', cx: 340, cy: 205, r: 18, colorNum: 6 },
    { kind: 'circle', cx: 450, cy: 185, r: 22, colorNum: 4 },
    { kind: 'circle', cx: 560, cy: 205, r: 18, colorNum: 6 },
    { kind: 'circle', cx: 690, cy: 192, r: 18, colorNum: 4 },
    // Candles & cocoa mug on mantel
    { kind: 'rect', x: 145, y: 90, w: 48, h: 85, rx: 8, colorNum: 9 },
    { kind: 'path', d: 'M 169 40 Q 190 66 169 86 Q 148 66 169 40 Z', colorNum: 6 },
    { kind: 'rect', x: 705, y: 90, w: 48, h: 85, rx: 8, colorNum: 9 },
    { kind: 'path', d: 'M 729 40 Q 750 66 729 86 Q 708 66 729 40 Z', colorNum: 6 },
    // Framed wreath portrait above mantel
    { kind: 'rect', x: 335, y: 36, w: 230, h: 120, rx: 14, colorNum: 2 },
    { kind: 'rect', x: 356, y: 54, w: 188, h: 84, rx: 8, colorNum: 10 },
    { kind: 'circle', cx: 450, cy: 96, r: 28, colorNum: 5 },
    // Three Stockings hanging from mantel
    // Stocking 1 (Left - Cranberry)
    { kind: 'path', d: 'M 210 305 L 295 305 L 295 435 C 295 470 335 470 345 505 C 352 532 325 555 292 552 L 222 544 C 192 540 198 485 210 450 Z', colorNum: 4 },
    { kind: 'rect', x: 198, y: 278, w: 110, h: 42, rx: 12, colorNum: 9 },
    { kind: 'circle', cx: 252, cy: 390, r: 20, colorNum: 6 },
    // Stocking 2 (Center - Winter Blue)
    { kind: 'path', d: 'M 405 315 L 495 315 L 495 450 C 495 485 538 485 548 522 C 555 548 528 572 492 568 L 418 560 C 386 556 392 500 405 462 Z', colorNum: 10 },
    { kind: 'rect', x: 392, y: 286, w: 116, h: 44, rx: 12, colorNum: 9 },
    { kind: 'circle', cx: 450, cy: 405, r: 22, colorNum: 9 },
    // Stocking 3 (Right - Evergreen)
    { kind: 'path', d: 'M 605 305 L 690 305 L 690 435 C 690 470 730 470 740 505 C 747 532 720 555 687 552 L 617 544 C 587 540 593 485 605 450 Z', colorNum: 5 },
    { kind: 'rect', x: 593, y: 278, w: 110, h: 42, rx: 12, colorNum: 9 },
    { kind: 'circle', cx: 647, cy: 390, r: 20, colorNum: 4 },
  ],
};

// ─── 2. Frosted Gingerbread Cottage ──────────────────────────────────────────
const SPEC_GINGERBREAD: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#233852', name: 'Winter Night Sky' },
    { num: 2, hex: '#F7F3EB', name: 'Royal Icing Snow' },
    { num: 3, hex: '#B8713C', name: 'Baked Gingerbread' },
    { num: 4, hex: '#8F5027', name: 'Toasted Cookie Trim' },
    { num: 5, hex: '#C6384B', name: 'Peppermint Red' },
    { num: 6, hex: '#2B6E4F', name: 'Spruce Gumdrop' },
    { num: 7, hex: '#F3BE54', name: 'Warm Window Glow' },
    { num: 8, hex: '#E89AB0', name: 'Sugarplum Pink' },
    { num: 9, hex: '#68B4C9', name: 'Frosted Mint' },
  ],
  shapes: [
    // Snowy ground hill
    { kind: 'path', d: 'M 0 920 Q 450 860 900 920 L 900 1200 L 0 1200 Z', colorNum: 2 },
    // Moon & stars
    { kind: 'circle', cx: 740, cy: 145, r: 64, colorNum: 7 },
    { kind: 'circle', cx: 145, cy: 165, r: 20, colorNum: 7 },
    { kind: 'circle', cx: 290, cy: 110, r: 16, colorNum: 2 },
    { kind: 'circle', cx: 560, cy: 115, r: 18, colorNum: 2 },
    // Pine trees flanking cottage
    { kind: 'polygon', points: [[130, 560], [50, 740], [210, 740]], colorNum: 6 },
    { kind: 'polygon', points: [[130, 680], [35, 890], [225, 890]], colorNum: 6 },
    { kind: 'polygon', points: [[770, 560], [690, 740], [850, 740]], colorNum: 6 },
    { kind: 'polygon', points: [[770, 680], [675, 890], [865, 890]], colorNum: 6 },
    // Chimney
    { kind: 'rect', x: 585, y: 280, w: 88, h: 170, rx: 10, colorNum: 4 },
    { kind: 'rect', x: 572, y: 268, w: 114, h: 36, rx: 16, colorNum: 2 },
    // Cottage main body
    { kind: 'path', d: 'M 200 540 L 450 320 L 700 540 L 700 940 L 200 940 Z', colorNum: 3 },
    // Pitched Roof + Icing Snow Drip
    { kind: 'path', d: 'M 145 555 L 450 280 L 755 555 L 718 595 L 450 355 L 182 595 Z', colorNum: 4 },
    { kind: 'path', d: 'M 140 548 L 450 265 L 760 548 Q 735 588 700 562 Q 665 590 630 558 L 450 392 L 270 558 Q 235 590 200 562 Q 165 588 140 548 Z', colorNum: 2 },
    // Candy round attic window
    { kind: 'circle', cx: 450, cy: 465, r: 50, colorNum: 5 },
    { kind: 'circle', cx: 450, cy: 465, r: 34, colorNum: 7 },
    // Gingerbread front door
    { kind: 'path', d: 'M 375 940 L 375 725 Q 375 645 450 645 Q 525 645 525 725 L 525 940 Z', colorNum: 4 },
    { kind: 'path', d: 'M 395 940 L 395 735 Q 395 675 450 675 Q 505 675 505 735 L 505 940 Z', colorNum: 5 },
    { kind: 'circle', cx: 486, cy: 815, r: 14, colorNum: 7 },
    // Twin side windows
    { kind: 'rect', x: 240, y: 690, w: 92, h: 110, rx: 14, colorNum: 7 },
    { kind: 'rect', x: 568, y: 690, w: 92, h: 110, rx: 14, colorNum: 7 },
    // Roof gumdrops & candies
    { kind: 'circle', cx: 315, cy: 490, r: 22, colorNum: 8 },
    { kind: 'circle', cx: 585, cy: 490, r: 22, colorNum: 9 },
    { kind: 'circle', cx: 450, cy: 330, r: 24, colorNum: 5 },
    // Gumdrop stepping-stone path
    { kind: 'path', d: 'M 390 940 Q 350 1070 305 1200 L 595 1200 Q 550 1070 510 940 Z', colorNum: 4 },
    { kind: 'ellipse', cx: 450, cy: 1005, rx: 54, ry: 22, colorNum: 8 },
    { kind: 'ellipse', cx: 450, cy: 1085, rx: 64, ry: 24, colorNum: 9 },
    { kind: 'ellipse', cx: 450, cy: 1165, rx: 72, ry: 24, colorNum: 6 },
    // Candy canes by porch
    { kind: 'rect', x: 265, y: 865, w: 32, h: 105, rx: 16, colorNum: 5 },
    { kind: 'rect', x: 603, y: 865, w: 32, h: 105, rx: 16, colorNum: 9 },
  ],
};

// ─── 3. Dachshund in Holiday Sweater ──────────────────────────────────────────
const SPEC_DACHSHUND_SWEATER: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#DCE7EE', name: 'Soft Frost Backdrop' },
    { num: 2, hex: '#8F5230', name: 'Chestnut Coat' },
    { num: 3, hex: '#D1935A', name: 'Warm Tan Markings' },
    { num: 4, hex: '#B5384B', name: 'Holiday Cranberry' },
    { num: 5, hex: '#235340', name: 'Forest Knit' },
    { num: 6, hex: '#E9B949', name: 'Golden Bell & Trim' },
    { num: 7, hex: '#F6F2EA', name: 'Fluffy Pom & Trim' },
    { num: 8, hex: '#382B24', name: 'Button Eyes & Nose' },
    { num: 9, hex: '#9A7858', name: 'Oak Floor' },
  ],
  shapes: [
    // Oak floor
    { kind: 'rect', x: 0, y: 880, w: 900, h: 320, colorNum: 9 },
    // Rug under pup
    { kind: 'ellipse', cx: 450, cy: 960, rx: 375, ry: 85, colorNum: 4 },
    { kind: 'ellipse', cx: 450, cy: 960, rx: 280, ry: 52, colorNum: 7 },
    // Tail & back legs
    { kind: 'path', d: 'M 695 660 Q 815 585 835 515 Q 845 565 725 700 Z', colorNum: 2 },
    { kind: 'rect', x: 625, y: 780, w: 68, h: 155, rx: 28, colorNum: 2 },
    { kind: 'ellipse', cx: 658, cy: 930, rx: 40, ry: 22, colorNum: 3 },
    // Long body & cozy sweater
    { kind: 'rect', x: 255, y: 585, w: 465, h: 245, rx: 115, colorNum: 5 },
    // Sweater red middle band & collar rib
    { kind: 'rect', x: 360, y: 590, w: 230, h: 235, rx: 12, colorNum: 4 },
    { kind: 'rect', x: 255, y: 585, w: 65, h: 240, rx: 24, colorNum: 7 },
    // Sweater diamond ornaments
    { kind: 'polygon', points: [[475, 645], [515, 705], [475, 765], [435, 705]], colorNum: 6 },
    // Front legs & paws
    { kind: 'rect', x: 285, y: 780, w: 70, h: 165, rx: 28, colorNum: 2 },
    { kind: 'ellipse', cx: 318, cy: 942, rx: 42, ry: 22, colorNum: 3 },
    // Neck & Head
    { kind: 'ellipse', cx: 245, cy: 480, rx: 135, ry: 122, colorNum: 2 },
    // Snout & cheeks
    { kind: 'ellipse', cx: 145, cy: 510, rx: 92, ry: 58, colorNum: 3 },
    { kind: 'ellipse', cx: 82, cy: 492, rx: 26, ry: 20, colorNum: 8 },
    // Eye & brow dot
    { kind: 'circle', cx: 205, cy: 450, r: 22, colorNum: 8 },
    { kind: 'ellipse', cx: 205, cy: 410, rx: 20, ry: 11, colorNum: 3 },
    // Floppy Dachshund Ear
    { kind: 'path', d: 'M 280 420 Q 375 415 385 535 Q 388 640 315 640 Q 255 640 262 520 Z', colorNum: 2 },
    // Santa Hat on head
    { kind: 'path', d: 'M 185 375 Q 255 215 385 265 Q 325 325 320 385 Z', colorNum: 4 },
    { kind: 'rect', x: 165, y: 358, w: 175, h: 42, rx: 20, colorNum: 7 },
    { kind: 'circle', cx: 398, cy: 278, r: 30, colorNum: 7 },
    // Collar + golden jingle bell
    { kind: 'circle', cx: 235, cy: 610, r: 26, colorNum: 6 },
    // Gift boxes on right
    { kind: 'rect', x: 645, y: 985, w: 145, h: 130, rx: 12, colorNum: 5 },
    { kind: 'rect', x: 702, y: 985, w: 32, h: 130, colorNum: 6 },
    { kind: 'rect', x: 645, y: 1032, w: 145, h: 30, colorNum: 6 },
    { kind: 'rect', x: 120, y: 1005, w: 130, h: 115, rx: 12, colorNum: 6 },
    { kind: 'rect', x: 170, y: 1005, w: 28, h: 115, colorNum: 4 },
  ],
};

// ─── 4. Teacup Marshmallow Hamster ────────────────────────────────────────────
const SPEC_TEACUP_HAMSTER: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#F3E4E8', name: 'Sugarplum Wall' },
    { num: 2, hex: '#E3B478', name: 'Golden Hamster' },
    { num: 3, hex: '#FAF5EC', name: 'Cream Belly & Mallow' },
    { num: 4, hex: '#F2A3B0', name: 'Rosy Cheeks & Ears' },
    { num: 5, hex: '#286655', name: 'Ceramic Spruce Mug' },
    { num: 6, hex: '#C23D4E', name: 'Candy Cane Stripe' },
    { num: 7, hex: '#7A4C33', name: 'Rich Hot Cocoa' },
    { num: 8, hex: '#D9A043', name: 'Gilded Rim' },
    { num: 9, hex: '#2D2724', name: 'Bright Eyes' },
  ],
  shapes: [
    // Tabletop & doily
    { kind: 'rect', x: 0, y: 890, w: 900, h: 310, colorNum: 8 },
    { kind: 'ellipse', cx: 450, cy: 960, rx: 350, ry: 95, colorNum: 3 },
    // Mug handle
    { kind: 'path', d: 'M 655 620 C 785 620 790 830 645 840 L 645 785 C 725 780 725 670 655 670 Z', colorNum: 5 },
    // Cocoa rim & liquid
    { kind: 'ellipse', cx: 440, cy: 560, rx: 235, ry: 72, colorNum: 8 },
    { kind: 'ellipse', cx: 440, cy: 570, rx: 210, ry: 55, colorNum: 7 },
    // Chubby Hamster inside cup!
    { kind: 'ellipse', cx: 440, cy: 465, rx: 145, ry: 132, colorNum: 2 },
    // Ears
    { kind: 'circle', cx: 328, cy: 352, r: 44, colorNum: 2 },
    { kind: 'circle', cx: 328, cy: 354, r: 24, colorNum: 4 },
    { kind: 'circle', cx: 552, cy: 352, r: 44, colorNum: 2 },
    { kind: 'circle', cx: 552, cy: 354, r: 24, colorNum: 4 },
    // Cream cheeks / muzzle
    { kind: 'ellipse', cx: 440, cy: 510, rx: 95, ry: 68, colorNum: 3 },
    { kind: 'circle', cx: 365, cy: 490, r: 26, colorNum: 4 },
    { kind: 'circle', cx: 515, cy: 490, r: 26, colorNum: 4 },
    // Eyes & tiny nose
    { kind: 'circle', cx: 392, cy: 442, r: 18, colorNum: 9 },
    { kind: 'circle', cx: 488, cy: 442, r: 18, colorNum: 9 },
    { kind: 'ellipse', cx: 440, cy: 474, rx: 16, ry: 11, colorNum: 4 },
    // Paws holding mug rim
    { kind: 'ellipse', cx: 360, cy: 575, rx: 32, ry: 24, colorNum: 3 },
    { kind: 'ellipse', cx: 520, cy: 575, rx: 32, ry: 24, colorNum: 3 },
    // Marshmallows floating
    { kind: 'rect', x: 255, y: 530, w: 62, h: 48, rx: 16, colorNum: 3 },
    { kind: 'rect', x: 565, y: 525, w: 62, h: 48, rx: 16, colorNum: 3 },
    // Mug body in front of cocoa bottom
    { kind: 'path', d: 'M 205 568 Q 440 635 675 568 L 655 895 Q 440 965 225 895 Z', colorNum: 5 },
    // Decorative mug stripes & heart medallion
    { kind: 'path', d: 'M 215 655 Q 440 715 665 655 L 660 705 Q 440 765 220 705 Z', colorNum: 6 },
    { kind: 'circle', cx: 440, cy: 790, r: 58, colorNum: 3 },
    { kind: 'path', d: 'M 440 822 C 395 790 398 755 422 752 C 434 750 440 762 440 766 C 440 762 446 750 458 752 C 482 755 485 790 440 822 Z', colorNum: 6 },
    // Candy cane resting on saucer
    { kind: 'path', d: 'M 145 965 L 265 965 L 265 1005 L 145 1005 Z', colorNum: 6 },
    { kind: 'rect', x: 175, y: 965, w: 28, h: 40, colorNum: 3 },
    { kind: 'rect', x: 225, y: 965, w: 24, h: 40, colorNum: 3 },
  ],
};

// ─── 5. Snowglobe Winter Village ──────────────────────────────────────────────
const SPEC_SNOWGLOBE: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#EAE3D5', name: 'Parchment Backdrop' },
    { num: 2, hex: '#284563', name: 'Midnight Dome Sky' },
    { num: 3, hex: '#F4F7FA', name: 'Snowdrift White' },
    { num: 4, hex: '#6E452B', name: 'Mahogany Stand' },
    { num: 5, hex: '#D9A441', name: 'Brass Plaque & Windows' },
    { num: 6, hex: '#B83948', name: 'Cabin Red' },
    { num: 7, hex: '#285A43', name: 'Alpine Pine' },
    { num: 8, hex: '#88B4CC', name: 'Ice Rim' },
  ],
  shapes: [
    // Wooden stand base
    { kind: 'path', d: 'M 190 1055 L 245 875 L 655 875 L 710 1055 Q 450 1105 190 1055 Z', colorNum: 4 },
    { kind: 'rect', x: 330, y: 940, w: 240, h: 72, rx: 14, colorNum: 5 },
    // Glass globe outer & sky
    { kind: 'circle', cx: 450, cy: 500, r: 375, colorNum: 8 },
    { kind: 'circle', cx: 450, cy: 500, r: 350, colorNum: 2 },
    // Snow hills inside globe
    { kind: 'path', d: 'M 125 630 Q 280 565 450 615 Q 630 565 775 630 A 350 350 0 0 1 125 630 Z', colorNum: 3 },
    // Moon & giant snowflakes inside dome
    { kind: 'circle', cx: 635, cy: 295, r: 46, colorNum: 5 },
    { kind: 'circle', cx: 270, cy: 270, r: 18, colorNum: 3 },
    { kind: 'circle', cx: 420, cy: 225, r: 16, colorNum: 3 },
    { kind: 'circle', cx: 520, cy: 350, r: 15, colorNum: 3 },
    // Pine trees
    { kind: 'polygon', points: [[220, 440], [160, 610], [280, 610]], colorNum: 7 },
    { kind: 'polygon', points: [[680, 430], [615, 610], [745, 610]], colorNum: 7 },
    // Left Cozy Cottage
    { kind: 'rect', x: 270, y: 520, w: 160, h: 135, rx: 8, colorNum: 6 },
    { kind: 'polygon', points: [[245, 525], [350, 425], [455, 525]], colorNum: 3 },
    { kind: 'rect', x: 325, y: 575, w: 50, h: 80, rx: 6, colorNum: 5 },
    // Right Tall Chapel/House
    { kind: 'rect', x: 465, y: 475, w: 155, h: 180, rx: 8, colorNum: 5 },
    { kind: 'polygon', points: [[445, 480], [542, 365], [640, 480]], colorNum: 6 },
    { kind: 'rect', x: 518, y: 555, w: 50, h: 100, rx: 12, colorNum: 4 },
    // Brass collar ring
    { kind: 'rect', x: 220, y: 845, w: 460, h: 42, rx: 18, colorNum: 5 },
  ],
};

// ─── 6. Tabletop Christmas Tree ───────────────────────────────────────────────
const SPEC_CHRISTMAS_TREE: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#F3ECE0', name: 'Warm Cream Room' },
    { num: 2, hex: '#1F543D', name: 'Deep Pine Needle' },
    { num: 3, hex: '#397B59', name: 'Mistletoe Bough' },
    { num: 4, hex: '#C03546', name: 'Ornament Ruby' },
    { num: 5, hex: '#E8B244', name: 'Starlight Gold' },
    { num: 6, hex: '#5D8AA8', name: 'Frost Blue' },
    { num: 7, hex: '#7A4C30', name: 'Wooden Stand' },
    { num: 8, hex: '#D98695', name: 'Rose Berry' },
  ],
  shapes: [
    // Floor shadow & pot/stand
    { kind: 'ellipse', cx: 450, cy: 1040, rx: 320, ry: 60, colorNum: 6 },
    { kind: 'path', d: 'M 365 895 L 535 895 L 515 1035 L 385 1035 Z', colorNum: 7 },
    { kind: 'rect', x: 345, y: 875, w: 210, h: 36, rx: 10, colorNum: 4 },
    // Tier 1 (Bottom wide boughs)
    { kind: 'polygon', points: [[450, 560], [135, 880], [765, 880]], colorNum: 2 },
    // Tier 2 (Mid boughs)
    { kind: 'polygon', points: [[450, 360], [185, 660], [715, 660]], colorNum: 3 },
    // Tier 3 (Top boughs)
    { kind: 'polygon', points: [[450, 175], [250, 440], [650, 440]], colorNum: 2 },
    // Star Topper
    { kind: 'polygon', points: [[450, 55], [476, 125], [550, 125], [492, 168], [514, 238], [450, 195], [386, 238], [408, 168], [350, 125], [424, 125]], colorNum: 5 },
    // Garland ribbons
    { kind: 'path', d: 'M 300 385 Q 450 455 600 385 L 615 415 Q 450 488 285 415 Z', colorNum: 5 },
    { kind: 'path', d: 'M 220 605 Q 450 695 680 605 L 698 638 Q 450 732 202 638 Z', colorNum: 5 },
    // Ornaments
    { kind: 'circle', cx: 450, cy: 330, r: 28, colorNum: 4 },
    { kind: 'circle', cx: 345, cy: 520, r: 30, colorNum: 8 },
    { kind: 'circle', cx: 555, cy: 520, r: 30, colorNum: 6 },
    { kind: 'circle', cx: 450, cy: 570, r: 32, colorNum: 4 },
    { kind: 'circle', cx: 280, cy: 765, r: 34, colorNum: 4 },
    { kind: 'circle', cx: 450, cy: 790, r: 36, colorNum: 6 },
    { kind: 'circle', cx: 620, cy: 765, r: 34, colorNum: 8 },
    // Presents under tree
    { kind: 'rect', x: 145, y: 940, w: 165, h: 145, rx: 12, colorNum: 4 },
    { kind: 'rect', x: 212, y: 940, w: 32, h: 145, colorNum: 5 },
    { kind: 'rect', x: 590, y: 950, w: 165, h: 135, rx: 12, colorNum: 3 },
    { kind: 'rect', x: 656, y: 950, w: 32, h: 135, colorNum: 8 },
  ],
};

// ─── 7. Golden Pumpkin Autumn Porch (2000s Fall) ──────────────────────────────
const SPEC_AUTUMN_PUMPKINS: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#384664', name: 'Crisp October Dusk' },
    { num: 2, hex: '#DF732B', name: 'Pumpkin Spice' },
    { num: 3, hex: '#C25124', name: 'Burnt Sienna' },
    { num: 4, hex: '#EEB248', name: 'Golden Gourd' },
    { num: 5, hex: '#5D703A', name: 'Sage Stem' },
    { num: 6, hex: '#8F603B', name: 'Porch Plank' },
    { num: 7, hex: '#B93E38', name: 'Maple Leaf Red' },
    { num: 8, hex: '#F5E7CE', name: 'Harvest Moon' },
  ],
  shapes: [
    // Porch floor & steps
    { kind: 'rect', x: 0, y: 780, w: 900, h: 160, colorNum: 6 },
    { kind: 'rect', x: 0, y: 940, w: 900, h: 130, colorNum: 3 },
    { kind: 'rect', x: 0, y: 1070, w: 900, h: 130, colorNum: 6 },
    // Harvest moon
    { kind: 'circle', cx: 700, cy: 195, r: 92, colorNum: 8 },
    // Back Tall Gourd
    { kind: 'ellipse', cx: 610, cy: 615, rx: 145, ry: 170, colorNum: 4 },
    { kind: 'ellipse', cx: 610, cy: 615, rx: 75, ry: 168, colorNum: 2 },
    { kind: 'path', d: 'M 592 455 Q 605 395 645 385 L 660 415 Q 635 425 630 455 Z', colorNum: 5 },
    // Center Big Pumpkin (ribbed into 3 tappable panels!)
    { kind: 'ellipse', cx: 380, cy: 695, rx: 195, ry: 155, colorNum: 3 },
    { kind: 'ellipse', cx: 380, cy: 695, rx: 128, ry: 154, colorNum: 2 },
    { kind: 'ellipse', cx: 380, cy: 695, rx: 58, ry: 152, colorNum: 4 },
    { kind: 'path', d: 'M 362 550 Q 370 485 405 468 L 425 495 Q 402 512 400 550 Z', colorNum: 5 },
    // Small Front Pumpkin
    { kind: 'ellipse', cx: 650, cy: 830, rx: 115, ry: 92, colorNum: 2 },
    { kind: 'ellipse', cx: 650, cy: 830, rx: 50, ry: 90, colorNum: 4 },
    { kind: 'rect', x: 636, y: 715, w: 28, h: 32, rx: 6, colorNum: 5 },
    // Cozy Lantern on left
    { kind: 'rect', x: 100, y: 540, w: 120, h: 190, rx: 14, colorNum: 5 },
    { kind: 'rect', x: 122, y: 575, w: 76, h: 120, rx: 8, colorNum: 8 },
    { kind: 'polygon', points: [[88, 542], [160, 470], [232, 542]], colorNum: 3 },
    // Scattered Maple Leaves
    { kind: 'circle', cx: 190, cy: 995, r: 34, colorNum: 7 },
    { kind: 'circle', cx: 440, cy: 1005, r: 36, colorNum: 4 },
    { kind: 'circle', cx: 745, cy: 995, r: 34, colorNum: 7 },
  ],
};

// ─── 8. Spooky Moonlit Jack-o'-Lanterns (2000s Halloween) ─────────────────────
const SPEC_HALLOWEEN_JACKS: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#281F44', name: 'Twilight Plum Sky' },
    { num: 2, hex: '#F3C85A', name: 'Full Harvest Moon' },
    { num: 3, hex: '#E46E25', name: 'Carved Pumpkin' },
    { num: 4, hex: '#FFF099', name: 'Candlelight Glow' },
    { num: 5, hex: '#4F356E', name: 'Witch Hat Violet' },
    { num: 6, hex: '#34493C', name: 'Midnight Moss' },
    { num: 7, hex: '#242028', name: 'Silhouetted Bats' },
    { num: 8, hex: '#8865A8', name: 'Buckle Lavender' },
  ],
  shapes: [
    // Rolling hills
    { kind: 'path', d: 'M 0 820 Q 450 755 900 820 L 900 1200 L 0 1200 Z', colorNum: 6 },
    // Huge Full Moon
    { kind: 'circle', cx: 450, cy: 360, r: 215, colorNum: 2 },
    // Flying bats across moon
    { kind: 'path', d: 'M 330 280 Q 360 250 390 275 Q 420 250 450 280 Q 415 292 390 286 Q 365 292 330 280 Z', colorNum: 7 },
    { kind: 'path', d: 'M 510 340 Q 535 315 560 335 Q 585 315 610 340 Q 580 350 560 345 Q 540 350 510 340 Z', colorNum: 7 },
    // Hero Center Jack-o'-Lantern
    { kind: 'ellipse', cx: 450, cy: 790, rx: 210, ry: 165, colorNum: 3 },
    // Glowing eyes, nose & grin
    { kind: 'polygon', points: [[345, 755], [395, 710], [415, 765]], colorNum: 4 },
    { kind: 'polygon', points: [[555, 755], [505, 710], [485, 765]], colorNum: 4 },
    { kind: 'polygon', points: [[450, 775], [426, 810], [474, 810]], colorNum: 4 },
    { kind: 'path', d: 'M 340 835 Q 450 915 560 835 Q 520 875 450 875 Q 380 875 340 835 Z', colorNum: 4 },
    // Witch Hat perched on the Jack-o'-Lantern!
    { kind: 'ellipse', cx: 450, cy: 645, rx: 195, ry: 34, colorNum: 5 },
    { kind: 'polygon', points: [[340, 642], [455, 435], [555, 642]], colorNum: 5 },
    { kind: 'rect', x: 368, y: 598, w: 164, h: 32, rx: 8, colorNum: 8 },
    // Side mini pumpkin
    { kind: 'ellipse', cx: 185, cy: 905, rx: 108, ry: 85, colorNum: 3 },
    { kind: 'polygon', points: [[140, 895], [168, 868], [180, 902]], colorNum: 4 },
    { kind: 'polygon', points: [[230, 895], [202, 868], [190, 902]], colorNum: 4 },
    // Candy bucket on right
    { kind: 'path', d: 'M 640 835 L 790 835 L 770 985 L 660 985 Z', colorNum: 5 },
    { kind: 'rect', x: 630, y: 815, w: 170, h: 32, rx: 14, colorNum: 8 },
  ],
};

// ─── 9. Festive Holly Wreath & Jingle Bells ───────────────────────────────────
const SPEC_HOLLY_WREATH: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#F3ECE2', name: 'Warm Cream Door' },
    { num: 2, hex: '#235941', name: 'Evergreen Pine' },
    { num: 3, hex: '#467D5D', name: 'Holly Leaf' },
    { num: 4, hex: '#B93446', name: 'Velvet Ribbon Red' },
    { num: 5, hex: '#E4B143', name: 'Brass Jingle Bells' },
    { num: 6, hex: '#886142', name: 'Door Panel Trim' },
    { num: 7, hex: '#F6E5B9', name: 'Bell Highlight' },
  ],
  shapes: [
    // Wood door panel inset
    { kind: 'rect', x: 75, y: 75, w: 750, h: 1050, rx: 18, colorNum: 6 },
    { kind: 'rect', x: 115, y: 115, w: 670, h: 970, rx: 12, colorNum: 1 },
    // Outer wreath ring
    { kind: 'circle', cx: 450, cy: 520, r: 285, colorNum: 2 },
    { kind: 'circle', cx: 450, cy: 520, r: 210, colorNum: 3 },
    { kind: 'circle', cx: 450, cy: 520, r: 145, colorNum: 1 },
    // Decorative berry clusters around wreath
    { kind: 'circle', cx: 230, cy: 400, r: 24, colorNum: 4 },
    { kind: 'circle', cx: 205, cy: 560, r: 24, colorNum: 4 },
    { kind: 'circle', cx: 295, cy: 710, r: 24, colorNum: 4 },
    { kind: 'circle', cx: 670, cy: 400, r: 24, colorNum: 4 },
    { kind: 'circle', cx: 695, cy: 560, r: 24, colorNum: 4 },
    { kind: 'circle', cx: 605, cy: 710, r: 24, colorNum: 4 },
    // Twin brass bells hanging inside center
    { kind: 'path', d: 'M 370 505 Q 370 435 415 435 Q 460 435 460 505 L 478 565 L 352 565 Z', colorNum: 5 },
    { kind: 'circle', cx: 415, cy: 580, r: 18, colorNum: 7 },
    { kind: 'path', d: 'M 445 520 Q 445 450 490 450 Q 535 450 535 520 L 553 580 L 427 580 Z', colorNum: 5 },
    { kind: 'circle', cx: 490, cy: 595, r: 18, colorNum: 7 },
    // Big velvet bow at bottom/top of wreath
    { kind: 'path', d: 'M 410 765 L 330 980 L 405 945 L 445 815 Z', colorNum: 4 },
    { kind: 'path', d: 'M 490 765 L 570 980 L 495 945 L 455 815 Z', colorNum: 4 },
    { kind: 'path', d: 'M 435 760 C 315 670 250 755 290 820 C 325 875 415 805 435 785 Z', colorNum: 4 },
    { kind: 'path', d: 'M 465 760 C 585 670 650 755 610 820 C 575 875 485 805 465 785 Z', colorNum: 4 },
    { kind: 'circle', cx: 450, cy: 775, r: 40, colorNum: 4 },
  ],
};

// ─── 10. Cinnamon Roll & Peppermint Cocoa (Holiday Baking) ────────────────────
const SPEC_BAKING_FLATLAY: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#F3EAE0', name: 'Linen Tablecloth' },
    { num: 2, hex: '#C98A53', name: 'Baked Brioche' },
    { num: 3, hex: '#945229', name: 'Cinnamon Swirl' },
    { num: 4, hex: '#FAF6F0', name: 'Vanilla Glaze' },
    { num: 5, hex: '#BD384A', name: 'Cranberry Ceramic' },
    { num: 6, hex: '#5D3724', name: 'Hot Chocolate' },
    { num: 7, hex: '#2B684B', name: 'Holly Garnish' },
    { num: 8, hex: '#E6AE46', name: 'Gold Rim & Spoon' },
  ],
  shapes: [
    // Plate under Cinnamon Roll
    { kind: 'circle', cx: 450, cy: 420, r: 295, colorNum: 8 },
    { kind: 'circle', cx: 450, cy: 420, r: 255, colorNum: 4 },
    // Cinnamon Roll outer ring + inner spiral rings
    { kind: 'circle', cx: 450, cy: 420, r: 190, colorNum: 2 },
    { kind: 'circle', cx: 450, cy: 420, r: 138, colorNum: 3 },
    { kind: 'circle', cx: 450, cy: 420, r: 92, colorNum: 2 },
    { kind: 'circle', cx: 450, cy: 420, r: 46, colorNum: 3 },
    // Drizzled vanilla icing blobs
    { kind: 'path', d: 'M 335 300 Q 450 250 565 315 Q 520 355 450 335 Q 375 355 335 300 Z', colorNum: 4 },
    { kind: 'path', d: 'M 340 505 Q 450 555 560 500 Q 525 465 450 480 Q 375 465 340 505 Z', colorNum: 4 },
    // Overhead Cocoa Mug below plate
    { kind: 'rect', x: 520, y: 845, w: 120, h: 52, rx: 24, colorNum: 5 },
    { kind: 'circle', cx: 365, cy: 870, r: 185, colorNum: 5 },
    { kind: 'circle', cx: 365, cy: 870, r: 152, colorNum: 6 },
    // Marshmallows in mug
    { kind: 'rect', x: 280, y: 800, w: 56, h: 52, rx: 14, colorNum: 4 },
    { kind: 'rect', x: 368, y: 785, w: 56, h: 52, rx: 14, colorNum: 4 },
    { kind: 'rect', x: 330, y: 875, w: 56, h: 52, rx: 14, colorNum: 4 },
    // Gingerbread star cookie & holly on right
    { kind: 'polygon', points: [[720, 740], [744, 800], [808, 800], [756, 838], [776, 900], [720, 862], [664, 900], [684, 838], [632, 800], [696, 800]], colorNum: 2 },
    { kind: 'circle', cx: 700, cy: 1015, r: 42, colorNum: 7 },
    { kind: 'circle', cx: 765, cy: 1030, r: 22, colorNum: 5 },
  ],
};

// ─── 11. Northern Lights Cozy Cabin ───────────────────────────────────────────
const SPEC_AURORA_CABIN: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#1C2C4A', name: 'Arctic Night Sky' },
    { num: 2, hex: '#54D6A8', name: 'Aurora Mint Ribbon' },
    { num: 3, hex: '#7F78D2', name: 'Aurora Violet' },
    { num: 4, hex: '#F3F7FB', name: 'Fresh Snowdrift' },
    { num: 5, hex: '#7A4D32', name: 'Log Cabin Timber' },
    { num: 6, hex: '#F5C453', name: 'Warm Cabin Glow' },
    { num: 7, hex: '#245242', name: 'Spruce Forest' },
    { num: 8, hex: '#B93E4A', name: 'Cabin Door Red' },
  ],
  shapes: [
    // Aurora ribbons across sky
    { kind: 'path', d: 'M 0 185 Q 240 95 470 200 Q 690 295 900 165 L 900 285 Q 690 410 470 315 Q 240 215 0 300 Z', colorNum: 2 },
    { kind: 'path', d: 'M 0 305 Q 240 215 470 320 Q 690 415 900 285 L 900 375 Q 690 500 470 405 Q 240 305 0 390 Z', colorNum: 3 },
    // Snowy mountains behind cabin
    { kind: 'polygon', points: [[0, 740], [220, 440], [450, 740]], colorNum: 4 },
    { kind: 'polygon', points: [[340, 740], [640, 410], [900, 740]], colorNum: 4 },
    // Snow ground
    { kind: 'path', d: 'M 0 790 Q 450 735 900 790 L 900 1200 L 0 1200 Z', colorNum: 4 },
    // Pines
    { kind: 'polygon', points: [[120, 565], [40, 795], [200, 795]], colorNum: 7 },
    { kind: 'polygon', points: [[785, 545], [700, 795], [870, 795]], colorNum: 7 },
    // Cabin Chimney & Smoke
    { kind: 'rect', x: 560, y: 550, w: 68, h: 140, rx: 8, colorNum: 5 },
    // Log Cabin walls & snow roof
    { kind: 'rect', x: 250, y: 715, w: 400, h: 250, rx: 10, colorNum: 5 },
    { kind: 'polygon', points: [[205, 725], [450, 520], [695, 725]], colorNum: 4 },
    // Door & glowing windows
    { kind: 'rect', x: 405, y: 815, w: 90, h: 150, rx: 10, colorNum: 8 },
    { kind: 'rect', x: 290, y: 790, w: 82, h: 82, rx: 10, colorNum: 6 },
    { kind: 'rect', x: 528, y: 790, w: 82, h: 82, rx: 10, colorNum: 6 },
    // Snowy path
    { kind: 'path', d: 'M 405 965 Q 375 1085 335 1200 L 565 1200 Q 525 1085 495 965 Z', colorNum: 3 },
  ],
};

// ─── 12. Poinsettia & Candle Centerpiece ─────────────────────────────────────
const SPEC_POINSETTIA_CANDLES: VectorCbnSpec = {
  width: 900,
  height: 1200,
  backgroundColorNum: 1,
  palette: [
    { num: 1, hex: '#F3ECE2', name: 'Linen Backdrop' },
    { num: 2, hex: '#BA2E42', name: 'Poinsettia Crimson' },
    { num: 3, hex: '#DF586A', name: 'Inner Petal Rose' },
    { num: 4, hex: '#245840', name: 'Evergreen Leaf' },
    { num: 5, hex: '#E6AE3C', name: 'Brass & Flame Gold' },
    { num: 6, hex: '#FAF5EC', name: 'Beeswax Taper' },
    { num: 7, hex: '#7A5438', name: 'Walnut Table' },
  ],
  shapes: [
    // Walnut table
    { kind: 'rect', x: 0, y: 885, w: 900, h: 315, colorNum: 7 },
    // Back Evergreen leaves
    { kind: 'ellipse', cx: 235, cy: 700, rx: 145, ry: 68, colorNum: 4 },
    { kind: 'ellipse', cx: 665, cy: 700, rx: 145, ry: 68, colorNum: 4 },
    { kind: 'ellipse', cx: 450, cy: 845, rx: 175, ry: 72, colorNum: 4 },
    // Left, Center, Right Beeswax Candles + Brass Holders
    { kind: 'rect', x: 245, y: 310, w: 68, h: 330, rx: 14, colorNum: 6 },
    { kind: 'path', d: 'M 279 205 Q 312 255 279 298 Q 246 255 279 205 Z', colorNum: 5 },
    { kind: 'rect', x: 416, y: 195, w: 68, h: 420, rx: 14, colorNum: 6 },
    { kind: 'path', d: 'M 450 95 Q 484 145 450 185 Q 416 145 450 95 Z', colorNum: 5 },
    { kind: 'rect', x: 587, y: 310, w: 68, h: 330, rx: 14, colorNum: 6 },
    { kind: 'path', d: 'M 621 205 Q 654 255 621 298 Q 588 255 621 205 Z', colorNum: 5 },
    // Brass bowl base
    { kind: 'path', d: 'M 210 835 L 690 835 L 645 945 Q 450 985 255 945 Z', colorNum: 5 },
    // Big Poinsettia outer petals
    { kind: 'ellipse', cx: 310, cy: 645, rx: 120, ry: 62, colorNum: 2 },
    { kind: 'ellipse', cx: 590, cy: 645, rx: 120, ry: 62, colorNum: 2 },
    { kind: 'ellipse', cx: 340, cy: 790, rx: 125, ry: 62, colorNum: 2 },
    { kind: 'ellipse', cx: 560, cy: 790, rx: 125, ry: 62, colorNum: 2 },
    // Inner rosette petals
    { kind: 'ellipse', cx: 450, cy: 605, rx: 64, ry: 108, colorNum: 3 },
    { kind: 'ellipse', cx: 365, cy: 715, rx: 98, ry: 56, colorNum: 3 },
    { kind: 'ellipse', cx: 535, cy: 715, rx: 98, ry: 56, colorNum: 3 },
    // Golden poinsettia center cluster
    { kind: 'circle', cx: 450, cy: 715, r: 44, colorNum: 5 },
  ],
};

// Shared cozy palettes for Tap-to-Color Optimized Stock Editions
const PALETTE_CHRISTMAS_COZY: CbnPaletteEntry[] = [
  { num: 1, hex: '#EFE8DB', name: 'Soft Paper Cream' },
  { num: 2, hex: '#B5384B', name: 'Cranberry Red' },
  { num: 3, hex: '#245841', name: 'Evergreen Pine' },
  { num: 4, hex: '#E3A740', name: 'Candlelight Gold' },
  { num: 5, hex: '#885639', name: 'Warm Cedar' },
  { num: 6, hex: '#6389A3', name: 'Frost Blue' },
  { num: 7, hex: '#E0828D', name: 'Holly Berry Pink' },
  { num: 8, hex: '#587F67', name: 'Mistletoe Sage' },
  { num: 9, hex: '#C67D4B', name: 'Gingerbread Tan' },
  { num: 10, hex: '#38465D', name: 'Winter Midnight' },
];

const PALETTE_BAKING_SWEET: CbnPaletteEntry[] = [
  { num: 1, hex: '#F3ECE2', name: 'Flour Cream' },
  { num: 2, hex: '#C6824B', name: 'Golden Crust' },
  { num: 3, hex: '#C23D4E', name: 'Berry Jam' },
  { num: 4, hex: '#4C7A62', name: 'Mint Icing' },
  { num: 5, hex: '#ECAEC0', name: 'Sugarplum Frosting' },
  { num: 6, hex: '#7A4C32', name: 'Cocoa Chocolate' },
  { num: 7, hex: '#EAB64D', name: 'Honey Butter' },
  { num: 8, hex: '#72A6BE', name: 'Retro Ceramic Blue' },
];

const PALETTE_FALL_COZY: CbnPaletteEntry[] = [
  { num: 1, hex: '#EFE4D2', name: 'Warm Cream' },
  { num: 2, hex: '#DF732B', name: 'Pumpkin Spice' },
  { num: 3, hex: '#9A3832', name: 'Cider Berry' },
  { num: 4, hex: '#E6AE46', name: 'Harvest Gold' },
  { num: 5, hex: '#587042', name: 'Olive Sage' },
  { num: 6, hex: '#7A4C32', name: 'Espresso Brown' },
  { num: 7, hex: '#506B82', name: 'Denim Blue' },
  { num: 8, hex: '#D49A7A', name: 'Soft Peach' },
];

export const COLOR_BY_NUMBER_PAGES: ColorByNumberPageDef[] = [
  // ─── Detailed Storybook Color-by-Number Scenes ──────────────────────────────
  {
    id: 'cbn-cozy-fireplace-scene',
    title: 'Cozy Christmas Fireplace & Tree',
    category: 'Christmas',
    difficulty: 'Detailed',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/cbn/cbn_cozy_fireplace.jpg',
    referenceColorUrl: '/src/assets/cbn/cbn_cozy_fireplace.jpg',
    palette: PALETTE_CHRISTMAS_COZY,
  },
  {
    id: 'cbn-gingerbread-bakery-scene',
    title: 'Gingerbread Bakery Counter',
    category: 'Holiday Baking',
    difficulty: 'Detailed',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/cbn/cbn_gingerbread_bakery.jpg',
    referenceColorUrl: '/src/assets/cbn/cbn_gingerbread_bakery.jpg',
    palette: PALETTE_BAKING_SWEET,
  },
  {
    id: 'cbn-dachshund-sled-scene',
    title: 'Dachshund Sled & Snowman',
    category: 'Cute Pets',
    difficulty: 'Cozy',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/cbn/cbn_dachshund_sled.jpg',
    referenceColorUrl: '/src/assets/cbn/cbn_dachshund_sled.jpg',
    palette: PALETTE_CHRISTMAS_COZY,
  },
  {
    id: 'cbn-snowglobe-express-scene',
    title: 'Snowglobe Winter Express',
    category: 'Cozy Winter',
    difficulty: 'Detailed',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/cbn/cbn_snowglobe_express.jpg',
    referenceColorUrl: '/src/assets/cbn/cbn_snowglobe_express.jpg',
    palette: PALETTE_CHRISTMAS_COZY,
  },
  {
    id: 'cbn-hot-cocoa-bar-scene',
    title: 'Peppermint Hot Cocoa Bar',
    category: 'Holiday Baking',
    difficulty: 'Cozy',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/cbn/cbn_cocoa_bar.jpg',
    referenceColorUrl: '/src/assets/cbn/cbn_cocoa_bar.jpg',
    palette: PALETTE_BAKING_SWEET,
  },
  // ─── Tap-to-Color Optimized Stock Editions (Paired with Color Guides) ───────
  {
    id: 'cbn-stock-burrito-weenie',
    title: 'Blanket-Burrito Dachshund (Tap-Optimized)',
    category: 'Cute Pets',
    difficulty: 'Detailed',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/images/weenie_burrito_blanket_cocoa.jpg',
    referenceColorUrl: '/src/assets/cbn/ref_weenie_burrito.jpg',
    palette: PALETTE_CHRISTMAS_COZY,
  },
  {
    id: 'cbn-stock-teacup-hamster',
    title: 'Teacup Marshmallow Hamster (Tap-Optimized)',
    category: 'Cute Pets',
    difficulty: 'Detailed',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/images/hamster_teacup_christmas.jpg',
    referenceColorUrl: '/src/assets/cbn/ref_hamster_teacup.jpg',
    palette: PALETTE_BAKING_SWEET,
  },
  {
    id: 'cbn-stock-cookie-table',
    title: 'Sugar Cookie Decorating (Tap-Optimized)',
    category: 'Holiday Baking',
    difficulty: 'Detailed',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/images/bake_cookie_decorating_table.jpg',
    referenceColorUrl: '/src/assets/cbn/ref_bake_cookies.jpg',
    palette: PALETTE_BAKING_SWEET,
  },
  {
    id: 'cbn-stock-fall-cafe',
    title: 'Rainy Autumn Café Booth (Tap-Optimized)',
    category: '2000s Fall',
    difficulty: 'Detailed',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/images/fall2000s_cozy_cafe_booth.jpg',
    referenceColorUrl: '/src/assets/cbn/ref_fall_cafe.jpg',
    palette: PALETTE_FALL_COZY,
  },
  {
    id: 'cbn-stock-pumpkin-carving',
    title: 'Pumpkin Carving Night (Tap-Optimized)',
    category: '2000s Halloween',
    difficulty: 'Detailed',
    kind: 'raster-optimized',
    stockImageUrl: '/src/assets/images/halloween2000s_pumpkin_carving_table.jpg',
    referenceColorUrl: '/src/assets/cbn/ref_pumpkin_carving.jpg',
    palette: PALETTE_FALL_COZY,
  },
];
