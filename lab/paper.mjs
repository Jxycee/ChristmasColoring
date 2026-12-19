import { h } from './browser.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const opts = h.parseArgs(['node', 'paper', '--url', 'http://127.0.0.1:4211']);
for (const engine of ['chromium', 'webkit']) {
  const browser = await h[engine].launch();
  try {
    const { page, logs } = await h.createFreshContext(browser, opts);
    page.setDefaultTimeout(10000);
    await h.openSyntheticFixtureStudio(page, opts.url, { scratch: false });
    await h.setColorLock(page, false);
    const surface = page.locator('canvas.studio-canvas-surface');
    const hash = () => surface.evaluate((c) => c.toDataURL());
    const initial = await hash();
    await h.dispatchSyntheticPointerStroke(page, [
      [0.3, 0.4, 0.5],
      [0.4, 0.5, 0.8],
      [0.5, 0.6, 0.6],
    ]);
    const saved = await hash();
    assert.ok(saved !== initial);
    const select = page.getByLabel('Paper type');
    if (!(await select.isVisible())) await page.getByLabel('Toggle color palettes').click();
    assert.equal(await select.inputValue(), 'cotton');
    const patterns = new Set();
    for (const value of ['cotton', 'white', 'coldpress', 'canvas', 'kraft', 'construction']) {
      await select.selectOption(value);
      patterns.add(
        await page.locator('[data-paper="' + value + '"]').evaluate((e) => e.style.backgroundImage),
      );
      assert.ok((await hash()) === saved, 'paint changed');
    }
    assert.equal(patterns.size, 6);
    await page.getByLabel('Hide palettes').click();
    const back = page.getByRole('button', { name: 'Back to Home' });
    await back.click();
    await back.waitFor({ state: 'detached' });
    await page.reload();
    await page.getByRole('button', { name: 'Saved Projects', exact: true }).first().waitFor();
    await h.navigateTop(page, 'Saved Projects');
    const pending = page.waitForEvent('download', { timeout: 20000 });
    await page.getByTitle('Export High-Resolution 2400x3200 PNG').first().click();
    const file = readFileSync(await (await pending).path());
    assert.equal(file.readUInt32BE(16), 2400);
    assert.equal(file.readUInt32BE(20), 3200);
    const blue = await page.evaluate(
      async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = 60;
        c.height = 80;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, 60, 80);
        const pixels = g.getImageData(0, 0, 60, 80).data;
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 2] > pixels[i] + 24) count++;
        return count;
      },
      'data:image/png;base64,' + file.toString('base64'),
    );
    assert.ok(blue > 3000, 'construction paper missing in export ' + blue);
    await page.locator('main').getByRole('button', { name: 'Continue', exact: true }).click();
    await page.locator('[data-paper="construction"]').waitFor();
    await page.waitForTimeout(700);
    assert.ok((await hash()) === saved, 'reopen');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    assert.ok((await hash()) === initial, 'undo should remove stroke');
    await page.locator('[data-paper="construction"]').waitFor();
    assert.deepEqual(logs.pageerrors, []);
    console.log(engine, 'PASS paper types, unchanged paint, undo, reload and 2400x3200 export');
  } finally {
    await browser.close();
  }
}
