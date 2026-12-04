import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

export interface StudioOverflowItem {
  id: string;
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
  /** Highlights active toggle state (e.g., Soundscape ON or PiP visible) */
  active?: boolean;
  /** Subtle danger styling for destructive actions like Clear Canvas */
  danger?: boolean;
  /** Keep menu open after click (useful for cycling soundscapes or toggling dark mode) */
  keepOpen?: boolean;
  onClick: () => void;
}

export interface StudioOverflowMenuProps {
  items: StudioOverflowItem[];
  isDarkMode?: boolean;
  /** Popover horizontal alignment (use 'left' when anchored on the left side in left-handed mode) */
  align?: 'left' | 'right';
  /** Accessible label for the trigger button */
  ariaLabel?: string;
  /** Optional wrapper classes (defaults to 'md:hidden' for mobile/compact headers) */
  className?: string;
}

/**
 * Accessible 44×44px `⋯` Studio Overflow Menu popover for compact (< 768px) headers.
 * Closes cleanly on Escape, outside pointerdown, or action selection, with focus restoration.
 */
export const StudioOverflowMenu: React.FC<StudioOverflowMenuProps> = ({
  items,
  isDarkMode = false,
  align = 'right',
  ariaLabel = 'More studio tools',
  className = 'md:hidden',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const hasActiveItem = items.some((item) => item.active);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`relative w-11 h-11 rounded-2xl border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
          isOpen
            ? isDarkMode
              ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
              : 'bg-amber-50 border-amber-400 text-amber-900'
            : isDarkMode
            ? 'bg-stone-800/90 border-stone-700 text-stone-200 hover:bg-stone-700'
            : 'bg-white/95 border-stone-200 text-stone-700 hover:bg-stone-100'
        }`}
      >
        <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
        {hasActiveItem && !isOpen && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500"
          />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label={ariaLabel}
          className={`absolute top-full mt-2 z-50 w-60 rounded-2xl border shadow-xl p-1.5 space-y-1 ${
            align === 'left' ? 'left-0' : 'right-0'
          } ${
            isDarkMode
              ? 'bg-stone-900 border-stone-700 text-stone-100'
              : 'bg-[#FFFDF9] border-stone-200 text-stone-900'
          }`}
        >
          {items.map((item) => {
            const itemTone = item.danger
              ? isDarkMode
                ? 'text-rose-300 hover:bg-rose-500/15'
                : 'text-rose-700 hover:bg-rose-50'
              : item.active
              ? isDarkMode
                ? 'bg-amber-500/15 text-amber-200 border border-amber-500/40'
                : 'bg-amber-50 text-amber-950 border border-amber-300'
              : isDarkMode
              ? 'text-stone-100 hover:bg-stone-800'
              : 'text-stone-800 hover:bg-stone-100';

            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  item.onClick();
                  if (!item.keepOpen) {
                    setIsOpen(false);
                  }
                }}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${itemTone}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon && (
                    <span className="shrink-0 opacity-90" aria-hidden="true">
                      {item.icon}
                    </span>
                  )}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.sublabel && (
                  <span
                    className={`text-xs shrink-0 font-semibold ${
                      item.active
                        ? isDarkMode
                          ? 'text-amber-300'
                          : 'text-amber-800'
                        : isDarkMode
                        ? 'text-stone-400'
                        : 'text-stone-500'
                    }`}
                  >
                    {item.sublabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StudioOverflowMenu;
