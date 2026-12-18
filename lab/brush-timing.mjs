import { h } from './browser.mjs';
const browser = await h.webkit.launch();
try {
  const origin = 'http://127.0.0.1:4213';
  for (const root of process.argv.slice(3).concat('')) {
    if (root && !/^\/[.\w/-]+$/.test(root)) throw Error('Use a local module path');
    const page = await browser.newPage();
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== origin) return r.abort();
      if (url.pathname === '/') return r.fulfill({ body: '<body></body>', contentType: 'text/html' });
      return r.continue();
    });
    await page.goto(origin);
    console.log(
      root || 'current',
      await page.evaluate(async (root) => {
        const engine = await import(root + '/src/lib/brushEngine.ts');
        const { BRUSH_PRESETS } = await import(root + '/src/data/palettes.ts');
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 140;
        const ctx = canvas.getContext('2d');
        const results = {};
        const path = Array.from({ length: 101 }, (_, i) => ({
          x: 16 + i * 2.8,
          y: 70 + Math.sin(i * 0.14) * 32,
          pressure: 0.5,
          tiltX: 0,
          tiltY: 0,
          pointerType: 'touch',
          timestamp: i * 8,
        }));
        for (const id of ['nosesheen', 'candywrap', 'chrome', 'waxseal', 'airbrush', 'blender']) {
          const p = BRUSH_PRESETS.find((p) => p.id === id);
          const settings = {
            type: id,
            size: Math.min(22, Math.max(8, p.defaultSize || 14)),
            opacity: p.defaultOpacity ?? 0.9,
            flow: p.defaultFlow ?? 0.85,
            color: p.suggestedColor || '#db3466',
            pressureSensitivity: true,
            blendStrength: 0.65,
          };
          const times = [];
          for (let i = 0; i < 8; i++) {
            ctx.clearRect(0, 0, 320, 140);
            if (id === 'blender') {
              ctx.fillStyle = '#da4422';
              ctx.fillRect(0, 0, 320, 70);
              ctx.fillStyle = '#003388';
              ctx.fillRect(0, 70, 320, 70);
            }
            const state = engine.createBrushEngineState();
            const start = performance.now();
            for (let j = 1; j <= 100; j++)
              engine.renderBrushSegment(ctx, path[j - 1], path[j], settings, state);
            ctx.getImageData(0, 0, 320, 140);
            times.push(performance.now() - start);
          }
          results[id] = { cold: times[0], median: times.slice(1).sort((a, b) => a - b)[3] };
        }
        return results;
      }, root),
    );
    await page.close();
  }
} finally {
  await browser.close();
}
