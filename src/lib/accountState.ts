type Fields = Record<string, string>;
export type RecordState = { version: number; payload: string; dirty: boolean };
export type Scope = { prefix: string; changed: (id: string) => void; failed: () => void };
let scope: Scope | undefined;
export function selectScope(next?: Scope) {
  scope = next;
}
export function readState(s: Scope, id: string): RecordState | undefined {
  const value = localStorage.getItem(s.prefix + id);
  return value ? JSON.parse(value) : undefined;
}
export function writeState(s: Scope, id: string, value: RecordState) {
  try {
    localStorage.setItem(s.prefix + id, JSON.stringify(value));
  } catch (error) {
    s.failed();
    throw error;
  }
}
export function parts(key: string) {
  const puzzle = /^(cbn|mosaic)_(meta|filled|order)_(\w[\w-]{0,159})$/.exec(key);
  if (puzzle) return [puzzle[1] + '_' + puzzle[3], puzzle[2]];
  if (key === 'hearth_hue_theme_pref_v1') return ['theme', 'value'];
  if (key === 'hearth_hue_a11y_v1') return ['comfort', 'value'];
  if (key.startsWith('["book-jackets-v1",')) return ['covers', 'value'];
}
export function readSetting(key: string) {
  const pair = parts(key);
  if (!scope || !pair)
    return localStorage.getItem(
      scope && key.startsWith('mosaic_preview_') ? scope.prefix + 'preview/' + key : key,
    );
  const [id, field] = pair;
  const record = readState(scope, id);
  if (!record) return id === 'covers' ? localStorage.getItem(key) : null;
  return (JSON.parse(record.payload) as Fields)[field] ?? null;
}
export function writeSetting(key: string, value: string | null) {
  const pair = parts(key);
  if (!scope || !pair) {
    const target = scope && key.startsWith('mosaic_preview_') ? scope.prefix + 'preview/' + key : key;
    if (value === null) localStorage.removeItem(target);
    else localStorage.setItem(target, value);
    return;
  }
  const [id, field] = pair;
  const record = readState(scope, id);
  const fields: Fields = JSON.parse(record?.payload ?? '{}');
  if (value === null) delete fields[field];
  else fields[field] = value;
  const payload = JSON.stringify(fields);
  if (payload === record?.payload) return;
  writeState(scope, id, { version: record?.version ?? 0, payload, dirty: true });
  scope.changed(id);
}
