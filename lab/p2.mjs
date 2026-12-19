import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
const pw = createRequire(resolve(process.argv[2], 'visual/harness.mjs'))('playwright');
for (const engine of ['chromium', 'webkit']) {
  const browser = await pw[engine].launch();
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    const origin = 'http://127.0.0.1:4213';
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== origin) return r.abort();
      if (url.pathname === '/') return r.fulfill({ body: '<body></body>', contentType: 'text/html' });
      return r.continue();
    });
    await page.goto(origin);
    const result = await page.evaluate(async () => {
      const load = (n) => import('/src/lib/' + n + '.ts');
      const [lock, b, magic, cbn, mosaic, qa] = await Promise.all(
        [
          'brushStrokeBuffer',
          'brushEngine',
          'magicFills',
          'colorByNumber',
          'mysteryMosaic',
          'puzzleValidation',
        ].map(load),
      );
      const check = (ok, msg) => {
        if (!ok) throw Error(msg);
      };
      const reject = async (fn, msg) => {
        try {
          await fn();
        } catch {
          return;
        }
        throw Error(msg);
      };
      function canvas(w = 320, h = 160) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c.getContext('2d', { willReadFrequently: true });
      }
      const lines = canvas(),
        paint = canvas();
      const read = () => paint.getImageData(0, 0, 320, 160).data;
      const alpha = (x, y) => paint.getImageData(x, y, 1, 1).data[3];
      const clear = () => paint.clearRect(0, 0, 320, 160);
      const make = (gap = 0, width = 7, a = 1) => {
        lines.clearRect(0, 0, 320, 160);
        lines.globalAlpha = a;
        lines.fillRect(160, 0, width, 160);
        if (gap) lines.clearRect(160, 80, width, gap);
        return lock.buildLineArtBarrierMask(lines.canvas);
      };
      const pick = lock.selectRegion;
      for (const width of [1, 7])
        for (const a of [0.45, 1]) {
          const barrier = make(0, width, a);
          for (let dx = -2; dx <= 2; dx++) {
            const x = 160 + Math.floor(width / 2) + dx;
            const side = pick(barrier, x, 50);
            if (x >= 160 && x < 160 + width) check(!side, 'ink selected');
            else check(side.mask[50 * 320 + (x < 160 ? 280 : 30)] === 0, 'wrong side');
          }
        }
      for (const gap of [1, 2, 4, 8])
        check(pick(make(gap), 20, 40).mask[90 * 320 + 280] === 1, 'door closed');
      const brokenWall = make(1);
      check(
        !pick(lock.bridgeHairlines(brokenWall), 30, 30).mask[30 * 320 + 290] &&
          pick(brokenWall, 30, 30).mask[30 * 320 + 290],
        'bridge changed original',
      );
      check(pick(lock.bridgeHairlines(make(2)), 30, 30).mask[30 * 320 + 290], 'closed wider door');
      const diagonal = canvas(32, 32);
      for (let i = 0; i < 32; i++) diagonal.fillRect(i, i, 1, 1);
      check(!pick(lock.buildLineArtBarrierMask(diagonal.canvas), 1, 28).mask[28 + 32], 'diagonal bleed');
      const wall = make(),
        region = pick(wall, 20, 30);
      check(pick(wall, 63, 30) === region && !pick(wall, 160, 30) && !pick(null, 50, 60), 'cache');
      check(region.mask[160] === 2 && region.mask[159 * 320 + 160] === 2, 'edge fringe');
      for (const mode of ['bucket', 'pillow', 'glitter', 'metallic', 'fade']) {
        clear();
        const ok =
          mode === 'bucket'
            ? b.floodFillRegion(paint.canvas, region, 30, 30, '#8d3221')
            : magic.applyMagicRegionFill({
                paintCtx: paint,
                region,
                startX: 30,
                startY: 30,
                mode,
                primaryHex: '#8d3221',
                opacity: 1,
              });
        check(
          ok &&
            alpha(50, 50) &&
            alpha(159, 80) &&
            !read().some((v, i) => i % 4 === 3 && (i >> 2) % 320 > 160 && v),
          mode + ' bleed or halo',
        );
      }
      const buf = lock.getPooledStrokeBuffer();
      const cfg = {
        type: 'marker',
        opacity: 0.5,
        flow: 1,
        size: 26,
        pressureSensitivity: true,
        color: '#933832',
        evenMarker: true,
        blendStrength: 0.6,
      };
      const point = (x, y = 80) => ({ x, y, pointerType: 'pen', pressure: 0.7, tiltX: 0, tiltY: 0 });
      function stroke(points, settings = cfg, mask = region) {
        const state = b.createBrushEngineState();
        buf.beginStroke(320, 160, mask);
        for (let i = 0; i < points.length; i++)
          b.renderBufferedBrushSegment(buf, points[Math.max(0, i - 1)], points[i], settings, state);
        buf.commitTo(paint, settings.opacity, lock.getStrokeCompositeOp(settings.type));
      }
      clear();
      const line = [point(10), point(100), point(250), point(310)];
      let uploads = 0;
      const upload = buf.maskCtx.putImageData.bind(buf.maskCtx);
      buf.maskCtx.putImageData = (...args) => {
        uploads++;
        return upload(...args);
      };
      stroke(line);
      stroke(line, cfg, pick(wall, 50, 30));
      check(uploads === 1, 'repeat upload');
      clear();
      stroke(line, cfg, pick(wall, 280, 30));
      check(uploads === 2 && !alpha(20, 80) && alpha(250, 80), 'stale region');
      clear();
      stroke(line);
      check(alpha(20, 80) && alpha(159, 80) && !alpha(170, 80), 'earlier dab lost or leak');
      const single = alpha(60, 80);
      clear();
      stroke([...line, ...line.slice().reverse()]);
      check(alpha(60, 80) === single, 'dark retrace');
      stroke(line);
      check(alpha(60, 80) > single, 'second pass');
      paint.fillStyle = 'blue';
      paint.fillRect(167, 0, 153, 160);
      const state = b.createBrushEngineState();
      state.blendMask = region.mask;
      b.renderBrushSegment(paint, point(20), point(300), { ...cfg, type: 'blender' }, state);
      check(paint.getImageData(170, 80, 1, 1).data[2] === 255, 'blend leak');
      stroke(line, { ...cfg, type: 'eraser', opacity: 1 });
      check(alpha(60, 80) < 10 && alpha(190, 80) === 255, 'eraser');
      function pencil(step) {
        clear();
        const state = b.createBrushEngineState(),
          settings = { ...cfg, type: 'pencil', spacedPencil: true, size: 25 };
        for (let x = 16; x <= 304; x += step)
          b.renderBrushSegment(paint, point(Math.max(16, x - step)), point(x), settings, state);
        return read();
      }
      const sparse = pencil(24),
        dense = pencil(3);
      check(
        sparse.some((v) => v) && sparse.every((v, i) => v === dense[i]),
        'pencil changed with sampling',
      );
      const visual = canvas(640, 320);
      visual.fillStyle = '#fffaf0';
      visual.fillRect(0, 0, 640, 320);
      for (let i = 0; i < 4; i++) {
        clear();
        const settings = {
          ...cfg,
          type: i < 2 ? 'pencil' : 'marker',
          spacedPencil: i === 1,
          evenMarker: i === 3,
        };
        const path = Array.from({ length: 110 }, (_, j) => ({
          ...point(10 + j * 2.7, 80 + Math.sin(j * 0.09) * 35),
          pointerType: 'touch',
          pressure: 0.5,
          timestamp: j * 8,
        }));
        stroke(path, settings, i < 2 ? null : region);
        visual.drawImage(paint.canvas, (i % 2) * 320, i < 2 ? 0 : 160);
        if (i >= 2) visual.drawImage(lines.canvas, (i % 2) * 320, 160);
      }
      console.log('paint passed');
      const ids = canvas(320, 160),
        art = canvas();
      ids.fillStyle = 'rgb(1,2,0)';
      ids.fillRect(0, 0, 160, 160);
      ids.fillStyle = 'rgb(2,0,0)';
      ids.fillRect(160, 0, 160, 160);
      art.fillStyle = '#ea7651';
      art.fillRect(0, 0, 320, 160);
      art.fillStyle = '#7569ae';
      art.fillRect(70, 0, 160, 160);
      const meta = {
        width: 320,
        height: 160,
        palette: [
          { num: 1, name: 'Clay', hex: '#ea7651' },
          { num: 2, name: 'Blue', hex: '#7569ae' },
        ],
        regions: [513, 2].map((id, i) => ({
          id,
          colorNum: i + 1,
          labelX: 80 + i * 160,
          labelY: 80,
          areaPx: 25600,
          inscribedRadius: 70,
          bbox: [i * 160, 0, 160, 160],
        })),
      };
      const loadPage = (m) =>
        cbn.loadBakedCbnPuzzle(
          art.canvas.toDataURL(),
          ids.canvas.toDataURL(),
          'data:application/json,' + encodeURIComponent(JSON.stringify(m)),
        );
      const std = await loadPage(meta);
      check(
        std.regionIdMap.every((id, i) => id === (i % 320 < 160 ? 513 : 2)),
        '16-bit map',
      );
      for (const change of [
        (m) => m.width++,
        (m) => m.regions[0].bbox[2]--,
        (m) => m.regions[1].bbox[3]--,
        (m) => m.palette.push(m.palette[0]),
        (m) => (m.regions[0].labelX = 170),
        (m) => (m.regions[0].id = 2),
        (m) => (m.regions[0].colorNum = 7),
        (m) => m.regions[0].areaPx--,
        (m) => m.regions.pop(),
      ]) {
        const broken = structuredClone(meta);
        change(broken);
        await reject(() => loadPage(broken), 'invalid puzzle accepted');
      }
      std.revision = 'synthetic-v1';
      const mp = cbn.buildMasterpiecePuzzle(std);
      check(mp.regions.length > 2, 'detail not split');
      const all = mp.regions.map((r) => r.id);
      cbn.saveCbnProgress('fixture', new Set([513]), 2, 'standard', [513], std.revision);
      cbn.saveCbnProgress('fixture', new Set(all), all.length, 'masterpiece', all, mp.revision);
      check(
        cbn.readCbnSavedMeta('fixture').percent === 50 &&
          cbn.readCbnSavedMeta('fixture', 'masterpiece').percent === 100,
        'cross-mode overwrite',
      );
      await reject(() => cbn.restorePuzzle('fixture', { ...std, revision: 'v2' }), 'revision');
      const undone = all.slice(0, -1);
      cbn.saveCbnProgress('fixture', new Set(undone), all.length, 'masterpiece', undone, mp.revision);
      const item = {
        id: 'fixture',
        artImageUrl: art.canvas.toDataURL(),
        cols: 12,
        rows: 16,
        targetColors: 3,
      };
      const grid = await mosaic.buildMysteryMosaicGrid(item);
      mosaic.saveMosaicProgress(
        item.id,
        [0, 1, 12],
        grid.totalCells,
        'squares',
        'cream',
        undefined,
        mosaic.mosaicRevision(item),
      );
      await reject(() => mosaic.restoreMosaic({ ...item, cols: 16, rows: 12 }), 'grid remapped');
      return {
        meta,
        map: ids.canvas.toDataURL(),
        art: art.canvas.toDataURL(),
        undone,
        visual: visual.canvas.toDataURL(),
        item,
        mp: mp.regions.length,
      };
    });
    await page.reload();
    await page.evaluate(async ({ undone, item }) => {
      const c = await import('/src/lib/colorByNumber.ts'),
        m = await import('/src/lib/mysteryMosaic.ts');
      if (
        String(c.loadCbnFillOrder('fixture', 'masterpiece')) !== String(undone) ||
        String([...c.loadCbnProgress('fixture')]) !== '513' ||
        String(m.restoreMosaic(item).order) !== '0,1,12'
      )
        throw Error('reload');
    }, result);
    writeFileSync(
      resolve('.scratch-qa', 'p2-' + engine + '.png'),
      Buffer.from(result.visual.split(',')[1], 'base64'),
    );
    console.log(
      engine,
      'PASS locks, fills, marker passes, pencil sampling, 16-bit IDs, detail regions',
      result.mp,
      'mode and mosaic reload',
    );
    const ui = await browser.newPage({
      viewport: { width: 1280, height: 920 },
      serviceWorkers: 'block',
    });
    const errors = [];
    ui.on('pageerror', (e) => errors.push(e.message));
    ui.setDefaultTimeout(7000);
    const base = 'http://127.0.0.1:4211';
    await ui.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== base || route.request().method() !== 'GET') return route.abort();
      if (url.pathname.startsWith('/art/') && url.pathname.endsWith('.json'))
        return route.fulfill({ json: result.meta });
      if (url.pathname.startsWith('/art/') || url.pathname.startsWith('/src/assets/')) {
        const data = url.pathname.endsWith('.png') ? result.map : result.art;
        return route.fulfill({
          body: Buffer.from(data.split(',')[1], 'base64'),
          contentType: 'image/png',
        });
      }
      return route.continue();
    });
    const stats = () => ui.evaluate(() => window.__CBN_TEST__.getStats());
    const wait = async (n) =>
      ui.waitForFunction((n) => window.__CBN_TEST__?.getStats().totalRegions === n, n);
    const swipe = (n) => ui.evaluate((n) => window.__CBN_TEST__.simulateSwipe(n, 1), n);
    const open = async () => {
      await ui.goto(base);
      await ui.getByText('Color by Number', { exact: true }).first().click();
      await ui.getByLabel('Search Color by Number puzzles').fill('Cozy Fireplace');
      await ui.getByText('Cozy Fireplace & Cat', { exact: true }).last().click();
    };
    await open();
    await wait(2);
    await swipe(1);
    if ((await stats()).filledCount !== 1) throw Error('swipe');
    await ui.getByRole('button', { name: 'Find next region' }).click();
    await open();
    await wait(2);
    if ((await stats()).filledCount !== 1) throw Error('interrupted Find');
    await ui.getByText('Masterpiece+', { exact: true }).first().click();
    await wait(result.mp);
    if ((await stats()).filledCount !== 0) throw Error('detail leak');
    await swipe((await stats()).activeColor);
    await ui.getByRole('button', { name: 'Undo last fill' }).click();
    if ((await stats()).filledCount !== 0) throw Error('undo');
    await ui.getByText('Standard', { exact: true }).first().click();
    await wait(2);
    await swipe(2);
    if ((await stats()).progressPct !== 100) throw Error('completion');
    await open();
    await wait(2);
    if ((await stats()).progressPct !== 100 || errors.length) throw Error('reload ' + errors.join(','));
    console.log(engine, 'PASS Find interruption, detail switch, undo, completion and reload');
  } finally {
    await browser.close();
  }
}
