import { isPaper } from './paper';
import { projectWriter } from './cards';
import { PUZZLE_RESTORE } from './scratchMode';
import { findStockPageById, getStockPagePreviewUrl } from '../data/stockPages';
import type { SavedProject } from '../types';
import type { PersistedProjectHistory } from './storage';

export async function digest(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return hashBytes(bytes);
}

async function hashBytes(bytes: Uint8Array<ArrayBuffer>) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
}

async function stockRevisions(projects: SavedProject[]) {
  const result: Record<string, string> = Object.create(null);
  // Resolve legacy, unpinned IDs before checking any pinned variants.
  const ordered = [...projects].sort((a,b) => Number(!!a.stockAsset) - Number(!!b.stockAsset));
  for (const project of ordered) {
    if (project.sourceType !== 'stock') continue;
    const id = project.stockPageId;
    // Preserve the original v2 manifest key for a single revision. Only a
    // second revision of the same page needs its own dependency entry.
    const key = project.stockAsset && result[id] && !project.stockAsset.startsWith('/art/' + result[id] + '.')
      ? project.stockAsset : id;
    if (result[key]) continue;
    const page = findStockPageById(project.stockPageId, project.stockAsset);
    requireValid(page);
    const url = new URL(getStockPagePreviewUrl(page), location.origin);
    requireValid(url.origin === location.origin);
    const response = await fetch(url, { redirect: 'error' });
    requireValid(response.ok && response.headers.get('content-type')?.startsWith('image/'));
    result[key] = await hashBytes(new Uint8Array(await response.arrayBuffer()));
    if (project.stockAsset) requireValid(project.stockAsset.startsWith('/art/' + result[key] + '.'));
  }
  return result;
}

const puzzle = /^(?:cbn_(?:order|filled|meta)|mosaic_(?:order|meta|preview))_[a-zA-Z0-9_-]{1,160}$/;
function progress() {
  requireValid(!localStorage.getItem(PUZZLE_RESTORE));
  return Object.fromEntries(
    Object.keys(localStorage)
      .filter((k) => puzzle.test(k))
      .sort()
      .map((k) => [k, localStorage.getItem(k)!]),
  );
}

export async function capture(db: IDBDatabase, owner: string, projectId?: string) {
  if (!owner) throw Error('Choose an owner');
  // Legacy puzzles belong to the device, not to a signed-in account.
  const includePuzzles = projectId === undefined && owner === 'local';
  const puzzles = includePuzzles ? progress() : {};
  const tx = db.transaction(['projects', 'project_history']);
  const p = tx.objectStore('projects').getAll(projectId);
  const h = tx.objectStore('project_history').getAll(projectId);
  await finished(tx);
  const projects = (p.result as SavedProject[])
    .filter((row) => row.ownerId === owner)
    .map((row) => ({ ...row, fxLayerJson: row.fxLayerJson ?? '' }));
  if (projectId !== undefined) requireValid(projects.length === 1 && !projects[0].pendingDelete);
  const ids = new Set(projects.map((row) => row.id));
  const histories = (h.result as PersistedProjectHistory[])
    .filter((row) => ids.has(row.projectId))
    .map((row) => ({
      ...row,
      // Projects predating animated history have paint-only snapshots.
      undoFxSnapshots: row.undoFxSnapshots ?? row.undoSnapshots.map(() => ''),
      redoFxSnapshots: row.redoFxSnapshots ?? row.redoSnapshots.map(() => ''),
    }));
  if (includePuzzles && JSON.stringify(progress()) !== JSON.stringify(puzzles))
    throw Error('Puzzle changed');
  const stock = await stockRevisions(projects);
  const body = { version: 2, edition: 'hearth', owner, projects, histories, puzzles, stock };
  const file = JSON.stringify({ ...body, sha256: await digest(body) });
  requireValid(new Blob([file]).size <= 256 * 1024 * 1024);
  return file;
}

function finished(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? Error('Recovery aborted'));
  });
}

function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid or incomplete vault');
}

