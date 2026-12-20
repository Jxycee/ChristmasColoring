// Reserve 0 and 100 for an untouched or completely filled picture.
export function puzzlePercent(filled: number, total: number) {
  if (total <= 0 || filled <= 0) return 0;
  if (filled >= total) return 100;
  return Math.min(99, Math.max(1, Math.round(100 * filled / total)));
}
