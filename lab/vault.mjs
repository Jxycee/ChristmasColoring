/**
 * Synthetic drill only. Run inside a new, isolated Playwright context.
 * Use the real stores only in the empty test profile. Never activate a restore.
 */
export async function vaultDrill(backup) {
  const check = (ok, reason) => {
    if (!ok) throw Error(reason);
  };
  function image(color) {
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    const ctx = c.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(1, 2, 4, 3);
    return c.toDataURL();
  }
  const fx = studio.serializeFxStrokes([
    { id: 'star', type: 'glitter', seed: 17, nodes: [{ x: 2, y: 3 }] },
  ]);
  const projects = ['custom', 'stock'].map((sourceType) => ({
    id: sourceType,
    ownerId: 'local',
    sourceType,
    title: 'Fixture',
    category: 'Winter',
    lineStyle: 'bold',
    stockPageId: sourceType === 'stock' ? 'fixture-v1' : '',
    customLineArtDataUrl: sourceType === 'custom' ? image('black') : '',
    paper: 'construction',
    paintLayerDataUrl: image('#abc8'),
    thumbnailDataUrl: image('green'),
    fxLayerJson: fx,
    syncedToCloud: false,
    createdAtMs: 1,
    updatedAtMs: 2,
  }));
  const history = projects.map(({ id }) => ({
    projectId: id,
    updatedAtMs: 2,
    undoSnapshots: [image('red'), image('blue')],
    undoFxSnapshots: ['[]', fx],
    redoSnapshots: [image('orange')],
    redoFxSnapshots: ['[]'],
  }));
  const progress = [
    'cbn_filled_',
    'cbn_order_',
    'cbn_meta_',
    'mosaic_order_',
    'mosaic_meta_',
    'mosaic_preview_',
  ].map((prefix) => ({
    key: prefix + 'fixture',
    value: prefix.includes('preview')
      ? image('pink')
      : prefix.includes('meta')
        ? '{"total":2}'
        : '[1,2]',
  }));
  if (!backup) {
    for (const [i, p] of projects.entries()) await studio.commitStudioProject(p, null, 1, history[i]);
    for (const { key, value } of progress) localStorage.setItem(key, value);
    return studio.exportLocalVaultBackup('local');
  }
  const restore = (text = backup) => studio.importLocalVaultBackup(text, 'local');
  async function mustReject(text) {
    const rejected = await restore(text).then(
      () => false,
      () => true,
    );
    check(rejected, 'negative control accepted');
  }
  const broken = JSON.parse(backup);
  delete broken.projects[0].fxLayerJson;
  await mustReject(JSON.stringify(broken));
  async function signedMutation(change) {
    const { sha256, ...body } = JSON.parse(backup);
    change(body);
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(body)));
    const hash = Array.from(new Uint8Array(bytes), (v) => v.toString(16).padStart(2, '0')).join('');
    await mustReject(JSON.stringify({ ...body, sha256: hash }));
  }
  await signedMutation((body) => (body.projects[0].paper = 'bogus'));
  await signedMutation((body) => (body.histories[0].projectId = 'orphan'));
  await signedMutation((body) => body.projects.push(body.projects[0]));
  await signedMutation((body) => (body.puzzles.hh_pending_cloud_deletes = '[]'));
  await signedMutation((body) => body.histories[0].undoFxSnapshots.pop());
  await signedMutation((body) => (body.projects[1].stockPageId = 'missing'));
  const originalFetch = window.fetch;
  window.fetch = async () => new Response('different', { headers: { 'Content-Type': 'image/png' } });
  await mustReject(backup);
  window.fetch = originalFetch;
  const add = IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add = function (...args) {
    if (this.name === 'project_history') {
      this.transaction.abort();
      return;
    }
    return add.apply(this, args);
  };
  await mustReject(backup);
  IDBObjectStore.prototype.add = add;
  check((await studio.loadLocalProjects()).length === 0, 'partial restore');
  await studio.commitStudioProject({ ...projects[0], title: 'Existing' }, null, 1, history[0]);
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k === 'mosaic_meta_fixture') throw new DOMException('full', 'QuotaExceededError');
    return set.call(this, k, v);
  };
  await mustReject(backup);
  Storage.prototype.setItem = set;
  check(
    progress.every(({ key }) => localStorage.getItem(key) === null),
    'partial puzzle after quota',
  );
  check((await studio.loadLocalProjects()).length === 3, 'missing committed copies');

  check((await restore()) === 0, 'duplicate retry');
  const all = await studio.loadLocalProjects();
  check(all.find((p) => p.id === 'custom').title === 'Existing', 'collision overwrote artwork');
  for (const item of progress) check(localStorage.getItem(item.key) === item.value, 'missing progress');
  const restored = all.filter((p) => p.recovered);
  for (const project of restored) {
    const src = projects.find((p) => p.sourceType === project.sourceType);
    check(
      project.paper === src.paper && project.paintLayerDataUrl === src.paintLayerDataUrl &&
        project.customLineArtDataUrl === src.customLineArtDataUrl,
      'changed paint',
    );
    check(studio.parseFxStrokes(project.fxLayerJson).length === 1, 'invalid FX');
    function render(data) {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d');
      studio.renderAnimatedFxLayer(ctx, studio.parseFxStrokes(data), 0.75);
      const bytes = ctx.getImageData(0, 0, c.width, c.height).data;
      check(
        bytes.some((v) => v),
        'empty rendered FX',
      );
      return c.toDataURL();
    }
    check(render(src.fxLayerJson) === render(project.fxLayerJson), 'fixed-time FX changed');
    const h = await studio.loadLocalProjectHistory(project.id);
    for (const k of ['undoSnapshots', 'redoSnapshots', 'undoFxSnapshots', 'redoFxSnapshots'])
      check(JSON.stringify(h[k]) === JSON.stringify(history[0][k]), 'changed history');
    for (const png of [project.paintLayerDataUrl, ...h.undoSnapshots, ...h.redoSnapshots]) {
      const img = new Image();
      img.src = png;
      await img.decode();
      check(img.width === 8 && img.height === 8, 'wrong dimensions');
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.drawImage(img, 0, 0);
      check(
        ctx.getImageData(0, 0, 1, 1).data[3] === 0 && ctx.getImageData(1, 2, 1, 1).data[3] > 0,
        'lost alpha',
      );
    }
  }
  return { copies: restored.length, progress: progress.length };
}
