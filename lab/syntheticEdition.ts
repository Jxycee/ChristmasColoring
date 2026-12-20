import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import type { Edition } from '../src/data/edition';
import type { StockColoringPage } from '../src/types';
import type { ColorByNumberPageDef } from '../src/data/colorByNumberPages';

import { fixtures } from './editions.mjs';
type Fixture = typeof fixtures.synthetic;
export const preview = (fixture: Fixture): Edition => ({
  id: fixture.name.toLowerCase(),
  collection: fixture.name + ' Sample',
  dedication: fixture.name + ' Sample Studio',
  hero: '',
  starters: ['Cozy Winter'],
  spotlights: ['sample-panels'],
  appName: fixture === fixtures.synthetic ? 'Hearth & Hue' : fixture.name + ' Lab',
  theme: fixture.theme,
  pwaId: '/' + fixture.name.toLowerCase() + '-lab',
});

// Generate RGB fixtures without loading the original catalog or any original images.
function png(size: number, pixel: (x: number, y: number) => number) {
  function uint(n: number) {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n);
    return b;
  }
  function block(name: string, bytes: Buffer) {
    const data = Buffer.concat([Buffer.from(name), bytes]);
    return Buffer.concat([uint(bytes.length), data, uint(crc32(data))]);
  }
  const stride = 1 + size * 3,
    raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) raw.writeUIntBE(pixel(x, y), y * stride + 1 + x * 3, 3);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    block('IHDR', Buffer.concat([uint(size), uint(size), Buffer.from([8, 2, 0, 0, 0])])),
    block('IDAT', deflateSync(raw)),
    block('IEND', Buffer.alloc(0)),
  ]);
}

export function syntheticEdition(fixture: Fixture): Plugin {
  const selected = preview(fixture);
  const cedar = selected.id === 'cedar';
  const modules = new Map<string, string>();
  return {
    name: 'synthetic-edition',
    enforce: 'pre',
    apply: 'build',
    configResolved(config) {
      if (
        !config.plugins.some((p) => p.name === 'hearth-local-only') ||
        config.publicDir ||
        config.build.outDir !== fixture.dir
      )
        throw Error('Use the isolated guest edition runner.');
    },
    buildStart() {
      const emit = (fileName: string, source: Buffer | string) => {
        this.emitFile({ type: 'asset', fileName, source });
        return '/' + fileName;
      };
      const art = (bytes: Buffer | string, ext = 'png') =>
        emit('art/' + createHash('sha256').update(bytes).digest('hex') + '.' + ext, bytes);
      const icon = (n: number) =>
        png(n, (x, y) =>
          Math.abs(x - n / 2) + Math.abs(y - n / 2) < n / 4
            ? 0xffcf74
            : parseInt(fixture.theme.slice(1), 16),
        );
      for (const n of [192, 512]) emit('pwa-' + n + 'x' + n + '.png', icon(n));
      emit('pwa-maskable-512x512.png', icon(512));
      emit('apple-touch-icon.png', icon(180));
      emit('offline-art.js', readFileSync('public/offline-art.js'));
      const imageUrl = art(
        png(320, (x, y) =>
          Math.abs(Math.abs(x - 160) + Math.abs(y - 160) - (cedar ? 85 : 110)) < 3 ? 0x181818 : 0xffffff,
        ),
      );
      const cover = art(icon(320));
      const stock: StockColoringPage[] = [
        {
          id: 'sample-diamond',
          title: fixture.title,
          category: 'Cozy Winter',
          featured: true,
          lineStyle: 'bold',
          keywords: ['diamond'],
          imageUrl,
        },
      ];
      const palette = [
        { num: 1, name: cedar ? 'Pine' : 'Clay', hex: cedar ? '#167c62' : '#ea7651' },
        { num: 2, name: 'Blue', hex: '#7569ae' },
      ];
      const regions = [513, 2].map((id, i) => ({
        id,
        colorNum: i + 1,
        labelX: 80 + i * 160,
        labelY: 160,
        areaPx: 51200,
        inscribedRadius: 70,
        bbox: [160 * i, 0, 160, 320],
      }));
      const metaUrl = art(JSON.stringify({ width: 320, height: 320, palette, regions }), 'json');
      const idMapUrl = art(png(320, (x) => (x < 160 ? 0x010200 : 0x020000)));
      const panels = art(png(320, (x) => (x < 160 ? (cedar ? 0x167c62 : 0xea7651) : 0x7569ae)));
      const puzzles: ColorByNumberPageDef[] = [
        {
          id: 'sample-panels',
          title: fixture.puzzle,
          description: 'Two colors',
          category: 'Cozy Winter',
          difficulty: 'Relaxing',
          kind: 'baked',
          artImageUrl: panels,
          thumbUrl: panels,
          stockImageUrl: panels,
          referenceColorUrl: panels,
          idMapUrl,
          metaUrl,
          regionCount: 2,
          palette,
        },
      ];
      modules.set('edition', 'export const edition=' + JSON.stringify({ ...selected, hero: cover }));
      modules.set(
        'stockCatalog',
        'export const HERO_STUDIO_IMAGE=' +
          JSON.stringify(cover) +
          ', COLORING_CATEGORIES=' +
          JSON.stringify(selected.starters) +
          ', STOCK_COLORING_PAGES=' +
          JSON.stringify(stock),
      );
      modules.set('colorByNumberPages', 'export const COLOR_BY_NUMBER_PAGES=' + JSON.stringify(puzzles));
    },
    load(id) {
      if (
        id.split('?')[0].endsWith('/firebase-applet-config.json') ||
        id.includes('/src/assets/') ||
        id.includes('/public/assets/')
      )
        throw Error('Non-fixture asset or live config in synthetic edition');
      const name = id.match(/\/src\/data\/(stockCatalog|edition|colorByNumberPages)\.ts$/)?.[1];
      if (name) {
        const source = modules.get(name);
        if (!source) throw Error('Missing fixture ' + name);
        return source;
      }
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('<script type="module" src="/src/main.tsx"></script>'))
          throw Error('Review preview entry guard');
        return html
          .replace(
            '<head>',
            `<head><meta http-equiv="Content-Security-Policy" content="connect-src 'self' data: blob: http://127.0.0.1:${fixture.dbPort} http://127.0.0.1:${fixture.authPort}; frame-src 'none'">`,
          )
          .replace(/<link[^>]+https:\/\/fonts[^>]+>/g, '')
          .replaceAll('Hearth & Hue', selected.appName)
          .replace('#FAF9F7', selected.theme)
          .replace('/favicon.ico', '/pwa-192x192.png')
          .replace(
            '<script type="module" src="/src/main.tsx"></script>',
            `<script type="module">if(location.origin==='${fixture.origin}') import('/src/main.tsx');else document.body.textContent='Isolated preview only';</script>`,
          );
      },
    },
  };
}