async function image(url: string) {
  requireValid(
    typeof url === 'string' &&
      url.length <= 16 * 1024 * 1024 &&
      /^data:image\/(png|jpeg|webp);base64,/.test(url),
  );
  const img = new Image();
  img.src = url;
  await img.decode();
  requireValid(img.naturalWidth * img.naturalHeight <= 8000000);
}

function fx(json: string) {
  requireValid(typeof json === 'string');
  if (!json) return;
  const strokes = JSON.parse(json);
  requireValid(Array.isArray(strokes));
  for (const stroke of strokes) {
    requireValid(typeof stroke.type === 'string' && Array.isArray(stroke.nodes) && stroke.nodes.length);
    for (const node of stroke.nodes) requireValid(Number.isFinite(node.x) && Number.isFinite(node.y));
  }
}

// Verify the entire file before opening a write transaction. Imported records
// never inherit cloud capabilities, pending operations or live project IDs.
export async function recover(db: IDBDatabase, text: string, owner: string) {
  return navigator.locks.request('hearth-vault-restore', () => restoreLocked(db, text, owner));
}

async function restoreLocked(db: IDBDatabase, text: string, owner: string) {
  requireValid(owner && text.length <= 256 * 1024 * 1024);
  const parsed = JSON.parse(text);
  const { sha256, ...body } = Array.isArray(parsed) ? { version: 1, projects: parsed } : parsed;
  const legacy =
    (body.version === 1 || body.version === undefined) &&
    !('histories' in body || 'puzzles' in body || 'sha256' in parsed);
  requireValid(
    legacy ||
      (body.version === 2 &&
        body.owner === owner &&
        body.edition === 'hearth' &&
        sha256 === (await digest(body))),
  );
  const projects: SavedProject[] = body.projects;
  const histories: PersistedProjectHistory[] = legacy ? [] : body.histories;
  const puzzles: Record<string, string> = legacy ? {} : body.puzzles;
  requireValid(
    Array.isArray(projects) &&
      Array.isArray(histories) &&
      puzzles &&
      typeof puzzles === 'object' &&
      !Array.isArray(puzzles),
  );
  const ids = new Set<string>();
  const copies: SavedProject[] = [];
  const paired = new Map<string, PersistedProjectHistory>();
  for (const h of histories) {
    requireValid(!paired.has(h.projectId));
    for (const [urls, layers] of [
      [h.undoSnapshots, h.undoFxSnapshots],
      [h.redoSnapshots, h.redoFxSnapshots],
    ]) {
      requireValid(
        Array.isArray(urls) &&
          urls.length <= 10 &&
          Array.isArray(layers) &&
          layers.length === urls.length,
      );
      for (const url of urls) await image(url);
      layers.forEach(fx);
    }
    paired.set(h.projectId, h);
  }
  for (const p of projects) {
    requireValid(
      typeof p.id === 'string' &&
        /^[\w-]{1,128}$/.test(p.id) &&
        !ids.has(p.id) &&
        (legacy || p.ownerId === owner) &&
        ['stock', 'custom', 'blank'].includes(p.sourceType) &&
        ['fine', 'standard', 'bold'].includes(p.lineStyle) &&
        (p.paper === undefined || isPaper(p.paper)) &&
        typeof p.title === 'string' &&
        typeof p.category === 'string' &&
        Number.isFinite(p.createdAtMs) &&
        Number.isFinite(p.updatedAtMs) &&
        typeof p.stockPageId === 'string' &&
        (p.stockAsset === undefined || (p.sourceType === 'stock' && typeof p.stockAsset === 'string' &&
          /^\/art\/[a-f0-9]{64}\.(?:png|jpe?g|webp)$/i.test(p.stockAsset))) &&
        (p.sourceType !== 'stock' || p.stockPageId) &&
        typeof p.customLineArtDataUrl === 'string' &&
        typeof p.paintLayerDataUrl === 'string' &&
        typeof p.thumbnailDataUrl === 'string',
    );
    if (p.sourceType === 'custom' || p.customLineArtDataUrl) await image(p.customLineArtDataUrl);
    if (p.paintLayerDataUrl) await image(p.paintLayerDataUrl);
    if (p.thumbnailDataUrl) await image(p.thumbnailDataUrl);
    fx(legacy ? (p.fxLayerJson ?? '') : p.fxLayerJson!);
    const id = 'recovered_' + (await digest([owner, p, paired.get(p.id)]));
    ids.add(p.id);
    copies.push({
      id,
      ownerId: owner,
      title: p.title,
      category: p.category,
      lineStyle: p.lineStyle,
      sourceType: p.sourceType,
      stockPageId: p.stockPageId,
      stockAsset: p.stockAsset,
      paintLayerDataUrl: p.paintLayerDataUrl,
      customLineArtDataUrl: p.customLineArtDataUrl,
      thumbnailDataUrl: p.thumbnailDataUrl,
      ...(p.paper ? {paper:p.paper} : {}),
      fxLayerJson: p.fxLayerJson ?? '',
      createdAtMs: p.createdAtMs,
      updatedAtMs: p.updatedAtMs,
      syncedToCloud: false,
      localRevision: crypto.randomUUID(),
      recovered: true,
    });
  }
  for (const h of histories) requireValid(ids.has(h.projectId));
  const stock = await stockRevisions(projects);
  if (!legacy) requireValid(JSON.stringify(stock) === JSON.stringify(body.stock));
  for (const [key, value] of Object.entries(puzzles)) {
    requireValid(owner === 'local' && puzzle.test(key) && typeof value === 'string');
    if (key.startsWith('mosaic_preview_')) await image(value);
    else {
      const data = JSON.parse(value);
      requireValid(
        key.includes('_meta_')
          ? data && typeof data === 'object' && !Array.isArray(data)
          : Array.isArray(data) && data.every((n) => Number.isSafeInteger(n) && n >= 0),
      );
    }
    const prior = localStorage.getItem(key);
    requireValid(prior === null || prior === value);
  }
  const keys = Object.keys(puzzles);
  const pending = keys.length ? localStorage.getItem(PUZZLE_RESTORE) : null;
  if (pending) requireValid(JSON.parse(pending).sha256 === sha256);
  const missing = keys.filter((key) => localStorage.getItem(key) === null);
  // IndexedDB provides atomic staging. Deterministic keys make a retry after
  // interruption safe, even between the IDB commit and device puzzle writes.
  const tx = db.transaction(['projects', 'project_history', 'cards'], 'readwrite');
  const done = finished(tx);
  // Record the intent before the first project can commit. Never overwrite
  // the marker of an interrupted attempt with a shorter list of keys.
  const starting = !pending && missing.length > 0;
  if (starting) {
    try {
      localStorage.setItem(PUZZLE_RESTORE, JSON.stringify({ sha256, keys: missing }));
    } catch (error) {
      tx.abort();
      await done.catch(() => {});
      throw error;
    }
  }
  const store = tx.objectStore('projects');
  let added = 0;
  copies.forEach((copy, i) => {
    const req = store.getKey(copy.id);
    req.onsuccess = () => {
      if (req.result !== undefined) return;
      projectWriter(tx).add(copy);
      const history = paired.get(projects[i].id);
      if (history)
        tx.objectStore('project_history').add({
          projectId: copy.id,
          updatedAtMs: copy.updatedAtMs,
          undoSnapshots: history.undoSnapshots,
          redoSnapshots: history.redoSnapshots,
          undoFxSnapshots: history.undoFxSnapshots,
          redoFxSnapshots: history.redoFxSnapshots,
        });
      added++;
    };
  });
  try {
    await done;
  } catch (error) {
    if (starting) localStorage.removeItem(PUZZLE_RESTORE);
    throw error;
  }
  const inserted: string[] = [];
  try {
    for (const [key, value] of Object.entries(puzzles)) {
      const existing = localStorage.getItem(key);
      if (existing === null) {
        localStorage.setItem(key, value);
        inserted.push(key);
      } else requireValid(existing === value);
    }
  } catch (error) {
    for (const key of inserted) {
      if (localStorage.getItem(key) === puzzles[key]) localStorage.removeItem(key);
    }
    if (starting) localStorage.removeItem(PUZZLE_RESTORE);
    throw error;
  }
  if (pending || starting) localStorage.removeItem(PUZZLE_RESTORE);
  return added;
}
