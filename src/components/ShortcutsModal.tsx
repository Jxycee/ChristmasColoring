import React, { useEffect, useRef } from 'react';
import {
  X,
  Hand,
  Eye,
  Contrast,
  Sparkles,
  Type,
  Keyboard,
  RotateCcw,
  Tablet,
} from 'lucide-react';
import {
  useAccessibilityPrefs,
  getDefaultAccessibilityPrefs,
  type AccessibilityPrefs,
} from '../lib/accessibility';

export interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkMode?: boolean;
  /** Tailors the cheat sheet highlights to Freehand Studio or Color-by-Number */
  mode?: 'studio' | 'cbn';
}

interface ToggleItem {
  key: keyof AccessibilityPrefs;
  label: string;
  description: string;
  icon: React.ReactNode;
}

interface ShortcutRow {
  keys: string[];
  action: string;
}

const STUDIO_TOOL_SHORTCUTS: ShortcutRow[] = [
  { keys: ['E'], action: 'Toggle Eraser ↔ Last Brush' },
  { keys: ['L'], action: 'Toggle Stay-in-Lines (Color-Lock)' },
  { keys: ['[', ']'], action: 'Decrease / Increase Brush Size' },
  { keys: ['B'], action: 'Open Brush Library' },
  { keys: ['I'], action: 'Eyedropper Color Picker' },
  { keys: ['G'], action: 'Paint Bucket Fill' },
];

const CBN_SHORTCUTS: ShortcutRow[] = [
  { keys: ['Hold + Drag'], action: 'Swipe-to-Fill matching regions' },
  { keys: ['H'], action: 'Hint — jump to next region' },
  { keys: ['1–9'], action: 'Select color swatch 1–9' },
  { keys: ['M'], action: 'Mute / Unmute tactile chimes' },
];

const CANVAS_SHORTCUTS: ShortcutRow[] = [
  { keys: ['⌘ / Ctrl', 'Z'], action: 'Undo stroke' },
  { keys: ['⌘ / Ctrl', '⇧', 'Z'], action: 'Redo stroke' },
  { keys: ['+', '-', '0'], action: 'Zoom In / Out / Fit Page' },
  { keys: ['Space + Drag'], action: 'Pan zoomed canvas' },
  { keys: ['?'], action: 'Open / Close this guide' },
];

const IPAD_GESTURES: ShortcutRow[] = [
  { keys: ['2-Finger Tap'], action: 'Quick Undo' },
  { keys: ['3-Finger Tap'], action: 'Quick Redo' },
  { keys: ['2-Finger Pinch'], action: 'Smooth Zoom & Pan' },
  { keys: ['Pencil Hover'], action: 'Live Brush Size Ring' },
];

/**
 * Optional global `?` hotkey hook so studios can open/close ShortcutsModal in 1 line
 * without intercepting typing inside text inputs or textareas.
 */
