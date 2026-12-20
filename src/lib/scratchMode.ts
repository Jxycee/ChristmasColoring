import {readSetting,writeSetting} from './accountState';
/**
 * Zero-pollution Scratch Mode isolation for QA runs (`?scratch=1` or `?cbnTest=`).
 *
 * When active:
 * - Reads start from a clean slate (never loading saved user artwork or CBN progress).
 * - Writes route exclusively into a session-only in-memory Map (never mutating
 *   `localStorage` or IndexedDB, so real users never see pre-colored test pages).
 */

const scratchStore = new Map<string, unknown>();

/**
 * Returns true when the current browser URL is running in an isolated scratch QA session
 * (`?scratch=1`, `?scratch`, or `?cbnTest=<id>`).
 */
export function isScratchSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has('cbnTest')) return true;
    if (!params.has('scratch')) return false;
    const raw = (params.get('scratch') || '').trim().toLowerCase();
    return raw !== '0' && raw !== 'false';
  } catch {
    return false;
  }
}

export function getScratchItem<T>(key: string): T | null {
  return scratchStore.has(key) ? (scratchStore.get(key) as T) : null;
}

export function setScratchItem<T>(key: string, value: T): void {
  scratchStore.set(key, value);
}

export function removeScratchItem(key: string): void {
  scratchStore.delete(key);
}

export function clearScratchStore(): void {
  scratchStore.clear();
}

export function getScratchKeyCount(): number {
  return scratchStore.size;
}

// Only absent puzzle keys are staged. Removing this small marker publishes
// the complete set to readers, including after closing a tab mid-restore.
export const PUZZLE_RESTORE = 'hh_pending_puzzle_restore_v2';

export function pendingPuzzles(): string[] {
  if (isScratchSession()) return [];
  try {
    const raw = localStorage.getItem(PUZZLE_RESTORE);
    if (!raw) return [];
    const { keys } = JSON.parse(raw);
    return Array.isArray(keys) ? keys.filter(k => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Drop-in `localStorage.getItem` replacement that isolates scratch sessions in RAM.
 */
export function safeReadLocalStorage(key: string): string | null {
  if (isScratchSession()) {
    return getScratchItem<string>(key);
  }
  if (typeof window === 'undefined') return null;
  try {
    if (/^(cbn|mosaic)_/.test(key) && pendingPuzzles().includes(key)) return null;
    return readSetting(key);
  } catch {
    return null;
  }
}

/**
 * Drop-in `localStorage.setItem` replacement that isolates scratch sessions in RAM.
 */
export function safeWriteLocalStorage(key: string, value: string): void {
  if (isScratchSession()) {
    setScratchItem(key, value);
    return;
  }
  if (typeof window === 'undefined') return;
  try {
    writeSetting(key, value);
  } catch {
    // Ignore quota / private mode
  }
}

/**
 * Drop-in `localStorage.removeItem` replacement that isolates scratch sessions in RAM.
 */
export function safeRemoveLocalStorage(key: string): void {
  if (isScratchSession()) {
    removeScratchItem(key);
    return;
  }
  if (typeof window === 'undefined') return;
  try {
    writeSetting(key,null);
  } catch {
    // Ignore
  }
}

export interface ScratchBadgeConfig {
  visible: boolean;
  label: string;
  title: string;
  className: string;
}

/**
 * Returns ready-to-render badge metadata for showing a subtle non-interactive
 * corner `SCRATCH` pill in ColoringStudio & ColorByNumberStudio during QA runs.
 */
export function getScratchBadgeProps(): ScratchBadgeConfig {
  return {
    visible: isScratchSession(),
    label: 'SCRATCH',
    title: 'Scratch QA mode active — progress is isolated in memory and will not be saved.',
    className:
      'pointer-events-none select-none fixed bottom-2.5 right-2.5 z-50 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-amber-500/90 text-stone-950 shadow-md border border-amber-300',
  };
}
