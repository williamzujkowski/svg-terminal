import type { Theme } from '../types.js';
import {
  getOklchThemeMeta,
  loadOklchTheme,
  oklchAllSlugs,
  oklchRotationSlugs,
} from './oklch-adapter.js';

/** User-registered themes; shadow built-ins when names collide. */
const customThemes = new Map<string, Theme>();

/**
 * Lazy Proxy registry of all WCAG-AAA built-in themes from
 * `@williamzujkowski/oklch-terminal-themes`.
 */
export const themes: Record<string, Theme> = new Proxy({} as Record<string, Theme>, {
  get(_target, prop) {
    if (typeof prop !== 'string') return undefined;
    return customThemes.get(prop) ?? loadOklchTheme(prop);
  },
  has(_target, prop) {
    if (typeof prop !== 'string') return false;
    return customThemes.has(prop) || oklchAllSlugs.includes(prop);
  },
  ownKeys() {
    const keys = new Set<string>([...customThemes.keys(), ...oklchAllSlugs]);
    return Array.from(keys);
  },
  getOwnPropertyDescriptor(_target, prop) {
    if (typeof prop !== 'string') return undefined;
    const value = customThemes.get(prop) ?? loadOklchTheme(prop);
    if (!value) return undefined;
    return { enumerable: true, configurable: true, value };
  },
});

/**
 * Register a custom theme. Mirrors registerBlock() — name shadows built-ins.
 * Throws on the reserved name "random" (which triggers daily rotation).
 */
export function registerTheme(theme: Theme): void {
  if (theme.name === 'random') {
    throw new Error(
      `"random" is a reserved theme name (it triggers the daily-rotation behavior). Pick a different name for your custom theme.`,
    );
  }
  customThemes.set(theme.name, theme);
}

/** Get a registered theme by name (custom + built-in WCAG-AAA). */
export function getTheme(name: string): Theme | undefined {
  return customThemes.get(name) ?? loadOklchTheme(name);
}

/** All theme names — custom first, then built-in WCAG-AAA themes. */
export function listThemes(): string[] {
  const names = new Set<string>(customThemes.keys());
  for (const name of oklchAllSlugs) names.add(name);
  return Array.from(names);
}

/** Theme names eligible for `theme: random` rotation (WCAG-AAA + ansi-legible). */
export function listRotationThemes(): string[] {
  const names = new Set<string>(customThemes.keys());
  for (const name of oklchRotationSlugs) names.add(name);
  return Array.from(names);
}

/** All built-in WCAG-AAA theme names (deprecated: prefer listThemes()). */
export const THEME_NAMES = oklchAllSlugs;

/** Resolve a theme by name. Supports 'random' for deterministic UTC daily rotation. */
export function resolveTheme(nameOrTheme: string | Theme): Theme {
  if (typeof nameOrTheme === 'object') {
    return nameOrTheme;
  }

  // 'random' — deterministic UTC day-of-year rotation over WCAG-AAA + ansi-legible themes
  if (nameOrTheme === 'random') {
    const names = listRotationThemes();
    const now = new Date();
    const dayOfYear = Math.floor(
      (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
        Date.UTC(now.getUTCFullYear(), 0, 1)) / 86400000,
    );
    const idx = dayOfYear % names.length;
    const selected = names[idx]!;
    if (process.env.SVG_TERMINAL_VERBOSE) {
      console.error(`[svg-terminal] Theme rotation: day ${dayOfYear} → ${selected}`);
    }
    return getTheme(selected)!;
  }

  const theme = getTheme(nameOrTheme);
  if (!theme) {
    const total = listThemes().length;
    const preview = listThemes().slice(0, 12).join(', ');
    throw new Error(
      `Unknown theme "${nameOrTheme}". ${total} WCAG-AAA themes are available (e.g. ${preview}, ...), plus "random". Run "svg-terminal themes" to browse.`,
    );
  }
  return theme;
}

export { getOklchThemeMeta };