export function useShortcutsModalHotkey(
  isOpen: boolean,
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>
): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setIsOpen]);
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  isOpen,
  onClose,
  isDarkMode = false,
  mode = 'studio',
}) => {
  const { prefs, togglePref, resetPrefs } = useAccessibilityPrefs();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const defaults = getDefaultAccessibilityPrefs();
  const hasCustomPrefs = (
    Object.keys(defaults) as Array<keyof AccessibilityPrefs>
  ).some((k) => prefs[k] !== defaults[k]);

  const toggleItems: ToggleItem[] = [
    {
      key: 'leftHanded',
      label: 'Left-Handed Studio',
      description: 'Mirrors the brush dock & size/opacity sliders so your hand stays clear.',
      icon: <Hand className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'cvdAids',
      label: 'Colorblind / CVD Aids',
      description: 'Shows color-name pills on swatches plus high-contrast patterns & symbols.',
      icon: <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'highContrast',
      label: 'High-Contrast UI (AAA)',
      description: 'Strengthens borders, active labels, and keyboard focus outlines.',
      icon: <Contrast className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'calmMotion',
      label: 'Calm Motion',
      description: 'Softens transitions, sparkle bursts, and modal animations.',
      icon: <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      key: 'legibleFont',
      label: 'High-Legibility Font',
      description: 'Uses open letterforms with wider spacing for comfortable reading.',
      icon: <Type className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
  ];

  const surfaceClass = isDarkMode
    ? 'bg-stone-900 text-stone-100 border-stone-700'
    : 'bg-[#FFFDF9] text-stone-900 border-stone-200';
  const cardClass = isDarkMode
    ? 'bg-stone-800/80 border-stone-700 hover:border-stone-500'
    : 'bg-stone-50 border-stone-200 hover:border-stone-300';
  const mutedText = isDarkMode ? 'text-stone-400' : 'text-stone-600';
  const kbdClass = isDarkMode
    ? 'bg-stone-800 text-stone-100 border-stone-600'
    : 'bg-white text-stone-800 border-stone-300 shadow-xs';

  const renderShortcutList = (title: string, rows: ShortcutRow[], icon?: React.ReactNode) => (
    <div className="space-y-2">
      <h3 className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${mutedText}`}>
        {icon}
        {title}
      </h3>
      <div
        className={`rounded-2xl border divide-y ${
          isDarkMode
            ? 'border-stone-700/80 divide-stone-800 bg-stone-800/40'
            : 'border-stone-200 divide-stone-200/70 bg-stone-50/80'
        }`}
      >
        {rows.map((row) => (
          <div
            key={row.action}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
          >
            <span className="font-medium leading-snug">{row.action}</span>
            <div className="flex items-center gap-1 shrink-0">
              {row.keys.map((k) => (
                <kbd
                  key={k}
                  className={`px-2 py-0.5 rounded-lg border text-xs font-semibold font-mono ${kbdClass}`}
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${surfaceClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-4 px-5 py-4 border-b ${
            isDarkMode ? 'border-stone-800' : 'border-stone-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                isDarkMode
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              <Keyboard className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="shortcuts-modal-title" className="text-lg font-bold leading-tight">
                Accessibility &amp; Studio Shortcuts
              </h2>
              <p className={`text-xs ${mutedText}`}>
                Tailor ergonomics for your hands, eyes, and iPad setup. Press{' '}
                <kbd className={`px-1.5 py-0.5 rounded border text-[11px] font-mono ${kbdClass}`}>
                  Esc
                </kbd>{' '}
                to close.
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close accessibility and shortcuts modal"
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              isDarkMode
                ? 'border-stone-700 bg-stone-800 hover:bg-stone-700 text-stone-200'
                : 'border-stone-200 bg-white hover:bg-stone-100 text-stone-700'
            }`}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Column: Inclusivity & Ergonomics */}
          <section aria-label="Inclusivity and ergonomics preferences" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                Inclusivity &amp; Ergonomics
              </h3>
              {hasCustomPrefs && (
                <button
                  type="button"
                  onClick={resetPrefs}
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                    isDarkMode
                      ? 'border-stone-700 text-stone-300 hover:bg-stone-800'
                      : 'border-stone-200 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {toggleItems.map((item) => {
                const enabled = prefs[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => togglePref(item.key)}
                    className={`w-full min-h-[56px] text-left rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                      enabled
                        ? isDarkMode
                          ? 'bg-amber-500/15 border-amber-400/70'
                          : 'bg-amber-50 border-amber-400'
                        : cardClass
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 p-2 rounded-xl ${
                          enabled
                            ? isDarkMode
                              ? 'bg-amber-500/25 text-amber-300'
                              : 'bg-amber-200/80 text-amber-900'
                            : isDarkMode
                            ? 'bg-stone-700 text-stone-300'
                            : 'bg-stone-200/80 text-stone-700'
                        }`}
                      >
                        {item.icon}
                      </span>
                      <div>
                        <div className="text-sm font-semibold leading-snug">{item.label}</div>
                        <div className={`text-xs leading-snug mt-0.5 ${mutedText}`}>
                          {item.description}
                        </div>
                      </div>
                    </div>

                    {/* Pill Switch Indicator */}
                    <span
                      aria-hidden="true"
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                        enabled
                          ? 'bg-amber-500 justify-end'
                          : isDarkMode
                          ? 'bg-stone-700 justify-start'
                          : 'bg-stone-300 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right Column: Keyboard & Touch Shortcuts */}
          <section aria-label="Keyboard and touch shortcuts" className="space-y-4">
            {mode === 'cbn'
              ? renderShortcutList('Color-by-Number Controls', CBN_SHORTCUTS)
              : renderShortcutList('Brushes & Coloring Tools', STUDIO_TOOL_SHORTCUTS)}

            {renderShortcutList('Canvas & History', CANVAS_SHORTCUTS)}

            {renderShortcutList(
              'iPad Touch & Apple Pencil',
              IPAD_GESTURES,
              <Tablet className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default ShortcutsModal;
