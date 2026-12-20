import React, {useState} from 'react';
import {safeReadLocalStorage, safeWriteLocalStorage} from '../lib/scratchMode';

const valid = /^#[0-9A-F]{6}$/i;

export function HexField({color, select, label = 'Hex color'}: {
  color: string; select: (hex: string) => void; label?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  function apply(value: string) {
    const digits = value.trim().replace(/^#/, '');
    const next = '#' + (digits.length === 3 ? digits.replace(/./g, '$&$&') : digits);
    if (valid.test(next)) select(next.toUpperCase());
    setDraft(null);
  }
  return <input aria-label={label} title="Enter a three or six digit hex color" spellCheck={false}
    autoComplete="off" className="w-[8ch] text-center font-mono text-xs min-h-9 rounded-lg border border-current/20 bg-transparent"
    value={draft ?? color} onFocus={e => e.currentTarget.select()}
    onChange={e => setDraft(e.target.value)}
    onBlur={e => { if (draft !== null) apply(e.target.value); }}
    onKeyDown={e => {
      if (e.key === 'Escape') { e.stopPropagation(); setDraft(null); }
      if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
    }} />;
}

export function PinnedColors({color, select, storageKey}: {
  color: string; select: (hex: string) => void; storageKey: string;
}) {
  const [pins, setPins] = useState<string[]>(() => {
    try {
      const data = JSON.parse(safeReadLocalStorage(storageKey) ?? '[]');
      if (Array.isArray(data)) return data.filter(v => typeof v === 'string' && valid.test(v)).slice(0, 12);
    } catch {}
    return [];
  });
  const pinned = pins.includes(color);
  const full = pins.length >= 12 && !pinned;
  function toggle() {
    const next = pinned ? pins.filter(hex => hex !== color) : [...pins, color];
    setPins(next);
    safeWriteLocalStorage(storageKey, JSON.stringify(next));
  }
  return <section aria-label="Pinned colors">
    <div className="flex justify-between items-center text-xs">
      <span>Pinned on this device</span>
      <button type="button" className="min-h-10 underline px-2" disabled={full} onClick={toggle}>
        {pinned ? 'Unpin color' : full ? '12 of 12' : 'Pin color'}
      </button>
    </div>
    {full && <p className="text-xs">Select a pinned color to unpin it.</p>}
    {pins.length > 0 && <div className="grid grid-cols-6 gap-1">
      {pins.map(hex => <button type="button" key={hex} title={hex} aria-label={'Use pinned ' + hex}
        aria-pressed={hex === color} onClick={() => select(hex)}
        className="min-h-10 p-1 rounded-full aria-pressed:ring-2">
        <span className="block rounded-full aspect-square border border-black/20" style={{background:hex}} />
      </button>)}
    </div>}
  </section>;
}
