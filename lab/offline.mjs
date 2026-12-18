import { h } from './browser.mjs';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { build } from 'esbuild';
const root = resolve('build');
const fixture = readFileSync(resolve(process.argv[2], 'visual/fixtures/synthetic_lineart.png'));
assert(
  readdirSync(root + '/assets').some(
    (file) =>
      file.endsWith('.js') && readFileSync(root + '/assets/' + file, 'utf8').includes('demo-hearth'),
  ),
);
const sources = new Map();
function sample(label) {
  const bytes = Buffer.concat([fixture, Buffer.from(label)]);
  const path = '/art/' + createHash('sha256').update(bytes).digest('hex') + '.png';
  sources.set(path, bytes);
  return path;
}
const old = sample('one'),
  updated = sample('two'),
  invalid = sample('incorrect');
sources.set(invalid, fixture);
function metadata(text) {
  const path = '/art/' + createHash('sha256').update(text).digest('hex') + '.json';
  sources.set(path, Buffer.from(text));
  return path;
}
const meta = metadata('{"width":900,"height":1200}'),
  broken = metadata('not json');
const wrongMime = sample('html');
let offline = false;
let revision = 1;
const server = createServer((req, res) => {
  if (offline) return req.socket.destroy();
  const url = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + url);
  const type = {
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.webmanifest': 'application/manifest+json',
    '.woff2': 'font/woff2',
  }[extname(url)];
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (url.startsWith('/art/') && !sources.has(url)) throw Error();
    if (url === '/' || (type && file.startsWith(root + sep))) {
      let data = readFileSync(url === '/' ? root + '/index.html' : file);
      if (url === '/sw.js' && revision === 2)
        // Synthetic JS bodies change without Vite renaming the chunks. Invalidate
        // those precache entries explicitly to model the second build.
        data = data.toString().replace(/revision:(null|"[^"]*")/g, 'revision:"second"');
      if (url.endsWith('.js'))
        data = data
          .toString()
          .replace(/\/art\/[0-9a-f]{64}\.(?:png|webp|jpg|jpeg)/g, (label) => sample(revision + label));
      res.setHeader('content-type', type || 'text/html');
      res.end(data);
    } else {
      res.setHeader(
        'content-type',
        url === wrongMime ? 'text/html' : url.endsWith('.json') ? 'application/json' : 'image/png',
      );
      res.end(sources.get(url) || fixture);
    }
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await h[process.argv[3] || 'chromium'].launch();
try {
  const context = await browser.newContext();
  await context.route('**/*', (r) =>
    new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
  );
  let page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const bundle = await build({
    entryPoints: ['src/lib/artPack.ts'],
    bundle: true,
    write: false,
    globalName: 'pack',
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(
    async ([old, updated, invalid, meta, broken, wrongMime]) => {
      const check = (b) => {
        if (!b) throw Error('Incorrect pack status');
      };
      const get = (urls) => pack.downloadPack(urls, () => {});
      await fetch(old);
      check(!(await pack.packReady([old])));
      await get([old]);
      const put = Cache.prototype.put;
      Cache.prototype.put = async () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
      check(
        await get([updated]).then(
          () => false,
          (e) => e.name === 'QuotaExceededError',
        ),
      );
      Cache.prototype.put = put;
      check((await pack.packReady([old])) && !(await pack.packReady([updated])));
      check(
        await get([updated, invalid]).then(
          () => false,
          (e) => /mismatch/.test(e.message),
        ),
      );
      check(!(await pack.packReady([updated, invalid])));
      for (const bad of [broken, wrongMime]) {
        check(
          await get([bad]).then(
            () => false,
            () => true,
          ),
        );
        check(!(await pack.packReady([bad])));
      }
      await get([old, updated, meta]);
    },
    [old, updated, invalid, meta, broken, wrongMime],
  );
  console.log('PASS opt-out, quota, wrong digest, resume');
  async function library() {
    await page.getByText('Open Library', { exact: true }).first().click();
    await page
      .getByRole('button', { name: /^Holiday Baking \(/ })
      .first()
      .click();
  }
  await library();
  await page.getByRole('button', { name: 'Save Holiday Baking offline' }).click();
  await page.getByText('Ready offline', { exact: true }).waitFor();
  await page.close();
  offline = true;
  await context.setOffline(true);
  page = await context.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(origin);
  await library();
  await page.getByText('Ready offline', { exact: true }).waitFor();
  for (const path of [old, updated, meta]) {
    const bytes = await page.evaluate(
      async (path) => Array.from(new Uint8Array(await (await fetch(path)).arrayBuffer())),
      path,
    );
    assert(Buffer.from(bytes).equals(sources.get(path)));
  }
  await page.getByRole('button', { name: 'Color', exact: true }).last().click();
  await page.locator('canvas.studio-canvas-surface').waitFor();
  await h.setColorLock(page, false);
  await h.selectBrush(page, 'Alcohol Marker');
  await h.dispatchSyntheticPointerStroke(page, [
    [0.2, 0.4, 0.75],
    [0.4, 0.4, 0.75],
  ]);
  assert((await h.inspectStudioCanvases(page)).paint.nonTransparentPixels > 0);
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await page.getByText('Open Library', { exact: true }).first().waitFor();
  const stored = await page.evaluate(
    async () =>
      new Promise((resolve) => {
        const req = indexedDB.open('hearth_and_hue_studio_db');
        req.onsuccess = () => {
          const rows = req.result.transaction('projects').objectStore('projects').getAll();
          rows.onsuccess = () => resolve(rows.result[0]?.stockAsset);
        };
      }),
  );
  assert(sources.has(stored));
  offline = false;
  await context.setOffline(false);
  await h.navigateTop(page, 'Saved Projects');
  await page.locator('main').getByRole('button', { name: 'Continue', exact: true }).first().click();
  await page.locator('canvas.studio-canvas-surface').waitFor();
  await page.waitForFunction(() =>
    document
      .querySelector('canvas.studio-canvas-surface')
      .getContext('2d')
      .getImageData(0, 0, 900, 1200)
      .data.some((v, i) => i % 4 === 3 && v),
  );
  console.log('PASS cold offline shell, both revisions, unseen page, drawing and reconnect');
  revision = 2;
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => true));
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting);
  assert((await h.inspectStudioCanvases(page)).paint.nonTransparentPixels > 0);
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button', { name: 'Update Now' }).click(),
  ]);
  await page.waitForFunction(async () => !(await navigator.serviceWorker.ready).waiting);
  await page.getByText('Open Library', { exact: true }).first().waitFor();
  await library();
  const savePack = page.getByRole('button', { name: 'Save Holiday Baking offline' });
  await savePack.click();
  await page.getByText('Ready offline', { exact: true }).waitFor();
  const current = await page.locator('article img').last().getAttribute('src');
  assert.notEqual(current, stored);
  assert(await page.evaluate(async (url) => !!(await caches.match(url)), stored));
  console.log('PASS staged worker update, changed catalog and retained original');
} finally {
  await browser.close();
  server.close();
}
