import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { storageBundle } from './storage.mjs';
import { build } from 'esbuild';
const pw = createRequire(resolve(process.argv[2], 'visual/harness.mjs'))('playwright');
for (const engine of ['chromium', 'webkit']) {
  const browser = await pw[engine].launch();
  try {
    const page = await browser.newPage();
    await page.route('**/*', (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' }));
    await page.goto('http://127.0.0.1:4210');
    await page.addScriptTag({ content: await storageBundle() });
    console.log(
      engine,
      await page.evaluate(async () => {
        const check = (ok) => {
          if (!ok) throw Error('Gallery mismatch');
        };
        const name = 'hearth_and_hue_studio_db';
        const cover = document.createElement('canvas');
        cover.width = 420;
        cover.height = 560;
        const brush = cover.getContext('2d');
        const covers = Array.from({ length: 100 }, (_, i) => {
          brush.fillStyle = 'white';
          brush.fillRect(0, 0, 420, 560);
          brush.fillStyle = 'navy';
          brush.font = '32px sans-serif';
          brush.fillText('Synthetic ' + i, 25, 80);
          for (let x = 0; x < 400; x += 20) brush.fillRect(x, 125 + ((x + i) % 60), 10, 230);
          return cover.toDataURL('image/jpeg', 0.8);
        });
        await new Promise((resolve, reject) => {
          const open = indexedDB.open(name, 2);
          open.onupgradeneeded = () => {
            const db = open.result;
            db.createObjectStore('project_history', { keyPath: 'projectId' });
            const store = db.createObjectStore('projects', { keyPath: 'id' });
            for (let i = 0; i < 100; i++)
              store.add({
                ownerId: 'local',
                id: String(i),
                updatedAtMs: i,
                thumbnailDataUrl: covers[i],
                paintLayerDataUrl: 'x'.repeat(350000) + i,
                customLineArtDataUrl: 'y'.repeat(120000),
                fxLayerJson: '[]',
              });
          };
          open.onsuccess = () => {
            open.result.close();
            resolve();
          };
          open.onerror = () => reject(open.error);
        });
        const original = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...args) {
          if (this.name === 'cards') this.transaction.abort();
          else return original.apply(this, args);
        };
        await studio.loadGallery().then(
          () => {
            throw Error('Upgrade unexpectedly succeeded');
          },
          () => {},
        );
        IDBObjectStore.prototype.put = original;
        const cards = await studio.loadGallery();
        check(
          cards.length === 100 &&
            cards.every(
              (c, i) =>
                c.id === String(99 - i) &&
                c.thumbnailDataUrl === covers[c.id] &&
                !('paintLayerDataUrl' in c || 'fxLayerJson' in c || 'customLineArtDataUrl' in c),
            ),
        );
        const median = async (fn) => {
          const times = [];
          for (let i = 0; i < 5; i++) {
            const t = performance.now();
            await fn();
            times.push(performance.now() - t);
          }
          return times.sort((a, b) => a - b)[2];
        };
        const full = await median(studio.loadLocalProjects),
          gallery = await median(studio.loadGallery);
        const showFirst = async (load) => {
          const rows = await load();
          const img = new Image();
          img.src = rows[0].thumbnailDataUrl;
          document.body.replaceChildren(img);
          await img.decode();
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        };
        const firstFull = await median(() => showFirst(studio.loadLocalProjects));
        const firstCard = await median(() => showFirst(studio.loadGallery));
        const openOne = await median(() => studio.resolveProject(cards[0]));
        const row = await studio.resolveProject(cards[0]);
        check(row.paintLayerDataUrl.endsWith('99'));
        await studio.saveLocalProject({ ...row, thumbnailDataUrl: 'replacement', localRevision: 'new' });
        check((await studio.loadGallery())[0].thumbnailDataUrl === 'replacement');
        check(
          await studio.resolveProject(cards[0]).then(
            () => false,
            () => true,
          ),
        );
        await studio.deleteProjectHybrid(
          await studio.resolveProject((await studio.loadGallery())[0]),
          null,
        );
        check(
          (await studio.loadGallery()).length === 99 && (await studio.loadLocalProjects()).length === 99,
        );
        return { full, gallery, firstFull, firstCard, openOne };
      }),
    );
    const bundle = await build({
      stdin: {
        contents: "export * from './src/lib/paintHistory';export * from './src/lib/historyStack'",
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
      globalName: 'paint',
    });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    console.log(
      engine,
      await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 900;
        canvas.height = 1200;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const read = () => ctx.getImageData(0, 0, 900, 1200);
        let state = paint.createEmptyHistoryStack();
        for (let i = 0; i < 28; i++) {
          ctx.fillStyle = 'rgba(200,58,67,.4)';
          ctx.fillRect(i * 20, i * 30, 52, 31);
          state = paint.pushToHistoryStack(state, {
            frame: paint.capturePaint(ctx, state.entries[state.index]?.frame, {
              top: i * 30,
              bottom: i * 30 + 31,
            }),
            master: read(),
            fx: i,
          });
        }
        const bytes = () =>
          [...new Set(state.entries.flatMap((e) => e.frame))].reduce((n, b) => n + b.data.byteLength, 0);
        const small = bytes();
        const verify = () => {
          const { master, fx } = state.entries[state.index];
          const data = read().data;
          if (fx !== state.index + 3 || !data.every((v, i) => v === master.data[i]))
            throw Error('History drift');
        };
        const step = (fn) => {
          const prev = state.entries[state.index];
          state = fn(state);
          paint.restoreFrame(ctx, state.entries[state.index].frame, prev.frame);
        };
        const undo = () => step(paint.stepUndoInStack),
          redo = () => step(paint.stepRedoInStack);
        while (state.index) {
          undo();
          verify();
        }
        while (state.index < 24) {
          redo();
          verify();
        }
        const captureTime = (fn) => {
          const start = performance.now();
          for (let i = 0; i < 30; i++) fn();
          return (performance.now() - start) / 30;
        };
        const buffered = captureTime(() =>
          paint.capturePaint(ctx, state.entries[24].frame, { top: 810, bottom: 841 }),
        );
        const readFull = captureTime(read),
          readBands = captureTime(() => paint.capturePaint(ctx, state.entries[24].frame));
        const time = (fn) => {
          const t = performance.now();
          for (let i = 0; i < 8; i++) for (let j = 23; j >= 0; j--) fn(j);
          return (performance.now() - t) / 192;
        };
        const baseline = time((j) => ctx.putImageData(state.entries[j].master, 0, 0));
        const shared = time((j) =>
          paint.restoreFrame(
            ctx,
            state.entries[j].frame,
            j === 23 ? undefined : state.entries[j + 1].frame,
          ),
        );
        paint.restoreFrame(ctx, state.entries[24].frame);
        undo();
        ctx.fillStyle = 'red';
        ctx.fillRect(0, 0, 900, 1200);
        const broad = paint.capturePaint(ctx, state.entries[state.index].frame);
        state = paint.pushToHistoryStack(state, { frame: broad, master: read(), fx: 27 });
        if (paint.stepRedoInStack(state).index !== state.index) throw Error('Stale redo');
        undo();
        verify();
        redo();
        verify();
        for (let i = 0; i < 25; i++) {
          ctx.fillStyle = 'rgb(' + i + ',60,77)';
          ctx.fillRect(0, 0, 900, 1200);
          state = paint.pushToHistoryStack(state, {
            frame: paint.capturePaint(ctx, state.entries[state.index].frame),
          });
        }
        const full = 25 * 900 * 1200 * 4;
        if (bytes() !== full || small >= full / 2) throw Error('Retained byte budget exceeded');
        return { small, full, baseline, shared, readFull, readBands, buffered };
      }),
    );
  } finally {
    await browser.close();
  }
}
