import {readSetting,writeSetting} from './accountState';
import { useCallback, useEffect, useState } from 'react';

export interface AccessibilityPrefs {
  /** Mirrors studio tool dock & size/opacity sliders for left-handed comfort */
  leftHanded: boolean;
  /** Colorblind / CVD aids: semantic color-name pills + CBN high-contrast hatch & symbols */
  cvdAids: boolean;
  /** WCAG AAA high-contrast borders, labels, and focus indicators */
  highContrast: boolean;
  /** Reduces UI animations, sparkle bursts, and transitions (respects prefers-reduced-motion) */
  calmMotion: boolean;
  /** High-legibility sans font stack with wider letter/word spacing */
  legibleFont: boolean;
}

const STORAGE_KEY = 'hearth_hue_a11y_v1';
const SYNC_EVENT = 'hearth-hue-a11y-change';
const STYLE_TAG_ID = 'hearth-hue-a11y-styles';

function detectSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function getDefaultAccessibilityPrefs(): AccessibilityPrefs {
  return {
    leftHanded: false,
    cvdAids: false,
    highContrast: false,
    calmMotion: detectSystemReducedMotion(),
    legibleFont: false,
  };
}

export function loadAccessibilityPrefs(): AccessibilityPrefs {
  const defaults = getDefaultAccessibilityPrefs();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = readSetting(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    return {
      leftHanded: typeof parsed.leftHanded === 'boolean' ? parsed.leftHanded : defaults.leftHanded,
      cvdAids: typeof parsed.cvdAids === 'boolean' ? parsed.cvdAids : defaults.cvdAids,
      highContrast: typeof parsed.highContrast === 'boolean' ? parsed.highContrast : defaults.highContrast,
      calmMotion: typeof parsed.calmMotion === 'boolean' ? parsed.calmMotion : defaults.calmMotion,
      legibleFont: typeof parsed.legibleFont === 'boolean' ? parsed.legibleFont : defaults.legibleFont,
    };
  } catch {
    return defaults;
  }
}

/**
 * Injects lightweight global accessibility CSS rules once so Calm Motion,
 * High-Legibility Font, and High-Contrast Focus/Borders take immediate effect app-wide.
 */
export function ensureAccessibilityStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_TAG_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_TAG_ID;
  style.textContent = `
html[data-a11y-motion="calm"] *,
html[data-a11y-motion="calm"] *::before,
html[data-a11y-motion="calm"] *::after {
  animation-duration: 0.01ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0.01ms !important;
  scroll-behavior: auto !important;
}

html[data-a11y-font="legible"] body,
html[data-a11y-font="legible"] button,
html[data-a11y-font="legible"] input,
html[data-a11y-font="legible"] select,
html[data-a11y-font="legible"] textarea {
  font-family: "Atkinson Hyperlegible", "Lexend", "Verdana", "Segoe UI", system-ui, -apple-system, sans-serif !important;
  letter-spacing: 0.025em;
  word-spacing: 0.08em;
}

html[data-a11y-contrast="high"] :focus-visible {
  outline: 3px solid #f59e0b !important;
  outline-offset: 2px !important;
}

html[data-a11y-contrast="high"] button,
html[data-a11y-contrast="high"] [role="button"],
html[data-a11y-contrast="high"] [role="switch"] {
  border-width: 2px !important;
}
`;
  document.head.appendChild(style);
}

/**
 * Mirrors active accessibility flags onto `<html>` data attributes for instant CSS hooks.
 */
export function applyAccessibilityRootAttrs(prefs: AccessibilityPrefs): void {
  if (typeof document === 'undefined') return;
  ensureAccessibilityStyles();
  const root = document.documentElement;
  root.dataset.a11yHanded = prefs.leftHanded ? 'left' : 'right';
  root.dataset.a11yCvd = prefs.cvdAids ? 'on' : 'off';
  root.dataset.a11yContrast = prefs.highContrast ? 'high' : 'normal';
  root.dataset.a11yMotion = prefs.calmMotion ? 'calm' : 'normal';
  root.dataset.a11yFont = prefs.legibleFont ? 'legible' : 'normal';
}

