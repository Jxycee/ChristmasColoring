import { paperOrDefault, type Paper } from './paper';
import { findStockPageById } from '../data/stockPages';
import { projectCard, projectWriter } from './cards';
import type { ProjectCard } from '../types';
import { capture, recover, digest } from './vault';
import {
  collection,
  runTransaction,
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db as cloudDb, handleFirestoreError, OperationType } from './firebase';
import type { LineStyle, SavedProject } from '../types';

// Volumetric limits synchronized verbatim with firebase-blueprint.json & firestore.rules
const MAX_TITLE_LEN = 120;
const MAX_CATEGORY_LEN = 60;
const MAX_STOCK_ID_LEN = 80;
const MAX_THUMBNAIL_LEN = 160000;
const MAX_PAINT_LAYER_LEN = 450000;
const MAX_CUSTOM_LINE_ART_LEN = 260000;
const MAX_FX_LAYER_LEN = 180000;
const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

// Local IndexedDB store for instant offline iPad support, full-res artwork caching & undo/redo history
const DB_NAME = 'hearth_and_hue_studio_db';
const DB_VERSION = 3;
const STORE_PROJECTS = 'projects';
const STORE_HISTORY = 'project_history';
const MAX_LOCAL_UNDO_SNAPSHOTS = 10;
const MAX_LOCAL_REDO_SNAPSHOTS = 10;

import { isScratchSession } from './scratchMode';

export interface PersistedProjectHistory {
  projectId: string;
  undoSnapshots: string[];
  redoSnapshots: string[];
  /** Optional parallel FX JSON snapshots synchronized 1:1 with undoSnapshots/redoSnapshots */
  undoFxSnapshots?: string[];
  redoFxSnapshots?: string[];
  updatedAtMs: number;
}

let cachedLocalDbPromise: Promise<IDBDatabase> | null = null;

function openLocalDb(): Promise<IDBDatabase> {
  if (cachedLocalDbPromise) return cachedLocalDbPromise;
  cachedLocalDbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains('cards')) {
        const cards = database.createObjectStore('cards', { keyPath: 'id' });
        if (database.objectStoreNames.contains(STORE_PROJECTS)) {
          const scan = req.transaction!.objectStore(STORE_PROJECTS).openCursor();
          scan.onsuccess = () => {
            const cursor = scan.result;
            if (!cursor) return;
            cards.put(projectCard(cursor.value));
            cursor.continue();
          };
        }
      }
      if (!database.objectStoreNames.contains(STORE_PROJECTS)) {
        database.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(STORE_HISTORY)) {
        database.createObjectStore(STORE_HISTORY, { keyPath: 'projectId' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => {
        cachedLocalDbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        cachedLocalDbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      cachedLocalDbPromise = null;
      reject(req.error);
    };
  });
  return cachedLocalDbPromise;
}

export const loadLocalProjects = () => readRows<SavedProject>(STORE_PROJECTS);
export const loadGallery = () => readRows<ProjectCard>('cards');

export async function resolveProject(card: ProjectCard, includePendingDelete = false): Promise<SavedProject> {
  // Live cloud rows can arrive before the local cache transaction finishes.
  if ('paintLayerDataUrl' in card) return card as SavedProject;
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE_PROJECTS).objectStore(STORE_PROJECTS).get(card.id);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      if (!sameRevision(req.result, card) || (!includePendingDelete && req.result.pendingDelete)) reject(Error('Artwork changed'));
      else resolve(req.result);
    };
  });
}

async function readRows<T extends ProjectCard>(name: string): Promise<T[]> {
  const database = await openLocalDb();
  return await new Promise<T[]>((resolve, reject) => {
    const tx = database.transaction(name, 'readonly');
    const store = tx.objectStore(name);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as T[]) || [];
      rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

type HistoryWindow = Omit<PersistedProjectHistory, 'projectId' | 'updatedAtMs'>;

// Serialize the compare and both writes across tabs.
async function changeLocal(
  id: string,
  apply: (prior: SavedProject | undefined, projects: ReturnType<typeof projectWriter>, history: IDBObjectStore) => void,
) {
  const database = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction([STORE_PROJECTS, STORE_HISTORY, 'cards'], 'readwrite');
    const store = tx.objectStore(STORE_PROJECTS);
    const read = store.get(id);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? Error('Local save aborted'));
    read.onsuccess = () => {
      try {
        apply(read.result, projectWriter(tx), tx.objectStore(STORE_HISTORY));
      } catch (error) {
        reject(error);
        tx.abort();
      }
    };
  });
}

