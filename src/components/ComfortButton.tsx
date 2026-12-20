import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Accessibility } from 'lucide-react';
import { ShortcutsModal } from './ShortcutsModal';

export function ComfortButton({ dark, puzzle = false }: { dark: boolean; puzzle?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        title="Accessibility and comfort"
        aria-label="Accessibility and comfort"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-xl border border-current/20 cursor-pointer"
      >
        <Accessibility size={19} />
        {!puzzle && <span className="hidden sm:inline pr-2 text-xs">Comfort</span>}
      </button>
      {open &&
        createPortal(
          <ShortcutsModal
            isOpen
            onClose={() => setOpen(false)}
            isDarkMode={dark}
            mode={puzzle ? 'cbn' : 'studio'}
          />,
          document.body,
        )}
    </>
  );
}
