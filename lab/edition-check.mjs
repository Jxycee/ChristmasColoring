import { h } from './browser.mjs';
import { fixtures } from './editions.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { createHash } from 'node:crypto';
const pair = Object.values(fixtures);
const read = (f, path) => readFileSync(f.dir + '/' + path);
const digest = (b) => createHash('sha256').update(b).digest('hex');
const files = (f) =>
  readdirSync(f.dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => (d.parentPath + '/' + d.name).replaceAll('\\', '/').slice(f.dir.length + 1));
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.webmanifest': 'application/manifest+json',
  '.css': 'text/css',
  '.png': 'image/png',
  '.json': 'application/json',
};
for (const f of pair) {
  const other = pair.find((g) => g !== f);
  const output = files(f);
  assert(output.includes('sw.js') && output.includes('offline-art.js'));
  const manifest = JSON.parse(read(f, 'manifest.webmanifest'));
  assert.equal(manifest.id, '/' + f.name.toLowerCase() + '-lab');
  assert.equal(manifest.theme_color, f.theme);
  assert.equal(manifest.short_name, f === fixtures.synthetic ? 'Hearth & Hue' : f.name + ' Lab');
  let text = '';
  f.art = [];
  for (const path of output) {
    assert.match(
      path,
      /^(?:index\.html|manifest\.webmanifest|(?:sw|offline-art|workbox-[\w-]+)\.js|(?:apple-touch-icon|pwa-192x192|pwa-(?:maskable-)?512x512)\.png|assets\/[\w.-]+\.(?:js|css)|art\/[a-f0-9]{64}\.(?:json|png))$/,
    );
    const data = read(f, path);
    if (path.startsWith('art/')) {
      assert.equal(path.slice(4, 68), digest(data));
      f.art.push('/' + path);
    }
    if (!path.endsWith('.png')) text += data.toString() + '\n';
  }
  assert.equal(f.art.length, 5);
  assert.equal(output.filter((name) => name.endsWith('.png')).length, 8);
  for (const icon of manifest.icons) assert(output.includes(icon.src.slice(1)));
  assert(text.includes('http://127.0.0.1:' + f.dbPort));
  assert(text.includes('http://127.0.0.1:' + f.authPort));
  for (const value of [f.project, f.title, f.puzzle, f.origin, ...f.art])
    assert(text.includes(value), value);
  for (const value of [
    other.project,
    other.title,
    other.puzzle,
    other.origin,
    'demo-hearth',
    '/src/assets/',
    'jaycee',
    'mccullough',
    'cbn-spider-',
    'hero_atelier',
  ])
    assert(!text.toLowerCase().includes(value.toLowerCase()), value);
  assert.doesNotMatch(text, /\bliz\b|AIza[\w-]{35}/i);
  f.output = new Set(output);
  console.log(f.name, output.length, 'files audited');
}
let online = true;
const servers = [];
try {
  for (const f of pair) {
    const server = createServer((req, res) => {
      if (!online) return req.socket.destroy();
      const path = new URL(req.url, f.origin).pathname.slice(1) || 'index.html';
      if (!f.output.has(path)) return res.writeHead(404).end();
      res
        .writeHead(200, { 'Content-Type': mime[extname(path)], 'Cache-Control': 'no-store' })
        .end(read(f, path));
    });
    await new Promise((ok, fail) => server.once('error', fail).listen(f.port, '127.0.0.1', ok));
    servers.push(server);
  }
  if (process.argv[3] === '--ipad') {
    const { ipadCheck } = await import('./ipad-check.mjs');
    const browser = await h.webkit.launch();
    try {
      await ipadCheck(browser, pair[0].origin);
    } finally {
      await browser.close();
    }
  } else for (const engine of ['chromium', 'webkit']) {
    online = true;
    const browser = await h[engine].launch();
    try {
      const context = await browser.newContext();
      const errors = [];
      context.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)));
      await context.route('**/*', (r) =>
        pair.some((f) => new URL(r.request().url()).origin === f.origin) ? r.continue() : r.abort(),
      );
      // A mis-served preview must fail before mounting the app or registering a worker.
      const wrong = await context.newPage();
      await wrong.route(pair[0].origin + '/', (route) =>
        route.fulfill({ contentType: 'text/html', body: read(pair[1], 'index.html') }),
      );
      await wrong.route(pair[0].origin + '/assets/**', (route) => {
        const file = new URL(route.request().url()).pathname.slice(1);
        return route.fulfill({ contentType: mime[extname(file)], body: read(pair[1], file) });
      });
      await wrong.goto(pair[0].origin);
      await wrong.getByText('Isolated preview only', { exact: true }).waitFor({ timeout: 6000 });
      assert.equal(
        await wrong.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
        0,
      );
      await wrong.close();
      const visit = async (f, puzzle) => {
        const page = await context.newPage();
        page.setDefaultTimeout(9000);
        try {
          await page.goto(f.origin);
          await page.waitForFunction(() => !!navigator.serviceWorker.controller);
          await page
            .getByText(f.name + ' Sample Studio', { exact: false })
            .first()
            .waitFor();
          for (const label of [f.title, f.puzzle]) {
            const image = page.getByAltText(label, { exact: true }).first();
            await image.waitFor({ state: 'attached' });
            assert(f.art.includes(await image.getAttribute('src')));
          }
          assert(!(await page.locator('body').innerText()).includes(pair.find((g) => g !== f).title));
          await page
            .getByText(puzzle ? 'Color by Number' : 'Library', { exact: true })
            .first()
            .click();
          await page
            .getByRole('button', { name: /^Cozy Winter/ })
            .first()
            .click();
          if (online) await page.getByRole('button', { name: 'Save Cozy Winter offline' }).click();
          await page.getByText('Ready offline', { exact: true }).waitFor();
          if (!online) {
            if (puzzle) {
              await page.getByText(f.puzzle, { exact: true }).last().click();
              await page.waitForFunction(() => window.__CBN_TEST__?.getStats().totalRegions === 2);
            } else {
              await page.getByText(f.title, { exact: true }).first().waitFor();
              await page.getByRole('button', { name: 'Color', exact: true }).last().click();
              await page.locator('canvas.studio-canvas-surface').waitFor();
            }
          }
          const urls = await page.evaluate(async () =>
            (await (await caches.open('hearth-art-v1')).keys()).map((r) => r.url),
          );
          assert(
            urls.every(
              (url) => url.startsWith(f.origin + '/art/') && f.art.includes(new URL(url).pathname),
            ),
          );
          assert.equal(urls.length, online && !puzzle ? 1 : 4);
          if (online && !puzzle)
            await page.evaluate((name) => localStorage.setItem('edition-test', name), f.name);
          assert.equal(await page.evaluate(() => localStorage.getItem('edition-test')), f.name);
          console.log(
            engine,
            f.name,
            online ? 'saved' : 'reopened offline',
            puzzle ? 'puzzle' : 'library',
          );
        } catch (e) {
          console.error((await page.locator('body').innerText()).slice(0, 450));
          throw e;
        } finally {
          await page.close();
        }
      };
      for (const f of pair) {
        await visit(f, false);
        await visit(f, true);
      }
      online = false;
      for (const f of pair) {
        await visit(f, false);
        await visit(f, true);
      }
      for (const f of pair) {
        const page = await context.newPage();
        page.setDefaultTimeout(10000);
        await page.goto(f.origin);
        await page.getByText('Mystery Mosaics', { exact: true }).first().click();
        await page.getByText('Mystery #01', { exact: true }).last().click();
        await page.getByRole('button', { name: 'Find next tile' }).waitFor();
        await page.getByRole('button', { name: 'Back to Mystery Mosaics' }).click();
        await page.getByPlaceholder(/Search Mystery/).waitFor();
        if (f === pair[0]) {
          await page.evaluate(async () => {
            await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
            for (const sw of await navigator.serviceWorker.getRegistrations()) await sw.unregister();
          });
        }
        await page.close();
        console.log(engine, f.name, 'PASS offline mosaic and back');
      }
      await visit(pair[1], true);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
}
