export const MAX_PERSISTED_UNDO = 10;
export const MAX_PERSISTED_REDO = 10;
export const MAX_IN_MEMORY_HISTORY = 25;

export interface HistoryStackState<T> {
  entries: T[];
  index: number;
}

export interface PersistedHistoryWindow<T> {
  undoEntries: T[];
  currentEntry: T | null;
  redoEntries: T[];
}

export function createEmptyHistoryStack<T>(): HistoryStackState<T> {
  return { entries: [], index: -1 };
}

/**
 * Appends a new state after the current index, clearing any forward redo branch
 * and keeping the in-memory stack bounded.
 */
export function pushToHistoryStack<T>(
  state: HistoryStackState<T>,
  entry: T,
  maxInMemory: number = MAX_IN_MEMORY_HISTORY
): HistoryStackState<T> {
  const nextEntries = state.entries.slice(0, state.index + 1);
  nextEntries.push(entry);

  const safeMax = Math.max(1, maxInMemory);
  if (nextEntries.length > safeMax) {
    nextEntries.splice(0, nextEntries.length - safeMax);
  }

  return {
    entries: nextEntries,
    index: nextEntries.length - 1,
  };
}

export function stepUndoInStack<T>(
  state: HistoryStackState<T>
): HistoryStackState<T> {
  if (state.index <= 0) return state;
  return {
    entries: state.entries,
    index: state.index - 1,
  };
}

export function stepRedoInStack<T>(
  state: HistoryStackState<T>
): HistoryStackState<T> {
  if (state.index < 0 || state.index >= state.entries.length - 1) return state;
  return {
    entries: state.entries,
    index: state.index + 1,
  };
}

/**
 * Extracts up to MAX_PERSISTED_UNDO (10) states before the current index
 * and up to MAX_PERSISTED_REDO (10) states after the current index.
 */
export function extractPersistedHistoryWindow<T>(
  state: HistoryStackState<T>,
  maxUndo: number = MAX_PERSISTED_UNDO,
  maxRedo: number = MAX_PERSISTED_REDO
): PersistedHistoryWindow<T> {
  if (state.index < 0 || state.index >= state.entries.length) {
    return { undoEntries: [], currentEntry: null, redoEntries: [] };
  }

  const undoStart = Math.max(0, state.index - Math.max(0, maxUndo));
  const undoEntries = state.entries.slice(undoStart, state.index);
  const currentEntry = state.entries[state.index];
  const redoEntries = state.entries.slice(
    state.index + 1,
    state.index + 1 + Math.max(0, maxRedo)
  );

  return { undoEntries, currentEntry, redoEntries };
}

/**
 * Reconstructs a HistoryStackState from persisted undo (max 10), current, and redo (max 10) entries.
 */
export function hydrateHistoryStack<T>(
  undoEntries: T[],
  currentEntry: T,
  redoEntries: T[],
  maxUndo: number = MAX_PERSISTED_UNDO,
  maxRedo: number = MAX_PERSISTED_REDO
): HistoryStackState<T> {
  const safeUndo = maxUndo > 0 ? undoEntries.slice(-maxUndo) : [];
  const safeRedo = maxRedo > 0 ? redoEntries.slice(0, maxRedo) : [];
  return {
    entries: [...safeUndo, currentEntry, ...safeRedo],
    index: safeUndo.length,
  };
}