export async function saveLocalProject(
  project: SavedProject,
  history?: HistoryWindow,
  expected?: string,
) {
  if (isScratchSession()) return;
  await changeLocal(project.id, (prior, store, stack) => {
    if (prior && prior.ownerId !== project.ownerId) throw Error('Different vault owner');
    if (expected !== undefined && expected !== (prior?.localRevision ?? '')) {
      // A second editor won the race. Keep the current canvas under its own ID.
      project.id = generateSafeProjectId();
      project.title = ('Copy · ' + project.title).slice(0, 120);
      project.recovered = true;
      store.add(project);
    } else {
      project.cloudBase = prior?.cloudBase;
      project.recovered = prior?.recovered;
      store.put(project);
    }
    if (history) stack.put({ ...history, projectId: project.id, updatedAtMs: project.updatedAtMs });
  });
}

export async function loadLocalProjectHistory(
  projectId: string,
): Promise<PersistedProjectHistory | null> {
  if (!projectId) return null;
  const database = await openLocalDb();
  return await new Promise<PersistedProjectHistory | null>((resolve, reject) => {
    const tx = database.transaction(STORE_HISTORY, 'readonly');
    const req = tx.objectStore(STORE_HISTORY).get(projectId);
    req.onsuccess = () => {
      const rec = req.result as PersistedProjectHistory | undefined;
      if (!rec) {
        resolve(null);
        return;
      }
      resolve({
        projectId: rec.projectId,
        undoSnapshots: Array.isArray(rec.undoSnapshots)
          ? rec.undoSnapshots.slice(-MAX_LOCAL_UNDO_SNAPSHOTS)
          : [],
        redoSnapshots: Array.isArray(rec.redoSnapshots)
          ? rec.redoSnapshots.slice(0, MAX_LOCAL_REDO_SNAPSHOTS)
          : [],
        undoFxSnapshots: Array.isArray(rec.undoFxSnapshots)
          ? rec.undoFxSnapshots.slice(-MAX_LOCAL_UNDO_SNAPSHOTS)
          : [],
        redoFxSnapshots: Array.isArray(rec.redoFxSnapshots)
          ? rec.redoFxSnapshots.slice(0, MAX_LOCAL_REDO_SNAPSHOTS)
          : [],
        updatedAtMs: typeof rec.updatedAtMs === 'number' ? rec.updatedAtMs : Date.now(),
      });
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteLocalProjectHistory(projectId: string): Promise<void> {
  if (!projectId || isScratchSession()) return;
  try {
    const database = await openLocalDb();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_HISTORY, 'readwrite');
      tx.objectStore(STORE_HISTORY).delete(projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Local IndexedDB history delete skipped:', err);
  }
}

export async function exportLocalVaultBackup(ownerId: string, projectId?: string): Promise<string> {
  if (isScratchSession()) throw Error('Practice session');
  return capture(await openLocalDb(), ownerId, projectId);
}

export async function importLocalVaultBackup(jsonText: string, ownerId: string): Promise<number> {
  if (isScratchSession()) throw Error('Practice session');
  return recover(await openLocalDb(), jsonText, ownerId);
}

// Copy only an explicitly selected guest revision. Keep its original and history intact.
export async function copyGuestDrawing(card: ProjectCard, uid: string) {
  if (card.ownerId !== 'local' || card.pendingDelete || !uid || uid === 'local' || isScratchSession())
    throw Error('Invalid guest selection');
  const history = await loadLocalProjectHistory(card.id);
  const project = await resolveProject(card);
  if (project.ownerId !== 'local') throw Error('Guest owner changed');
  const copy = {
    ...project,
    id: generateSafeProjectId(),
    ownerId: uid,
    localRevision: crypto.randomUUID(),
    cloudBase: undefined,
    recovered: false,
    syncedToCloud: false,
    updatedAtMs: Date.now(),
  };
  await saveLocalProject(copy, history ?? undefined, '');
  return copy;
}

export function generateSafeProjectId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const id = `proj_${Date.now()}_${rand}`;
  return ID_REGEX.test(id) ? id : `proj_${Date.now()}`;
}

/**
 * Downscales a canvas data URL if needed so it strictly obeys Firestore document size rules.
 * Never returns an empty string for a valid non-empty input image.
 */
export async function fitDataUrlToLimit(
  dataUrl: string,
  maxBytes: number,
  mime: 'image/webp' | 'image/jpeg' | 'image/png' = 'image/webp',
): Promise<string> {
  if (!dataUrl || dataUrl.length <= maxBytes) return dataUrl;

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scales = [1, 0.85, 0.72, 0.6, 0.48, 0.38, 0.3, 0.22];
      const qualities = [0.85, 0.72, 0.58, 0.45, 0.32, 0.22];
      let smallestCandidate = '';

      const consider = (candidate: string): boolean => {
        if (!candidate) return false;
        if (!smallestCandidate || candidate.length < smallestCandidate.length) {
          smallestCandidate = candidate;
        }
        return candidate.length <= maxBytes;
      };

      let webpSupported: boolean | null = null;
      const supportsWebpCanvasEncode = (): boolean => {
        if (webpSupported !== null) return webpSupported;
        try {
          const test = document.createElement('canvas');
          test.width = 2;
          test.height = 2;
          webpSupported = test.toDataURL('image/webp').startsWith('data:image/webp');
        } catch {
          webpSupported = false;
        }
        return webpSupported;
      };
      const tryFormat = (targetMime: 'image/webp' | 'image/jpeg' | 'image/png'): string | null => {
        // WebKit/iPad Safari returns PNG for image/webp, causing 48x synchronous PNG freezes. Skip immediately!
        if (targetMime === 'image/webp' && !supportsWebpCanvasEncode()) return null;
        for (const scale of scales) {
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(96, Math.round(img.width * scale));
          canvas.height = Math.max(96, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) break;

          if (targetMime === 'image/jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          if (targetMime === 'image/png') {
            const out = canvas.toDataURL('image/png');
            if (consider(out)) return out;
          } else {
            for (const q of qualities) {
              const out = canvas.toDataURL(targetMime, q);
              if (consider(out)) return out;
            }
          }
        }
        return null;
      };

      // Primary requested format
      const primary = tryFormat(mime);
      if (primary) {
        resolve(primary);
        return;
      }

      // If WebP still exceeds maxBytes, fall back to JPEG across the full scale/quality ladder
      if (mime === 'image/webp') {
        const jpegFallback = tryFormat('image/jpeg');
        if (jpegFallback) {
          resolve(jpegFallback);
          return;
        }
      } else if (mime === 'image/png') {
        // For PNG (e.g. transparent line art), try alpha-capable WebP before JPEG
        const webpFallback = tryFormat('image/webp');
        if (webpFallback) {
          resolve(webpFallback);
          return;
        }
        const jpegFallback = tryFormat('image/jpeg');
        if (jpegFallback) {
          resolve(jpegFallback);
          return;
        }
      }

      // Never return '' for a valid non-empty dataUrl: return the smallest encoded candidate or original
      resolve(smallestCandidate || dataUrl);
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

export async function syncUserProfileToCloud(user: User): Promise<void> {
  if (!user.uid || !user.emailVerified) return;
  const path = `users/${user.uid}`;
  const db = cloudDb;
  if (!db) throw Error("Cloud storage is disabled.");
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || 'Artist').slice(0, 120);
  const email = (user.email || '').slice(0, 254);
  const photoURL = (user.photoURL || '').slice(0, 500);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function fromCloud(id: string, d: Record<string, unknown>): SavedProject {
  const createdMs = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
  const updatedMs = d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : createdMs;
  return {
    id,
    ownerId: String(d.ownerId),
    title: String(d.title || 'Untitled Artwork'),
    category: String(d.category || 'Christmas'),
    sourceType: d.sourceType === 'custom' || d.sourceType === 'blank' ? d.sourceType : 'stock',
    stockPageId: String(d.stockPageId || ''),
    lineStyle: d.lineStyle === 'fine' || d.lineStyle === 'bold' ? d.lineStyle : 'standard',
    thumbnailDataUrl: String(d.thumbnailDataUrl || ''),
    paintLayerDataUrl: String(d.paintLayerDataUrl || ''),
    customLineArtDataUrl: String(d.customLineArtDataUrl || ''),
    paper: paperOrDefault(d.paper),
    fxLayerJson: typeof d.fxLayerJson === 'string' ? d.fxLayerJson : '',
    createdAtMs: createdMs,
    updatedAtMs: updatedMs,
    syncedToCloud: true,
    localRevision: crypto.randomUUID(),
  };
}

export function subscribeUserCloudProjects(
  uid: string,
  onProjects: (projects: SavedProject[]) => void,
  onUnavailable?: () => void,
): Unsubscribe {
  const path = 'projects';
  const db = cloudDb;
  if (!db) throw Error("Cloud storage is disabled.");
  const q = query(collection(db, path), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
      const items: SavedProject[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return fromCloud(docSnap.id, d);
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onProjects(items);
    },
    (error) => {
      if(onUnavailable) onUnavailable();
      else handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export interface SaveProjectInput {
  id?: string;
  title: string;
  category: string;
  sourceType: 'stock' | 'custom' | 'blank';
  stockPageId: string;
  stockAsset?: string;
  lineStyle: LineStyle;
  thumbnailDataUrl: string;
  paintLayerDataUrl: string;
  customLineArtDataUrl: string;
  paper?: Paper;
  fxLayerJson?: string;
}

export async function commitStudioProject(
  input: SaveProjectInput,
  user: User | null,
  createdAtMs: number,
  history: HistoryWindow,
  expected?: string,
): Promise<SavedProject> {
  const id = input.id && ID_REGEX.test(input.id) ? input.id : generateSafeProjectId();
  const title = (input.title.trim() || 'Untitled Sketch').slice(0, MAX_TITLE_LEN);
  const category = (input.category.trim() || 'Custom Art').slice(0, MAX_CATEGORY_LEN);
  const stockPageId = (input.stockPageId || '').slice(0, MAX_STOCK_ID_LEN);
  const now = Date.now();
  // Save full-fidelity version to local IndexedDB immediately
  const localProject: SavedProject = {
    id,
    ownerId: user?.uid || 'local',
    title,
    category,
    sourceType: input.sourceType,
    stockPageId,
    stockAsset: input.stockAsset,
    lineStyle: input.lineStyle,
    thumbnailDataUrl: input.thumbnailDataUrl,
    paintLayerDataUrl: input.paintLayerDataUrl,
    customLineArtDataUrl: input.customLineArtDataUrl,
    paper: paperOrDefault(input.paper),
    fxLayerJson: input.fxLayerJson || '',
    createdAtMs: createdAtMs ?? now,
    updatedAtMs: now,
    syncedToCloud: false,
  };
  localProject.localRevision = crypto.randomUUID();
  await saveLocalProject(localProject, history, expected);
  return localProject;
}

// Fingerprint editable content, independent of client clocks and thumbnail encoding.
function fingerprint(p: Partial<SavedProject>) {
  return digest([
    p.ownerId,
    p.title,
    p.category,
    p.sourceType,
    p.stockPageId,
    p.lineStyle,
    p.paintLayerDataUrl,
    p.customLineArtDataUrl,
    p.fxLayerJson ?? '',
    ...(paperOrDefault(p.paper) === 'cotton' ? [] : [p.paper]),
  ]);
}

function sameRevision(a: SavedProject | undefined, b: ProjectCard) {
  return (
    a &&
    a.ownerId === b.ownerId &&
    a.localRevision === b.localRevision &&
    a.updatedAtMs === b.updatedAtMs
  );
}

export async function uploadCommittedProject(input: SavedProject, user: User): Promise<boolean> {
  if (!user.emailVerified || input.ownerId !== user.uid || input.recovered || isScratchSession())
    return false;
  const {
    id,
    ownerId,
    title,
    category,
    sourceType,
    stockPageId,
    lineStyle,
    paintLayerDataUrl,
    customLineArtDataUrl,
    fxLayerJson = '',
  } = input;
  // The legacy cloud schema identifies stock art by ID alone.
  if (input.stockAsset && input.stockAsset !== findStockPageById(stockPageId)?.imageUrl) return false;
  const db = cloudDb;
  if (!db) throw Error("Cloud storage is disabled.");
  const ref = doc(db, 'projects', id);
  const thumbnailDataUrl = await fitDataUrlToLimit(
    input.thumbnailDataUrl,
    MAX_THUMBNAIL_LEN,
    'image/jpeg',
  );
  const paper = paperOrDefault(input.paper);
  const fields = { title, category, lineStyle, thumbnailDataUrl, paintLayerDataUrl, fxLayerJson,
    ...(paper === 'cotton' ? {} : {paper}) };
  const payload = { ...fields, ownerId, sourceType, stockPageId, customLineArtDataUrl };
  if (
    !input.pendingDelete &&
    (fxLayerJson.length > MAX_FX_LAYER_LEN ||
      paintLayerDataUrl.length > MAX_PAINT_LAYER_LEN ||
      customLineArtDataUrl.length > MAX_CUSTOM_LINE_ART_LEN ||
      new TextEncoder().encode(JSON.stringify(payload)).length > 1048576 - 2048)
  )
    return false;
  let fresh = false;
  await changeLocal(id, (prior) => {
    fresh = !!sameRevision(prior, input);
    if (fresh) input = { ...input, cloudBase: prior?.cloudBase };
  });
  if (!fresh) return false;
  const sent = await fingerprint(input);
  let checkedExisting = false;
  const outcome = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    checkedExisting = snap.exists();
    if (!snap.exists()) {
      if (input.pendingDelete) return 'deleted';
      if (input.cloudBase) return 'conflict';
      tx.set(ref, {
        ...payload,
        previousUpdatedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return 'saved';
    }
    const remote = fromCloud(id, snap.data());
    const current = await fingerprint(remote);
    remote.cloudBase = current;
    if (input.pendingDelete) {
      if (input.cloudBase !== current) return remote;
      tx.set(doc(db, 'projectDeletes', id), {
        previousUpdatedAt: snap.data().updatedAt,
        deletedAt: serverTimestamp(),
      });
      tx.delete(ref);
      return 'deleted';
    }
    if (current === sent) return 'saved';
    if (current !== input.cloudBase) return remote;
    tx.update(ref, {
      ...fields,
      ...(snap.data().paper !== undefined ? {paper} : {}),
      previousUpdatedAt: snap.data().updatedAt,
      updatedAt: serverTimestamp(),
    });
    return 'saved';
  }).catch(async (error: unknown) => {
    // A competing commit can make the rules reject our old precondition
    // before Firestore reports an aborted transaction. Read once, never
    // repeat the rejected write or infer success from the error.
    if (!checkedExisting || (error as { code?: string })?.code !== 'permission-denied') throw error;
    const latest = await getDocFromServer(ref);
    if (!latest.exists()) return 'conflict';
    const remote = fromCloud(id, latest.data());
    remote.cloudBase = await fingerprint(remote);
    if (remote.cloudBase === input.cloudBase) throw error;
    return remote;
  });
  let accepted = false;
  await changeLocal(id, (local, store, history) => {
    if (!local || !sameRevision(local, input)) return;
    if (outcome === 'saved') {
      store.put({ ...local, syncedToCloud: true, cloudBase: sent });
      accepted = true;
      return;
    }
    if (outcome === 'conflict' || typeof outcome === 'object') {
      // Leave the remote ID to the remote version. Preserve this exact local
      // revision and its undo stack as a distinct, device-only gallery card.
      const copyId = generateSafeProjectId();
      store.add({
        ...local,
        id: copyId,
        title: ('Local copy · ' + title).slice(0, 120),
        recovered: true,
        pendingDelete: false,
        syncedToCloud: false,
        cloudBase: undefined,
      });
      const req = history.get(id);
      req.onsuccess = () => {
        if (req.result) history.add({ ...req.result, projectId: copyId });
        history.delete(id);
      };
    } else {
      history.delete(id);
      accepted = true;
    }
    if (typeof outcome === 'object') store.put(outcome);
    else store.delete(id);
  });
  return accepted;
}

async function queueMutation(project: SavedProject, user: User | null, remove: boolean, title: string) {
  if (isScratchSession() || project.ownerId !== (user?.uid ?? 'local')) return;
  const next = {
    ...project,
    title,
    updatedAtMs: Date.now(),
    localRevision: crypto.randomUUID(),
    syncedToCloud: false,
    pendingDelete: remove,
  };
  const deviceOnly = !user || project.recovered;
  await changeLocal(project.id, (prior, store, history) => {
    if (!sameRevision(prior, project)) throw Error('Artwork changed. Reopen before editing.');
    next.cloudBase = prior?.cloudBase;
    if (remove && deviceOnly) {
      store.delete(project.id);
      history.delete(project.id);
    } else store.put(next);
  });
  if (!deviceOnly && user.emailVerified) {
    await uploadCommittedProject(next, user).catch((error) =>
      console.warn('Cloud change pending', error),
    );
  }
}

export async function renameProjectHybrid(project: SavedProject, title: string, user: User | null) {
  await queueMutation(project, user, false, (title.trim() || 'Untitled Sketch').slice(0, 120));
}

export async function deleteProjectHybrid(project: SavedProject, user: User | null) {
  await queueMutation(project, user, true, project.title);
}

export interface CloudSyncSummary {
  uploaded: number;
  failed: number;
  totalLocal: number;
}

/**
 * Retry only this owner’s pending changes
 * when the user signs in, reconnects, or taps "Sync to Cloud".
 */
export async function syncAllLocalProjectsToCloud(user: User): Promise<CloudSyncSummary> {
  if (!user || !user.emailVerified || isScratchSession()) {
    return { uploaded: 0, failed: 0, totalLocal: 0 };
  }

  const localRows = (await loadGallery()).filter((p) => p.ownerId === user.uid);
  let uploaded = 0;
  let failed = 0;
  for (const proj of localRows) {
    if (proj.syncedToCloud || proj.recovered) continue;
    try {
      if (await uploadCommittedProject(await resolveProject(proj, true), user)) {
        uploaded++;
      } else {
        failed++;
      }
    } catch (err) {
      failed++;
      console.warn(`Cloud sync skipped for "${proj.title}":`, err);
    }
  }

  return { uploaded, failed, totalLocal: localRows.length };
}

// A matching ID or timestamp is never an acknowledgement of a local edit.
export function preferCloud(local: SavedProject | undefined, cloud: SavedProject): boolean {
  if (!local) return true;
  if (local.ownerId !== cloud.ownerId || !local.syncedToCloud) return false;
  if (local.stockAsset && local.stockAsset !== findStockPageById(cloud.stockPageId)?.imageUrl) return false;
  if (local.paintLayerDataUrl && !cloud.paintLayerDataUrl) return false;
  if (cloud.cloudBase && local.cloudBase === cloud.cloudBase) return false;
  return cloud.updatedAtMs > local.updatedAtMs;
}

export async function cacheCloudProjectsLocally(cloudProjects: SavedProject[]): Promise<boolean> {
  if (isScratchSession() || !cloudProjects.length) return false;
  const database = await openLocalDb();
  const prepared = await Promise.all(
    cloudProjects.map(async (p) => ({
      ...p,
      cloudBase: await fingerprint(p),
      localRevision: p.localRevision ?? crypto.randomUUID(),
    })),
  );
  // Read and compare under the write lock, including when a second tab saves.
  return new Promise<boolean>((resolve, reject) => {
    const tx = database.transaction([STORE_PROJECTS, STORE_HISTORY, 'cards'], 'readwrite');
    const store = tx.objectStore(STORE_PROJECTS);
    let changed = false;
    for (const cloud of prepared) {
      const request = store.get(cloud.id);
      request.onsuccess = () => {
        if (preferCloud(request.result, cloud) && request.result?.cloudBase !== cloud.cloudBase) {
          // Undo frames belong to the replaced artwork, never a different device's paint.
          const prior: SavedProject | undefined = request.result;
          if (!prior || prior.paintLayerDataUrl !== cloud.paintLayerDataUrl ||
              prior.customLineArtDataUrl !== cloud.customLineArtDataUrl ||
              prior.stockPageId !== cloud.stockPageId ||
              (prior.fxLayerJson ?? '') !== (cloud.fxLayerJson ?? '')) {
            tx.objectStore(STORE_HISTORY).delete(cloud.id);
          }
          projectWriter(tx).put(cloud);
          changed = true;
        }
      };
    }
    tx.oncomplete = () => resolve(changed);
    tx.onabort = () => reject(tx.error);
  });
}
