import type { BrushType } from '../types';
import { BRUSH_PRESETS, DEFAULT_FAVORITE_BRUSHES } from '../data/palettes';

const STORAGE_KEY = 'hearth_and_hue_favorite_brushes_v1';

const VALID_BRUSH_IDS = new Set<BrushType>(BRUSH_PRESETS.map((b) => b.id));
const CORE_TOOL_IDS = new Set<BrushType>(['blender', 'fill', 'eraser', 'eyedropper']);

/**
 * Loads user's pinned favorite brushes for the Compact Favorites Rail.
 * Core studio tools stay permanently docked in the Tools section below the rail divider.
 */
export function loadFavoriteBrushes(): BrushType[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_FAVORITE_BRUSHES];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_FAVORITE_BRUSHES];
    const filtered = parsed.filter(
      (id): id is BrushType =>
        typeof id === 'string' &&
        VALID_BRUSH_IDS.has(id as BrushType) &&
        !CORE_TOOL_IDS.has(id as BrushType)
    );
    return filtered.length > 0 ? Array.from(new Set(filtered)) : [...DEFAULT_FAVORITE_BRUSHES];
  } catch {
    return [...DEFAULT_FAVORITE_BRUSHES];
  }
}

export function saveFavoriteBrushes(favorites: BrushType[]): void {
  try {
    const cleaned = Array.from(
      new Set(
        favorites.filter((id) => VALID_BRUSH_IDS.has(id) && !CORE_TOOL_IDS.has(id))
      )
    );
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore private-mode storage quota errors
  }
}

export function toggleFavoriteBrush(
  current: BrushType[],
  brushId: BrushType
): BrushType[] {
  if (CORE_TOOL_IDS.has(brushId)) return current;
  const exists = current.includes(brushId);
  const next = exists
    ? current.length > 1
      ? current.filter((id) => id !== brushId)
      : current
    : [...current, brushId];
  saveFavoriteBrushes(next);
  return next;
}

export function resetFavoriteBrushes(): BrushType[] {
  const defaults = [...DEFAULT_FAVORITE_BRUSHES];
  saveFavoriteBrushes(defaults);
  return defaults;
}
