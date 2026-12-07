import {
  collection,
  deleteDoc,
  doc,
  getDoc,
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
import { db, handleFirestoreError, OperationType } from './firebase';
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
const DB_VERSION = 2;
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
      if (!database.objectStoreNames.contains(STORE_PROJECTS)) {
        database.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(STORE_HISTORY)) {
        database.createObjectStore(STORE_HISTORY, { keyPath: 'projectId' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => { cachedLocalDbPromise = null; };
      db.onversionchange = () => { db.close(); cachedLocalDbPromise = null; };
      resolve(db);
    };
    req.onerror = () => {
      cachedLocalDbPromise = null;
      reject(req.error);
    };
  });
  return cachedLocalDbPromise;
}


export async function loadLocalProjects(): Promise<SavedProject[]> {
  try {
    const database = await openLocalDb();
    return await new Promise<SavedProject[]>((resolve, reject) => {
      const tx = database.transaction(STORE_PROJECTS, 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as SavedProject[]) || [];
        rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}


export async function saveLocalProject(project: SavedProject): Promise<void> {
  if (isScratchSession()) return;
  try {
    const database = await openLocalDb();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Local IndexedDB write skipped:', err);
  }
}


export async function deleteLocalProject(projectId: string): Promise<void> {
  if (isScratchSession()) return;
  try {
    const database = await openLocalDb();
    await new Promise<void>((resolve, reject) => {
      const stores = database.objectStoreNames.contains(STORE_HISTORY)
        ? [STORE_PROJECTS, STORE_HISTORY]
        : [STORE_PROJECTS];
      const tx = database.transaction(stores, 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(projectId);
      if (database.objectStoreNames.contains(STORE_HISTORY)) {
        tx.objectStore(STORE_HISTORY).delete(projectId);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Local IndexedDB delete skipped:', err);
  }
}


export async function saveLocalProjectHistory(
  projectId: string,
  undoSnapshots: string[],
  redoSnapshots: string[],
  undoFxSnapshots: string[] = [],
  redoFxSnapshots: string[] = []
): Promise<void> {
  if (!projectId || isScratchSession()) return;
  try {
    const database = await openLocalDb();
    const record: PersistedProjectHistory = {
      projectId,
      undoSnapshots: undoSnapshots.filter(Boolean).slice(-MAX_LOCAL_UNDO_SNAPSHOTS),
      redoSnapshots: redoSnapshots.filter(Boolean).slice(0, MAX_LOCAL_REDO_SNAPSHOTS),
      undoFxSnapshots: undoFxSnapshots.slice(-MAX_LOCAL_UNDO_SNAPSHOTS),
      redoFxSnapshots: redoFxSnapshots.slice(0, MAX_LOCAL_REDO_SNAPSHOTS),
      updatedAtMs: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_HISTORY, 'readwrite');
      tx.objectStore(STORE_HISTORY).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Local IndexedDB history write skipped:', err);
  }
}


export async function loadLocalProjectHistory(
  projectId: string
): Promise<PersistedProjectHistory | null> {
  if (!projectId) return null;
  try {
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
  } catch {
    return null;
  }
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


/**
 * Exports all locally saved projects from IndexedDB as a portable JSON backup string.
 */
export async function exportLocalVaultBackup(): Promise<string> {
  const projects = await loadLocalProjects();
  return JSON.stringify(
    {
      version: 1,
      exportedAtMs: Date.now(),
      projects,
    },
    null,
    2
  );
}


/**
 * Safely merges/restores projects from a JSON vault backup into IndexedDB
 * without overwriting existing newer projects. Returns the number of restored projects.
 */
export async function importLocalVaultBackup(jsonText: string): Promise<number> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid backup JSON: could not parse file contents.');
  }


  const rawItems: unknown[] | null = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { projects?: unknown[] }).projects)
      ? (parsed as { projects: unknown[] }).projects
      : null;


  if (!rawItems) {
    throw new Error('Invalid backup format: expected a projects array.');
  }


  const existingProjects = await loadLocalProjects();
  const existingById = new Map<string, SavedProject>();
  for (const proj of existingProjects) {
    existingById.set(proj.id, proj);
  }


  let restoredCount = 0;


  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    const id = typeof rec.id === 'string' && ID_REGEX.test(rec.id) ? rec.id : '';
    if (!id) continue;


    const now = Date.now();
    const createdAtMs =
      typeof rec.createdAtMs === 'number' && Number.isFinite(rec.createdAtMs)
        ? rec.createdAtMs
        : now;
    const updatedAtMs =
      typeof rec.updatedAtMs === 'number' && Number.isFinite(rec.updatedAtMs)
        ? rec.updatedAtMs
        : createdAtMs;


    const incomingPaint = typeof rec.paintLayerDataUrl === 'string' ? rec.paintLayerDataUrl : '';
    const existing = existingById.get(id);


    if (existing) {
      const existingHasPaint = existing.paintLayerDataUrl.trim().length > 100;
      const incomingHasPaint = incomingPaint.trim().length > 100;
      // Never wipe a newer local project (unless existing is missing paint data and backup has it)
      if (existing.updatedAtMs >= updatedAtMs && (existingHasPaint || !incomingHasPaint)) {
        continue;
      }
      // Never replace an existing painted project with an empty paint layer from backup
      if (existingHasPaint && !incomingHasPaint) {
        continue;
      }
    }


    const sourceType: SavedProject['sourceType'] =
      rec.sourceType === 'custom' || rec.sourceType === 'blank' ? rec.sourceType : 'stock';
    const lineStyle: LineStyle =
      rec.lineStyle === 'fine' || rec.lineStyle === 'bold' ? rec.lineStyle : 'standard';


    const sanitized: SavedProject = {
      id,
      ownerId: typeof rec.ownerId === 'string' && rec.ownerId ? rec.ownerId : 'local',
      title: (typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim() : 'Untitled Sketch').slice(
        0,
        MAX_TITLE_LEN
      ),
      category: (
        typeof rec.category === 'string' && rec.category.trim() ? rec.category.trim() : 'Christmas'
      ).slice(0, MAX_CATEGORY_LEN),
      sourceType,
      stockPageId: (typeof rec.stockPageId === 'string' ? rec.stockPageId : '').slice(0, MAX_STOCK_ID_LEN),
      lineStyle,
      thumbnailDataUrl: typeof rec.thumbnailDataUrl === 'string' ? rec.thumbnailDataUrl : '',
      paintLayerDataUrl: incomingPaint,
      customLineArtDataUrl: typeof rec.customLineArtDataUrl === 'string' ? rec.customLineArtDataUrl : '',
      fxLayerJson: typeof rec.fxLayerJson === 'string' ? rec.fxLayerJson : '',
      createdAtMs,
      updatedAtMs,
      syncedToCloud: Boolean(rec.syncedToCloud),
    };


    await saveLocalProject(sanitized);
    existingById.set(id, sanitized);
    restoredCount++;
  }


  return restoredCount;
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
  mime: 'image/webp' | 'image/jpeg' | 'image/png' = 'image/webp'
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


function isPermissionOrSchemaError(error: unknown): boolean {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  if (
    code.includes('permission-denied') ||
    code.includes('invalid-argument') ||
    code.includes('failed-precondition')
  ) {
    return true;
  }
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes('permission') ||
    msg.includes('insufficient') ||
    msg.includes('invalid') ||
    msg.includes('schema')
  );
}


export async function syncUserProfileToCloud(user: User): Promise<void> {
  if (!user.uid || !user.emailVerified) return;
  const path = `users/${user.uid}`;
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


export function subscribeUserCloudProjects(
  uid: string,
  onProjects: (projects: SavedProject[]) => void
): Unsubscribe {
  const path = 'projects';
  const q = query(collection(db, path), where('ownerId', '==', uid));


  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedProject[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const createdMs =
          d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : Date.now();
        const updatedMs =
          d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : createdMs;
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || uid),
          title: String(d.title || 'Untitled Artwork'),
          category: String(d.category || 'Christmas'),
          sourceType:
            d.sourceType === 'custom' || d.sourceType === 'blank'
              ? d.sourceType
              : 'stock',
          stockPageId: String(d.stockPageId || ''),
          lineStyle:
            d.lineStyle === 'fine' || d.lineStyle === 'bold'
              ? d.lineStyle
              : 'standard',
          thumbnailDataUrl: String(d.thumbnailDataUrl || ''),
          paintLayerDataUrl: String(d.paintLayerDataUrl || ''),
          customLineArtDataUrl: String(d.customLineArtDataUrl || ''),
          fxLayerJson: typeof d.fxLayerJson === 'string' ? d.fxLayerJson : '',
          createdAtMs: createdMs,
          updatedAtMs: updatedMs,
          syncedToCloud: true,
        };
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onProjects(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}


export interface SaveProjectInput {
  id?: string;
  title: string;
  category: string;
  sourceType: 'stock' | 'custom' | 'blank';
  stockPageId: string;
  lineStyle: LineStyle;
  thumbnailDataUrl: string;
  paintLayerDataUrl: string;
  customLineArtDataUrl: string;
  fxLayerJson?: string;
}


export interface SaveProjectOptions {
  /** When false, saves immediately to local IndexedDB without writing to Firestore yet. Defaults to true. */
  syncCloud?: boolean;
  /** Optional original creation timestamp to preserve across autosaves. */
  createdAtMs?: number;
}


export async function saveProjectHybrid(
  input: SaveProjectInput,
  user: User | null,
  options: SaveProjectOptions = {}
): Promise<SavedProject> {
  const { syncCloud = true, createdAtMs } = options;
  const id = input.id && ID_REGEX.test(input.id) ? input.id : generateSafeProjectId();
  const title = (input.title.trim() || 'Untitled Sketch').slice(0, MAX_TITLE_LEN);
  const category = (input.category.trim() || 'Christmas').slice(0, MAX_CATEGORY_LEN);
  const stockPageId = (input.stockPageId || '').slice(0, MAX_STOCK_ID_LEN);
  const now = Date.now();
  const canSyncCloud = Boolean(syncCloud && user && user.emailVerified);


  const fxLayerSafe =
    typeof input.fxLayerJson === 'string' && input.fxLayerJson.length <= MAX_FX_LAYER_LEN
      ? input.fxLayerJson
      : '';


  // Save full-fidelity version to local IndexedDB immediately
  const localProject: SavedProject = {
    id,
    ownerId: user?.uid || 'local',
    title,
    category,
    sourceType: input.sourceType,
    stockPageId,
    lineStyle: input.lineStyle,
    thumbnailDataUrl: input.thumbnailDataUrl,
    paintLayerDataUrl: input.paintLayerDataUrl,
    customLineArtDataUrl: input.customLineArtDataUrl,
    fxLayerJson: input.fxLayerJson || '',
    createdAtMs: createdAtMs ?? now,
    updatedAtMs: now,
    syncedToCloud: false,
  };
  await saveLocalProject(localProject);


  // Sync compressed payload to Firestore if requested and signed in with verified Google account
  if (canSyncCloud && user) {
    const path = `projects/${id}`;
    const ref = doc(db, 'projects', id);
    const thumbSafe = await fitDataUrlToLimit(
      input.thumbnailDataUrl,
      MAX_THUMBNAIL_LEN,
      'image/jpeg'
    );
    const paintSafe = await fitDataUrlToLimit(
      input.paintLayerDataUrl,
      MAX_PAINT_LAYER_LEN,
      'image/webp'
    );
    const customLineSafe = await fitDataUrlToLimit(
      input.customLineArtDataUrl,
      MAX_CUSTOM_LINE_ART_LEN,
      'image/png'
    );


    // Hard data-loss guard: never overwrite Firestore paintLayerDataUrl with an empty/oversized payload
    const hasNonEmptyInputPaint =
      typeof input.paintLayerDataUrl === 'string' && input.paintLayerDataUrl.length > 100;
    if (hasNonEmptyInputPaint && (!paintSafe || paintSafe.length > MAX_PAINT_LAYER_LEN)) {
      console.warn(
        'Cloud sync skipped to prevent paint layer wipe: compressed paintLayerDataUrl was empty or exceeded limit. Local full-res copy preserved.'
      );
      return localProject;
    }


    const writeToCloud = async (includeFxLayer: boolean): Promise<void> => {
      const existingSnap = await getDoc(ref);
      if (!existingSnap.exists()) {
        const createPayload: Record<string, unknown> = {
          ownerId: user.uid,
          title,
          category,
          sourceType: input.sourceType,
          stockPageId,
          lineStyle: input.lineStyle,
          thumbnailDataUrl: thumbSafe,
          paintLayerDataUrl: paintSafe,
          customLineArtDataUrl: customLineSafe,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (includeFxLayer) {
          createPayload.fxLayerJson = fxLayerSafe;
        }
        await setDoc(ref, createPayload);
      } else {
        const updatePayload: Record<string, unknown> = {
          title,
          category,
          lineStyle: input.lineStyle,
          thumbnailDataUrl: thumbSafe,
          paintLayerDataUrl: paintSafe,
          updatedAt: serverTimestamp(),
        };
        if (includeFxLayer) {
          updatePayload.fxLayerJson = fxLayerSafe;
        }
        await updateDoc(ref, updatePayload);
      }
    };


    try {
      await writeToCloud(true);
      localProject.syncedToCloud = true;
      localProject.updatedAtMs = Date.now();
      await saveLocalProject(localProject);
    } catch (error) {
      // If Firestore rules/schema haven't been redeployed for fxLayerJson yet, retry once without it
      if (isPermissionOrSchemaError(error)) {
        try {
          await writeToCloud(false);
          console.warn(
            'Cloud sync succeeded after retrying without fxLayerJson (schema/rules compatibility fallback).'
          );
          localProject.syncedToCloud = true;
          localProject.updatedAtMs = Date.now();
          await saveLocalProject(localProject);
          return localProject;
        } catch (retryError) {
          handleFirestoreError(retryError, OperationType.WRITE, path);
        }
      } else {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    }
  }


  return localProject;
}


export async function renameProjectHybrid(
  project: SavedProject,
  newTitle: string,
  user: User | null
): Promise<void> {
  const safeTitle = (newTitle.trim() || 'Untitled Sketch').slice(0, MAX_TITLE_LEN);
  await saveLocalProject({
    ...project,
    title: safeTitle,
    updatedAtMs: Date.now(),
  });


  if (user && user.emailVerified && project.syncedToCloud) {
    const path = `projects/${project.id}`;
    try {
      await updateDoc(doc(db, 'projects', project.id), {
        title: safeTitle,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}


export async function deleteProjectHybrid(
  project: SavedProject,
  user: User | null
): Promise<void> {
  await deleteLocalProject(project.id);


  if (user && user.emailVerified && project.syncedToCloud) {
    const path = `projects/${project.id}`;
    try {
      await deleteDoc(doc(db, 'projects', project.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export interface CloudSyncSummary {
  uploaded: number;
  failed: number;
  totalLocal: number;
}

/**
 * Automatically pushes every unsynced (or locally newer) IndexedDB drawing up to Firestore
 * when the user signs in, imports a vault backup, or taps "Sync to Cloud".
 */
export async function syncAllLocalProjectsToCloud(
  user: User,
  existingCloudProjects: SavedProject[] = []
): Promise<CloudSyncSummary> {
  if (!user || !user.emailVerified || isScratchSession()) {
    return { uploaded: 0, failed: 0, totalLocal: 0 };
  }

  const localRows = await loadLocalProjects();
  const cloudById = new Map<string, SavedProject>();
  for (const cp of existingCloudProjects) {
    cloudById.set(cp.id, cp);
  }

  let uploaded = 0;
  let failed = 0;

  for (const proj of localRows) {
    const cloudCopy = cloudById.get(proj.id);
    const alreadyUpToDate =
      Boolean(cloudCopy) &&
      proj.syncedToCloud &&
      cloudCopy!.updatedAtMs >= proj.updatedAtMs - 1500;
    if (alreadyUpToDate) continue;

    // Never overwrite a newer cloud copy that has paint data with an older empty local stub
    const localHasPaint = proj.paintLayerDataUrl.trim().length > 100;
    const cloudHasPaint = Boolean(cloudCopy && cloudCopy.paintLayerDataUrl.trim().length > 100);
    if (cloudCopy && cloudHasPaint && !localHasPaint) continue;
    if (cloudCopy && cloudCopy.updatedAtMs > proj.updatedAtMs + 1500) continue;

    try {
      const saved = await saveProjectHybrid(
        {
          id: proj.id,
          title: proj.title,
          category: proj.category,
          sourceType: proj.sourceType,
          stockPageId: proj.stockPageId,
          lineStyle: proj.lineStyle,
          thumbnailDataUrl: proj.thumbnailDataUrl,
          paintLayerDataUrl: proj.paintLayerDataUrl,
          customLineArtDataUrl: proj.customLineArtDataUrl,
          fxLayerJson: proj.fxLayerJson,
        },
        user,
        {
          syncCloud: true,
          createdAtMs: proj.createdAtMs,
        }
      );
      if (saved.syncedToCloud) {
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

/**
 * Mirrors cloud-synced drawings into local IndexedDB whenever missing or newer,
 * ensuring the iPad Home Screen app always has full offline access to all cloud artwork.
 */
export async function cacheCloudProjectsLocally(
  cloudProjects: SavedProject[]
): Promise<boolean> {
  if (isScratchSession() || cloudProjects.length === 0) return false;
  const localRows = await loadLocalProjects();
  const localById = new Map<string, SavedProject>();
  for (const p of localRows) localById.set(p.id, p);

  let changed = false;
  for (const cp of cloudProjects) {
    const local = localById.get(cp.id);
    const localHasPaint = Boolean(local && local.paintLayerDataUrl.trim().length > 100);
    const cloudHasPaint = cp.paintLayerDataUrl.trim().length > 100;
    const shouldWrite =
      !local ||
      (cp.updatedAtMs > local.updatedAtMs + 1500 && (cloudHasPaint || !localHasPaint)) ||
      (!local.syncedToCloud && cp.updatedAtMs >= local.updatedAtMs - 1500 && cloudHasPaint);

    if (shouldWrite) {
      await saveLocalProject({
        ...cp,
        // Keep full-res local paint layer if timestamps match and local already had it
        paintLayerDataUrl:
          local && localHasPaint && local.updatedAtMs >= cp.updatedAtMs - 1500
            ? local.paintLayerDataUrl
            : cp.paintLayerDataUrl,
        syncedToCloud: true,
      });
      changed = true;
    }
  }
  return changed;
}