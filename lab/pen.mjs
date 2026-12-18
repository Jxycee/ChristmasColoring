import { h } from './browser.mjs';
import assert from 'node:assert/strict';
const opts = h.parseArgs(['node', 'pen', '--url', 'http://127.0.0.1:4211']);
for (const engine of ['chromium', 'webkit']) {
  const browser = await h[engine].launch();
  try {
    const { page, logs } = await h.createFreshContext(browser, opts);
    page.setDefaultTimeout(6500);
    await h.openSyntheticFixtureStudio(page, opts.url, { scratch: false });
    await h.setColorLock(page, false);
    await h.selectBrush(page, 'Pen & Ink');
    const style = page.getByLabel('Pen style'),
      slider = page.getByRole('slider', { name: 'Ink Load' });
    assert.equal(await style.inputValue(), 'fine');
    const surface = page.locator('canvas.studio-canvas-surface');
    const hash = () => surface.evaluate((c) => c.toDataURL());
    let saved = await hash();
    for (const [i, nib] of ['fine', 'dip', 'brush'].entries()) {
      await style.selectOption(nib);
      assert.equal(await slider.count(), i === 2 ? 1 : 0);
      if (i === 2) {
        assert.equal(await slider.inputValue(), '50');
        await slider.press('End');
        assert.equal(await slider.inputValue(), '100');
      }
      const y = 0.3 + 0.15 * i;
      await h.dispatchSyntheticPointerStroke(page, [
        [0.2, y, 0.75],
        [0.4, y + 0.05, 0.75],
        [0.65, y + 0.05, 0.75],
      ]);
      const next = await hash();
      assert.ok(next !== saved, nib);
      await page.getByRole('button', { name: 'Undo', exact: true }).click();
      assert.ok((await hash()) === saved, 'undo ' + nib);
      await page.getByRole('button', { name: 'Redo', exact: true }).click();
      assert.ok((await hash()) === next, 'redo ' + nib);
      saved = next;
    }
    const back = page.getByRole('button', { name: 'Back to Home' });
    await back.click();
    await back.waitFor({ state: 'detached' });
    await page.reload();
    await h.navigateTop(page, 'Saved Projects');
    await page.locator('main').getByRole('button', { name: 'Continue', exact: true }).click();
    await surface.waitFor();
    await page.waitForTimeout(800);
    assert.ok((await hash()) === saved, 'reopen');
    await h.selectBrush(page, 'Pen & Ink');
    assert.equal(await style.inputValue(), 'brush');
    assert.equal(await slider.inputValue(), '100');
    assert.deepEqual(logs.pageerrors, []);
    console.log(engine, 'PASS all nibs, slider, undo, redo, reopen and settings');
  } finally {
    await browser.close();
  }
}
