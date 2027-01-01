/**
 * Default configuration values for svg-terminal.
 */

import type {
  AccessibilityConfig,
  AnimationConfig,
  ChromeConfig,
  EffectsConfig,
  TerminalConfig,
  TerminalTextConfig,
  WindowConfig,
} from '../types.js';
import { getTheme } from '../themes/index.js';

export const DEFAULT_WINDOW: WindowConfig = {
  width: 1000,
  height: 560,
  borderRadius: 12,
  titleBarHeight: 40,
  title: 'user@terminal:~',
  style: 'macos',
  autoHeight: false,
  minHeight: 300,
  maxHeight: 1200,
};

export const DEFAULT_TERMINAL: TerminalTextConfig = {
  fontFamily: 'JetBrains Mono, Fira Code, Ubuntu Mono, Consolas, Monaco, monospace',
  fontSize: 14,
  lineHeight: 1.8,
  padding: 12,
  paddingTop: 14,
  prompt: 'user@host:~$ ',
};

export const DEFAULT_EFFECTS: EffectsConfig = {
  textGlow: false,
  shadow: true,
  scanlines: true,
  vignette: false,
};

export const DEFAULT_ANIMATION: AnimationConfig = {
  cursorBlinkCycle: 1000,
  charAppearDuration: 10,
  outputLineStagger: 50,
  commandOutputPause: 300,
  scrollDelay: 10,
  outputEndPause: 200,
  defaultTypingDuration: 2000,
  defaultSequencePause: 1000,
  loop: true,
};

export const DEFAULT_ACCESSIBILITY: AccessibilityConfig = {
  describe: true,
};

export const DEFAULT_CHROME: ChromeConfig = {
  titleFontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
  titleFontSize: 13,
  buttonRadius: 6,
  buttonSpacing: 20,
  dimOpacity: 0.6,
  buttonY: 16,
};

export const DEFAULT_CONFIG: TerminalConfig = {
  window: DEFAULT_WINDOW,
  text: DEFAULT_TERMINAL,
  theme: getTheme('dracula')!,
  effects: DEFAULT_EFFECTS,
  animation: DEFAULT_ANIMATION,
  chrome: DEFAULT_CHROME,
  accessibility: DEFAULT_ACCESSIBILITY,
  maxDuration: 90,
  scrollDuration: 100,
  fetchTimeout: 10000,
  cacheTTL: 86400,
  cachePath: '.svg-terminal-cache.json',
};

// ============================================================================
// Internal constants (NOT user-facing config)
// ============================================================================

/** Monospace character width as a fraction of font size. */
export const CHAR_WIDTH_RATIO = 0.6;

/**
 * Calculate the maximum number of characters that fit in the terminal content area.
 * Accounts for window width, padding, and font metrics.
 */
export function getMaxColumns(windowWidth: number, fontSize: number, padding: number): number {
  const contentWidth = windowWidth - padding * 2;
  const charWidth = fontSize * CHAR_WIDTH_RATIO;
  return Math.floor(contentWidth / charWidth);
}

/** Default box width as a function of terminal columns. Leaves some margin. */
export function getDefaultBoxWidth(maxCols: number): number {
  return Math.min(maxCols - 4, 90);
}

/** Cursor vertical offset as a fraction of font size. */
export const CURSOR_Y_OFFSET_RATIO = -0.85;

/**
 * Drop-shadow filter parameters.
 * Sized to fit inside the SVG viewport so the soft falloff doesn't get clipped
 * at the bottom/right edges. Was dy=15 blur=15 opacity=0.8 — that visibly cut
 * off at the viewBox boundary.
 */
export const SHADOW_PARAMS = { dy: 6, blur: 8, opacity: 0.55 } as const;

/** Scanline pattern dimensions. */
export const SCANLINE_PARAMS = { height: 2, opacity: 0.02 } as const;

/** Scroll animation duration in ms (for SVG animateTransform). */
export const SCROLL_ANIM_DURATION = 100;

// ============================================================================
// Preset resolvers
// ============================================================================

/** Typing speed presets in milliseconds. */
export const TYPING_PRESETS: Record<string, number> = {
  instant: 400,
  fast: 500,
  quick: 800,
  medium: 1200,
  standard: 1400,
  slow: 1800,
  long: 2200,
};

/** Pause duration presets in milliseconds. */
export const PAUSE_PRESETS: Record<string, number> = {
  minimal: 300,
  short: 500,
  quick: 600,
  medium: 800,
  standard: 1000,
  long: 1400,
  dramatic: 1800,
  showcase: 2800,
};

/** Resolve a typing speed from a preset name or number. */
export function resolveTyping(value: string | number | undefined): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return TYPING_PRESETS[value] ?? 1200;
  return 1200;
}

/** Resolve a pause duration from a preset name or number. */
export function resolvePause(value: string | number | undefined): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return PAUSE_PRESETS[value] ?? 1000;
  return 1000;
}

/**
 * Resolve box width: use explicit config value, or compute from terminal dimensions.
 * This replaces hardcoded fallback widths (56, 58, etc.) in block definitions.
 */
export function resolveBoxWidth(
  configWidth: number | undefined,
  context: { config: { window: { width: number }; text: { fontSize: number; padding: number } } },
): number {
  if (configWidth !== undefined) return configWidth;
  const { width } = context.config.window;
  const { fontSize, padding } = context.config.text;
  return getDefaultBoxWidth(getMaxColumns(width, fontSize, padding));
}
