import { h } from './browser.mjs';
import assert from 'node:assert/strict';
const browser = await h[process.argv[3]].launch();
try {
  const opts = h.parseArgs(['node', 'input', '--url', 'http://127.0.0.1:4211']);
  const { page, logs } = await h.createFreshContext(browser, opts);
  const cycles = Number(process.argv[4] || 0);
  const cdp = cycles ? await page.context().newCDPSession(page) : null;
  const samples = [];
  for (let i = 1; i <= Math.max(1, cycles); i++) {
    await h.openSyntheticFixtureStudio(page, opts.url, { scratch: true });
    if (i === 1)
      await page.evaluate(() => {
        window.__cycleStart = true;
      });
    assert(await page.evaluate(() => window.__cycleStart));
    await h.setColorLock(page, false);
    await h.selectBrush(page, 'Alcohol Marker');
    if (!cycles) {
      const result = await page.evaluate(async () => {
        const paint = document.querySelector('canvas.studio-canvas-surface');
        const preview = paint.parentElement.querySelectorAll('canvas')[1];
        const r = paint.getBoundingClientRect();
        const fire = (type, x, buttons = 1) =>
          paint.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerId: 9,
              pointerType: 'pen',
              isPrimary: true,
              buttons,
              clientX: r.left + r.width * x,
              clientY: r.top + r.height * 0.55,
              pressure: 0.7,
            }),
          );
        const touch = (type, touches) =>
          paint.dispatchEvent(
            Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
              touches,
              changedTouches: touches,
            }),
          );
        const count = (c) =>
          c
            .getContext('2d')
            .getImageData(0, 0, c.width, c.height)
            .data.filter((v, i) => i % 4 === 3 && v).length;
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        const hover = () => !!paint.parentElement.querySelector('svg circle');
        fire('pointermove', 0.33, 0);
        await frame();
        const entered = hover();
        fire('pointerout', 0.33, 0);
        await frame();
        const left = hover();
        const stroke = () => {
          fire('pointerdown', 0.3);
          fire('pointermove', 0.45);
        };
        stroke();
        const live = count(preview);
        touch('touchstart', [
          { clientX: 200, clientY: 200 },
          { clientX: 400, clientY: 400 },
        ]);
        const pinch = count(preview);
        touch('touchcancel', []);
        stroke();
        const liveAgain = count(preview);
        window.dispatchEvent(new Event('blur'));
        const blur = count(preview);
        for (const event of ['pointercancel', 'lostpointercapture']) {
          stroke();
          if (!count(preview)) throw Error('Missing preview before ' + event);
          fire(event, 0.45, 0);
          if (count(preview)) throw Error('Preview survived ' + event);
        }
        return { entered, left, live, pinch, liveAgain, blur, paint: count(paint) };
      });
      console.log(result);
      assert(result.entered && result.live > 0 && result.liveAgain > 0);
      assert(!result.left && !result.pinch && !result.blur && !result.paint);
      await h.dispatchSyntheticPointerStroke(page, [
        [0.2, 0.4, 0.75],
        [0.4, 0.4, 0.75],
      ]);
      const painted = await h.inspectStudioCanvases(page);
      assert(painted.paint.nonTransparentPixels > 0);
      await page.getByRole('button', { name: 'Undo', exact: true }).click();
      assert.equal((await h.inspectStudioCanvases(page)).paint.nonTransparentPixels, 0);
    } else {
      await h.dispatchSyntheticPointerStroke(page, [
        [0.2, 0.4, 0.75],
        [0.4, 0.4, 0.75],
      ]);
    }
    await page.getByRole('button', { name: 'Back to Home' }).click();
    await page.waitForSelector('canvas.studio-canvas-surface', { state: 'detached' });
    if (cdp && (i === 1 || i % 5 === 0)) {
      await page.waitForTimeout(650);
      await cdp.send('HeapProfiler.collectGarbage');
      samples.push({
        i,
        ...(await cdp.send('Memory.getDOMCounters')),
        canvases: await page.locator('canvas').count(),
      });
      const sample = samples.at(-1);
      console.log(sample);
      assert.equal(sample.canvases, 0);
      if (i > 5) {
        const warm = samples[1];
        assert.equal(sample.documents, warm.documents);
        assert(
          sample.nodes <= warm.nodes * 1.05 && sample.jsEventListeners <= warm.jsEventListeners * 1.05,
        );
      }
    }
  }
  if (cdp && process.env.HH_HEAP) {
    const chunks = [];
    cdp.on('HeapProfiler.addHeapSnapshotChunk', (e) => chunks.push(e.chunk));
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(process.env.HH_HEAP, chunks.join(''));
  }
  assert.deepEqual(logs.pageerrors, []);
  if (cycles)
    assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation').length), 1);
} finally {
  await browser.close();
}