export function saveAccessibilityPrefs(prefs: AccessibilityPrefs): void {
  applyAccessibilityRootAttrs(prefs);
  if (typeof window === 'undefined') return;
  try {
    writeSetting(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
  try {
    window.dispatchEvent(new CustomEvent<AccessibilityPrefs>(SYNC_EVENT, { detail: prefs }));
  } catch {
    // Ignore custom event dispatch issues
  }
}

export interface UseAccessibilityPrefsResult {
  prefs: AccessibilityPrefs;
  setPref: <K extends keyof AccessibilityPrefs>(key: K, value: AccessibilityPrefs[K]) => void;
  togglePref: (key: keyof AccessibilityPrefs) => void;
  updatePrefs: (patch: Partial<AccessibilityPrefs>) => void;
  resetPrefs: () => void;
}

/**
 * Reactive, cross-component hook for reading and updating persisted accessibility
 * and ergonomics preferences across ColoringStudio, ColorByNumberStudio, and App.
 */
export function useAccessibilityPrefs(): UseAccessibilityPrefsResult {
  const [prefs, setPrefsState] = useState<AccessibilityPrefs>(() => loadAccessibilityPrefs());

  useEffect(() => {
    applyAccessibilityRootAttrs(prefs);
  }, [prefs]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleSync = (event: Event) => {
      const custom = event as CustomEvent<AccessibilityPrefs>;
      if (custom.detail) {
        setPrefsState(custom.detail);
      } else {
        setPrefsState(loadAccessibilityPrefs());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setPrefsState(loadAccessibilityPrefs());
      }
    };

    window.addEventListener(SYNC_EVENT, handleSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, handleSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const updatePrefs = useCallback((patch: Partial<AccessibilityPrefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      queueMicrotask(() => saveAccessibilityPrefs(next));
      return next;
    });
  }, []);

  const setPref = useCallback(
    <K extends keyof AccessibilityPrefs>(key: K, value: AccessibilityPrefs[K]) => {
      updatePrefs({ [key]: value } as Partial<AccessibilityPrefs>);
    },
    [updatePrefs]
  );

  const togglePref = useCallback((key: keyof AccessibilityPrefs) => {
    setPrefsState((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      queueMicrotask(() => saveAccessibilityPrefs(next));
      return next;
    });
  }, []);

  const resetPrefs = useCallback(() => {
    const defaults = getDefaultAccessibilityPrefs();
    setPrefsState(defaults);
    saveAccessibilityPrefs(defaults);
  }, []);

  return { prefs, setPref, togglePref, updatePrefs, resetPrefs };
}

/**
 * High-contrast geometric symbols for Color-by-Number swatches when `cvdAids` is enabled,
 * giving colorblind users an instant secondary visual cue alongside numbers.
 */
const CVD_SYMBOLS = ['●', '▲', '■', '◆', '★', '✚', '⬟', '✦', '▼', '⬣', '❖', '◩'] as const;

export function getCvdSymbol(colorNum: number): string {
  const idx = Math.abs(Math.floor(colorNum) - 1) % CVD_SYMBOLS.length;
  return CVD_SYMBOLS[idx];
}

/**
 * Returns WCAG-compliant foreground text color (`#111827` or `#FFFFFF`) for any hex swatch.
 */
export function getAccessibleTextColor(hex: string): '#111827' | '#FFFFFF' {
  const { r, g, b } = parseHex(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.34 ? '#111827' : '#FFFFFF';
}

function parseHex(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 128, g: 128, b: 128 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * Converts any hex color into a friendly, human-readable artist color name
 * (e.g., "Warm Coral", "Forest Green", "Soft Lavender") for CVD / Colorblind swatch pills.
 */
export function describeHexColor(hex: string): string {
  const { r, g, b } = parseHex(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  // Achromatic / neutral tones
  if (s < 0.1 || delta < 0.04) {
    if (l >= 0.94) return 'Pure White';
    if (l >= 0.84) return 'Warm Cream';
    if (l >= 0.66) return 'Silver Gray';
    if (l >= 0.42) return 'Slate Gray';
    if (l >= 0.2) return 'Charcoal';
    return 'Ink Black';
  }

  let h = 0;
  if (delta !== 0) {
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  // Earthy browns & tans (low-to-mid lightness oranges/warm reds)
  if (h >= 14 && h <= 46 && l < 0.44 && s < 0.72) {
    if (l < 0.22) return 'Espresso Brown';
    if (l < 0.34) return 'Chestnut Brown';
    return 'Warm Caramel';
  }
  if (h >= 24 && h <= 50 && l >= 0.72 && s < 0.52) {
    return 'Soft Sand';
  }

  let baseName: string;
  if (h < 12 || h >= 346) {
    baseName = l > 0.72 ? 'Rose Pink' : l < 0.32 ? 'Burgundy' : 'Red';
  } else if (h < 28) {
    baseName = l > 0.68 ? 'Peach' : l < 0.35 ? 'Rust' : 'Coral';
  } else if (h < 45) {
    baseName = l > 0.74 ? 'Apricot' : 'Orange';
  } else if (h < 64) {
    baseName = l > 0.76 ? 'Butter Yellow' : l < 0.42 ? 'Ochre' : 'Gold Yellow';
  } else if (h < 88) {
    baseName = l < 0.38 ? 'Olive' : 'Lime Green';
  } else if (h < 152) {
    baseName = l > 0.74 ? 'Mint Green' : l < 0.32 ? 'Forest Green' : 'Green';
  } else if (h < 185) {
    baseName = l > 0.72 ? 'Aqua' : l < 0.32 ? 'Deep Teal' : 'Teal';
  } else if (h < 212) {
    baseName = l > 0.74 ? 'Sky Blue' : 'Cerulean';
  } else if (h < 248) {
    baseName = l > 0.74 ? 'Periwinkle' : l < 0.3 ? 'Navy Blue' : 'Blue';
  } else if (h < 282) {
    baseName = l > 0.74 ? 'Lavender' : l < 0.3 ? 'Deep Plum' : 'Purple';
  } else if (h < 322) {
    baseName = l > 0.74 ? 'Orchid Pink' : l < 0.32 ? 'Berry' : 'Magenta';
  } else {
    baseName = l > 0.74 ? 'Blush Pink' : l < 0.32 ? 'Crimson' : 'Hot Pink';
  }

  // Add subtle lightness/saturation qualifier only when baseName doesn't already specify one
  const hasModifier =
    /^(Pure|Warm|Silver|Slate|Ink|Espresso|Chestnut|Soft|Rose|Butter|Gold|Lime|Mint|Forest|Deep|Sky|Navy|Orchid|Blush|Hot|Burgundy|Peach|Rust|Apricot|Ochre|Olive|Aqua|Periwinkle|Lavender|Berry|Crimson)/.test(
      baseName
    );
  if (hasModifier) return baseName;
  if (s < 0.32) return `Muted ${baseName}`;
  if (l > 0.66) return `Light ${baseName}`;
  if (l < 0.34) return `Dark ${baseName}`;
  return baseName;
}
