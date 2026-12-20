import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import { parts, readState, writeState, selectScope, type Scope } from './accountState';

export type Conflict = { id: string; choose: (remote: boolean) => void };
export function connectState(
  db: Firestore,
  uid: string,
  edition: string,
  refresh: () => void,
  status: (text: string) => void,
  conflict: (value: Conflict | null) => void,
  editing: () => boolean,
) {
  const records = collection(db, 'users', uid, 'editions', edition, 'state');
  let storageFailed = false;
  const scope: Scope = {
    failed() {
      storageFailed = true;
      status('Storage full or unavailable. Progress may be incomplete. Free space before continuing.');
    },
    prefix: JSON.stringify(['hh-state', edition, uid]) + '/',
    changed,
  };
  const pending = new Set<string>(),
    active = new Set<string>();
  const remote = new Map<string, { version: number; payload: string }>();
  let closed = false,
    timer = 0,
    ready = false;
  let checked = '',
    interrupted = false;
  const fail = () => {
    interrupted = true;
    if (!closed && !storageFailed) status('Progress sync interrupted. Keep this app open and retry.');
  };
  const keys = () =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith(scope.prefix))
      .map((k) => k.slice(scope.prefix.length))
      .filter((id) => !id.includes('/'));
  function changed(id: string) {
    pending.add(id);
    if (!storageFailed) status('Progress pending');
    clearTimeout(timer);
    timer = window.setTimeout(flush, 1800);
  }
  function flush() {
    if (closed || !ready || storageFailed) return;
    for (const id of pending) if (!active.has(id)) void send(id).catch(fail);
  }
  function report() {
    if (!closed && ready && !interrupted && !storageFailed && !pending.size && !active.size)
      status('Progress checked ' + checked);
  }
  function accept(id: string) {
    const next = remote.get(id),
      local = readState(scope, id);
    if (!next || active.has(id) || next.version <= (local?.version ?? 0)) return;
    if (editing() && /^(cbn|mosaic)_/.test(id)) return;
    if (local?.dirty && local.payload !== next.payload) {
      conflict({
        id,
        choose(useCloud) {
          if (closed) return;
          const current = readState(scope, id);
          if (!current || current.payload !== local.payload || next !== remote.get(id)) {
            conflict(null);
            resume();
            return;
          }
          if (useCloud) {
            writeState(scope, id, { ...next, dirty: false });
            pending.delete(id);
            refresh();
          } else {
            writeState(scope, id, { ...current, version: next.version });
            changed(id);
          }
          conflict(null);
          resume();
        },
      });
      return;
    }
    writeState(scope, id, { ...next, dirty: false });
    pending.delete(id);
    if (id.startsWith('mosaic_'))
      localStorage.removeItem(scope.prefix + 'preview/mosaic_preview_' + id.slice(7));
    refresh();
  }
  async function send(id: string) {
    const item = readState(scope, id);
    if (!item?.dirty) {
      pending.delete(id);
      return;
    }
    if ((remote.get(id)?.version ?? 0) > item.version) {
      accept(id);
      return;
    }
    active.add(id);
    try {
      const ref = doc(records, id);
      const written = await runTransaction(db, async (tx) => {
        const snapshot = await tx.get(ref);
        if (closed || (snapshot.data()?.version ?? 0) !== item.version) return false;
        tx.set(ref, { version: item.version + 1, payload: item.payload, updatedAt: serverTimestamp() });
        return true;
      });
      if (closed) return;
      const current = readState(scope, id);
      if (written) checked = new Date().toLocaleTimeString();
      if (written && current && current.version === item.version) {
        const dirty = current.payload !== item.payload;
        writeState(scope, id, { ...current, version: item.version + 1, dirty });
        if (!dirty) pending.delete(id);
        else changed(id);
      }
    } finally {
      active.delete(id);
      if (!closed) {
        accept(id);
        report();
      }
    }
  }
  function resume() {
    if (closed) return;
    try {
      for (const id of remote.keys()) accept(id);
      flush();
      report();
    } catch {
      fail();
    }
  }
  // Explicitly copy guest puzzles only into empty account slots.
  function importGuest() {
    if (closed || !ready) throw Error('Wait for account state');
    const puzzles = new Map<string, Record<string, string>>();
    for (const key of Object.keys(localStorage)) {
      if (!/^(cbn|mosaic)_/.test(key)) continue;
      const pair = parts(key);
      if (!pair) continue;
      const [id, field] = pair;
      if (remote.has(id) || readState(scope, id)) continue;
      const fields = puzzles.get(id) ?? {};
      fields[field] = localStorage.getItem(key)!;
      puzzles.set(id, fields);
    }
    let copied = 0;
    for (const [id, fields] of puzzles) {
      if (!fields.meta || !(fields.order || fields.filled)) continue;
      writeState(scope, id, { version: 0, payload: JSON.stringify(fields), dirty: true });
      changed(id);
      copied++;
    }
    refresh();
    flush();
    return copied;
  }
  selectScope(scope);
  status('Checking progress…');
  const unsubscribe = onSnapshot(
    records,
    { includeMetadataChanges: true },
    (snap) => {
      if (closed || snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
      try {
        checked = new Date().toLocaleTimeString();
        interrupted = false;
        for (const entry of snap.docs) {
          const { payload, version } = entry.data();
          const fields = JSON.parse(payload);
          if (
            !fields ||
            Array.isArray(fields) ||
            typeof fields !== 'object' ||
            !Object.values(fields).every((v) => typeof v === 'string')
          )
            throw Error('Invalid state');
          for (const [field, value] of Object.entries(fields)) {
            if (field === 'value' && entry.id === 'theme') continue;
            const parsed = JSON.parse(value as string);
            if (field === 'order' || field === 'filled') {
              if (!Array.isArray(parsed) || !parsed.every(Number.isSafeInteger))
                throw Error('Invalid progress');
            } else if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
              throw Error('Invalid metadata');
          }
          if (remote.get(entry.id)?.version !== version) remote.set(entry.id, { payload, version });
        }
        if (!ready) {
          const existing = localStorage.getItem(JSON.stringify(['book-jackets-v1', edition, uid]));
          if (existing && !remote.has('covers') && !readState(scope, 'covers')) {
            writeState(scope, 'covers', {
              version: 0,
              payload: JSON.stringify({ value: existing }),
              dirty: true,
            });
          }
          for (const id of keys()) if (readState(scope, id)?.dirty) pending.add(id);
          ready = true;
        }
        resume();
      } catch {
        fail();
      }
    },
    fail,
  );
  const hidden = () => {
    if (document.hidden) flush();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('online', resume);
  return {
    resume,
    importGuest,
    close() {
      closed = true;
      clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('online', resume);
      selectScope();
    },
  };
}
