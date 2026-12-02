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

export interface PersistedProjectHistory {
  projectId: string;
  undoSnapshots: string[];
  redoSnapshots: string[];
  /** Optional parallel FX JSON snapshots synchronized 1:1 with undoSnapshots/redoSnapshots */
  undoFxSnapshots?: string[];
  redoFxSnapshots?: string[];
  updatedAtMs: number;
}

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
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
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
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
  if (!projectId) return;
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
  if (!projectId) return;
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

export function generateSafeProjectId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const id = `proj_${Date.now()}_${rand}`;
  return ID_REGEX.test(id) ? id : `proj_${Date.now()}`;
}

/**
 * Downscales a canvas data URL if needed so it strictly obeys Firestore document size rules.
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
      const scales = [1, 0.8, 0.65, 0.5, 0.35];
      const qualities = [0.85, 0.72, 0.58, 0.45];

      for (const scale of scales) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(120, Math.round(img.width * scale));
        canvas.height = Math.max(120, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) break;
        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        if (mime === 'image/png') {
          const out = canvas.toDataURL('image/png');
          if (out.length <= maxBytes) {
            resolve(out);
            return;
          }
        } else {
          for (const q of qualities) {
            const out = canvas.toDataURL(mime, q);
            if (out.length <= maxBytes) {
              resolve(out);
              return;
            }
          }
        }
      }
      resolve('');
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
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

    try {
      const existingSnap = await getDoc(ref);
      if (!existingSnap.exists()) {
        await setDoc(ref, {
          ownerId: user.uid,
          title,
          category,
          sourceType: input.sourceType,
          stockPageId,
          lineStyle: input.lineStyle,
          thumbnailDataUrl: thumbSafe,
          paintLayerDataUrl: paintSafe,
          customLineArtDataUrl: customLineSafe,
          fxLayerJson: fxLayerSafe,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          title,
          category,
          lineStyle: input.lineStyle,
          thumbnailDataUrl: thumbSafe,
          paintLayerDataUrl: paintSafe,
          fxLayerJson: fxLayerSafe,
          updatedAt: serverTimestamp(),
        });
      }
      localProject.syncedToCloud = true;
      localProject.updatedAtMs = Date.now();
      await saveLocalProject(localProject);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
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
