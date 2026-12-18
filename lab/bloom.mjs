import { h } from './browser.mjs';
import assert from 'node:assert/strict';
const opts = h.parseArgs(['node', 'bloom', '--url', 'http://127.0.0.1:4211']);
for (const engine of ['chromium', 'webkit']) {
  const browser = await h[engine].launch();
  try {
    const { page, logs } = await h.createFreshContext(browser, opts);
    await h.openSyntheticFixtureStudio(page, opts.url, { scratch: true });
    const slider = page.getByRole('slider', { name: 'Bloom amount' });
    for (const [name, expected, key, next] of [
      ['Wet-on-Wet Watercolor', 50, 'Home', 0],
      ['Watercolor Backrun', 50, 'End', 100],
      ['Wet-on-Wet Watercolor', 0, 'ArrowRight', 1],
      ['Watercolor Backrun', 100, 'ArrowLeft', 99],
    ]) {
      await h.selectBrush(page, name);
      assert.equal(await slider.inputValue({ timeout: 3000 }), String(expected));
      await slider.press(key);
      assert.equal(await slider.inputValue(), String(next));
      assert.equal(await slider.locator('..').locator('span').innerText(), String(next));
      await h.dispatchSyntheticPointerStroke(page, [
        [0.2, 0.3, 0.75],
        [0.3, 0.35, 0.75],
        [0.5, 0.35, 0.75],
      ]);
    }
    await h.selectBrush(page, 'Alcohol Marker');
    assert.equal(await slider.count(), 0);
    assert.deepEqual(logs.pageerrors, []);
    console.log(engine, 'PASS bloom amounts, brush memory and visibility');
  } finally {
    await browser.close();
  }
}
