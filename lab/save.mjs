import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Reuse the preparation kit input adapter and loopback-only network guard.
const folder = resolve(process.argv[2], 'visual');
const helper = resolve(folder, 'save-helpers-' + process.pid + '.mjs');
const source = readFileSync(resolve(folder, 'harness.mjs'), 'utf8');
const end = source.indexOf('async function runBaselineSuite');
assert(end > 0);
writeFileSync(
  helper,
  source
    .slice(0, end)
    .replace(
      'setInputFiles(FIXTURE_PNG)',
      "setInputFiles({name:'fixture.png', mimeType:'image/png', buffer:readFileSync(FIXTURE_PNG)})",
    ) +
    'export {chromium,webkit,createFreshContext,parseArgs,openSyntheticFixtureStudio,selectBrush,setColorLock,dispatchSyntheticPointerStroke,inspectStudioCanvases,navigateTop}',
  { flag: 'wx' },
);
const h = await import(pathToFileURL(helper)).finally(() => unlinkSync(helper));
const browser = await h[process.argv[3] || 'chromium'].launch();
try {
  const opts = h.parseArgs(['node', 'save', '--url', 'http://127.0.0.1:4211']);
  const { page, logs } = await h.createFreshContext(browser, opts);
  page.setDefaultTimeout(6000);
  await h.openSyntheticFixtureStudio(page, opts.url, { scratch: false });
  await h.setColorLock(page, false);
  await h.selectBrush(page, 'Alcohol Marker');
  const back = page.getByRole('button', { name: 'Back to Home' });
  const save = page.getByRole('button', { name: /^Save$/ });
  const draw = (y) =>
    h.dispatchSyntheticPointerStroke(page, [
      [0.2, y, 0.8],
      [0.3, y, 0.8],
      [0.4, y, 0.8],
    ]);
  const read = () =>
    page.evaluate(async () => {
      const db = await new Promise((resolve) => {
        const req = indexedDB.open('hearth_and_hue_studio_db');
        req.onsuccess = () => resolve(req.result);
      });
      const tx = db.transaction(['projects', 'project_history']);
      const rows = await Promise.all(
        ['projects', 'project_history'].map(
          (s) =>
            new Promise((resolve) => {
              const req = tx.objectStore(s).getAll();
              req.onsuccess = () => resolve(req.result);
            }),
        ),
      );
      db.close();
      return rows;
    });
  await draw(0.7);
  await save.click();
  await page.getByText('Saved to Device', { exact: true }).waitFor({ state: 'attached' });
  const before = await read();
  assert.equal(before[0].length, 1);
  assert.equal(before[1][0].projectId, before[0][0].id);
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'project_history') {
        if (window.failure === 'quota') throw new DOMException('synthetic quota', 'QuotaExceededError');
        if (window.failure === 'abort') {
          this.transaction.abort();
          return;
        }
      }
      return original.apply(this, args);
    };
    window.failure = 'quota';
  });
  await draw(0.5);
  await save.click();
  await back.click();
  await page.getByRole('alert').filter({ hasText: 'Save failed' }).waitFor();
  assert(await back.isVisible());
  assert.deepEqual(await read(), before);
  await page.evaluate(() => (window.failure = 'abort'));
  await save.click();
  await page.waitForFunction(() =>
    document.querySelector('[role=alert]')?.textContent.includes('Save failed'),
  );
  assert.deepEqual(await read(), before);
  await page.evaluate(() => (window.failure = null));
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.getByText('Saved to Device', { exact: true }).waitFor();
  const retry = await read();
  assert.notEqual(retry[0][0].paintLayerDataUrl, before[0][0].paintLayerDataUrl);
  const hash = (target = page) =>
    target.evaluate(async () => {
      const c = document.querySelector('canvas.studio-canvas-surface');
      const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).join(',');
    });
  const priorHash = await hash();
  await draw(0.3);
  const released = Date.now();
  const finalHash = await hash();
  assert.notEqual(finalHash, priorHash);
  await back.click();
  console.log('Pointer release to completed Back click (ms)', Date.now() - released);
  await back.waitFor({ state: 'detached' });
  await page.reload();
  const [[project], [history]] = await read();
  assert.equal(project.id, before[0][0].id);
  assert.notEqual(project.paintLayerDataUrl, retry[0][0].paintLayerDataUrl);
  assert.equal(history.undoSnapshots.at(-1), retry[0][0].paintLayerDataUrl);
  assert.equal(history.undoFxSnapshots.length, history.undoSnapshots.length);
  assert.equal(history.updatedAtMs, project.updatedAtMs);
  await page.getByRole('button', { name: 'Saved Projects', exact: true }).first().waitFor();
  await h.navigateTop(page, 'Saved Projects');
  // Transfer the exported file into an entirely fresh account-free context.
  await page.getByTitle('Vault Backup & Restore').click();
  const pendingDownload = page.waitForEvent('download');
  await page.getByText('Export vault (.json)', { exact: true }).click();
  const file = readFileSync(await (await pendingDownload).path());
  const vault = JSON.parse(file);
  assert.equal(vault.version, 2);
  assert.equal(vault.projects[0].id, project.id);
  assert.equal(vault.histories[0].projectId, project.id);
  const { page: recovery, ctx: recoveryContext } = await h.createFreshContext(browser, opts);
  recovery.setDefaultTimeout(10000);
  await recovery.goto(opts.url);
  await recovery.getByRole('button', { name: 'Saved Projects', exact: true }).first().waitFor();
  await h.navigateTop(recovery, 'Saved Projects');
  await recovery.getByTitle('Vault Backup & Restore').click();
  await recovery
    .locator('input[type=file]')
    .setInputFiles({ name: 'vault.json', mimeType: 'application/json', buffer: file });
  await recovery.getByRole('button', { name: 'Confirm Restore' }).click();
  await recovery.getByText('Recovered copy', { exact: true }).waitFor();
  await recovery.getByRole('button', { name: 'Continue', exact: true }).click();
  await recovery.getByRole('button', { name: 'Undo', exact: true }).waitFor();
  await recovery.waitForFunction(
    () => !document.body.innerText.includes('Preparing your coloring page'),
  );
  assert.equal(await hash(recovery), finalHash);
  await recovery.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.equal(await hash(recovery), priorHash);
  await recoveryContext.close();
  console.log('PASS file export, fresh profile restore, exact pixels and Undo');
  await page.locator('main').getByRole('button', { name: 'Continue', exact: true }).click();
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  await undo.waitFor();
  await page.waitForFunction(() => !document.body.innerText.includes('Preparing your coloring page'));
  assert.equal(await hash(), finalHash);
  await undo.click();
  assert.equal(await hash(), priorHash);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  assert.equal(await hash(), finalHash);
  await back.click();
  await back.waitFor({ state: 'detached' });
  // Corrupt a synthetic paint layer. Opening it must never save a blank replacement.
  await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open('hearth_and_hue_studio_db');
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction('projects', 'readwrite');
    const store = tx.objectStore('projects');
    const req = store.getAll();
    req.onsuccess = () =>
      store.put({ ...req.result[0], paintLayerDataUrl: 'data:image/png;base64,AAAA' });
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    db.close();
  });
  await page.reload();
  await page.getByRole('button', { name: 'Saved Projects', exact: true }).first().waitFor();
  await h.navigateTop(page, 'Saved Projects');
  await page.locator('main').getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByText(/Could not open all layers/).waitFor();
  assert(await save.isDisabled());
  await back.click();
  assert.equal((await read())[0][0].paintLayerDataUrl, 'data:image/png;base64,AAAA');
  assert.deepEqual(logs.pageerrors, []);
  console.log('PASS quota, abort, retry, immediate Back, reload, paired history');
} finally {
  await browser.close();
}
