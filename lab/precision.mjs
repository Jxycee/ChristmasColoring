import { h } from './browser.mjs';
import assert from 'node:assert/strict';
const opts = h.parseArgs(['node', 'precision', '--url', 'http://127.0.0.1:4211']);
for (const engine of ['chromium', 'webkit']) {
  const browser = await h[engine].launch();
  try {
    const { page, logs } = await h.createFreshContext(browser, opts);
    await h.openSyntheticFixtureStudio(page, opts.url, { scratch: true });
    await h.setColorLock(page, true);
    await h.selectBrush(page, 'Alcohol Marker');
    await page.getByRole('button', { name: 'Even ink' }).click();
    const stroke = async (locked) =>
      page.evaluate((locked) => {
        const c = document.querySelector('canvas.studio-canvas-surface');
        const ink = c.parentElement.querySelectorAll('canvas')[3];
        const { width: w, height: h } = ink;
        const d = ink.getContext('2d').getImageData(0, 0, w, h).data;
        let start = -1;
        for (let i = 0; i < w * h; i++) {
          const x = i % w,
            y = Math.floor(i / w);
          if (x > 100 && x < w - 160 && y > 100 && y < h - 100 && d[4 * i + 3] > 210) {
            start = i;
            break;
          }
        }
        if (start < 0) throw Error('Missing synthetic ink');
        const rect = c.getBoundingClientRect();
        const dispatch = (type, dx) =>
          c.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerId: 18,
              isPrimary: true,
              pointerType: 'pen',
              buttons: type === 'pointerdown' ? 1 : 0,
              pressure: type === 'pointerdown' ? 0.65 : 0,
              clientX: rect.left + (((start % w) + dx + 0.5) * rect.width) / w,
              clientY: rect.top + ((Math.floor(start / w) + 0.5) * rect.height) / h,
            }),
          );
        dispatch('pointerdown', 0);
        dispatch('pointerup', 120);
        const pixels = c.getContext('2d').getImageData(0, 0, w, h).data;
        if (locked) return pixels.every((v, i) => i % 4 !== 3 || !v);
        return pixels[(start + 119) * 4 + 3] > 0;
      }, locked);
    assert(await stroke(true), 'Locked ink start drew paint');
    await h.setColorLock(page, false);
    assert(await stroke(false), 'Missed release position');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await h.selectBrush(page, 'Colored Pencil');
    await page.getByRole('button', { name: 'Even grain' }).click();
    await h.dispatchSyntheticPointerStroke(page, [
      [0.2, 0.4, 0.25],
      [0.35, 0.5, 0.75],
    ]);
    assert((await h.inspectStudioCanvases(page)).paint.nonTransparentPixels > 0);
    assert.deepEqual(logs.pageerrors, []);
    console.log(engine, 'PASS ink refusal, freehand release, Undo and brush options');
  } finally {
    await browser.close();
  }
}
