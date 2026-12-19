import { h } from './browser.mjs';
import assert from 'node:assert/strict';
const opts = h.parseArgs(['node', 'materials', '--url', 'http://127.0.0.1:4211']);
for (const engine of ['chromium', 'webkit']) {
  const browser = await h[engine].launch();
  try {
    const { page, logs } = await h.createFreshContext(browser, opts);
    page.setDefaultTimeout(12000);
    await h.openSyntheticFixtureStudio(page, opts.url, { scratch: false });
    await h.setColorLock(page, false);
    const families = {
      'Colored Pencil': ['Classic', 'Fine', 'Soft'],
      'Wax Crayon': ['Classic Wax', 'Broad Side', 'Creamy Wax'],
      'Soft Pastel': ['Soft Pastel', 'Chalk Pastel', 'Oil Pastel'],
      'Alcohol Marker': ['Alcohol', 'Felt Tip', 'Chisel'],
      'Watercolor Wash': ['Soft Wash', 'Organic', 'Defined'],
      Charcoal: ['Pressed', 'Vine', 'Broad Side'],
      Calligraphy: ['Soft Italic', 'Broad Edge', 'Pointed Pen'],
      Airbrush: ['Velvet', 'Focused'],
      Gouache: ['Creamy', 'Flat', 'Dry Brush'],
    };
    let saved;
    for (const [name, options] of Object.entries(families)) {
      await h.selectBrush(page, name);
      const style = page.getByLabel(name + ' style');
      assert.equal(await style.inputValue(), '0');
      assert.deepEqual(await style.locator('option').allTextContents(), options);
      const surface = page.locator('canvas.studio-canvas-surface');
      const hash = () => surface.evaluate((c) => c.toDataURL());
      saved = await hash();
      for (const [i, styleName] of options.entries()) {
        await style.selectOption(String(i));
        const y = 0.3 + 0.15 * i;
        await h.dispatchSyntheticPointerStroke(page, [
          [0.2, y, 0.75],
          [0.4, y + 0.05, 0.75],
          [0.65, y + 0.05, 0.75],
        ]);
        const next = await hash();
        assert.ok(next !== saved, styleName);
        await page.getByRole('button', { name: 'Undo', exact: true }).click();
        assert.ok((await hash()) === saved, 'undo ' + styleName);
        await page.getByRole('button', { name: 'Redo', exact: true }).click();
        assert.ok((await hash()) === next, 'redo ' + styleName);
        saved = next;
      }
    }
    const surface = page.locator('canvas.studio-canvas-surface');
    const hash = () => surface.evaluate((c) => c.toDataURL());
    const back = page.getByRole('button', { name: 'Back to Home' });
    await back.click();
    await back.waitFor({ state: 'detached' });
    await page.reload();
    await page.getByRole('button', { name: 'Saved Projects', exact: true }).first().waitFor();
    await h.navigateTop(page, 'Saved Projects');
    await page.locator('main').getByRole('button', { name: 'Continue', exact: true }).click();
    await surface.waitFor();
    await page.waitForTimeout(800);
    assert.ok((await hash()) === saved, 'reopen');
    for (const [name, options] of Object.entries(families)) {
      await h.selectBrush(page, name);
      assert.equal(await page.getByLabel(name + ' style').inputValue(), String(options.length - 1));
    }
    assert.deepEqual(logs.pageerrors, []);
    console.log(engine, 'PASS 26 styles, undo, redo, reopen and settings');
  } finally {
    await browser.close();
  }
}
