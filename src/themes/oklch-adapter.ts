/**
 * Lazy adapter for WCAG-AAA themes from @williamzujkowski/oklch-terminal-themes.
 *
 * Reads only the compact `index.json` once to discover every theme tagged
 * `wcag-aaa` (plus the `ansi-legible` subset for daily rotation), and lazily
 * loads individual `themes/<slug>.json` payloads on demand.
 */

import { createRequire } from 'node:module';
import type { Theme, ThemeColors } from '../types.js';

interface OklchColorEntry {
  hex: string;
}

interface OklchIndexEntry {
  name: string;
  slug: string;
  isDark: boolean;
  tags: string[];
}

interface OklchIndexFile {
  themes: OklchIndexEntry[];
}

interface OklchThemeJson {
  name: string;
  slug: string;
  isDark: boolean;
  tags: string[];
  colors: {
    background: OklchColorEntry;
    foreground: OklchColorEntry;
    cursor: OklchColorEntry;
    selection: OklchColorEntry;
    black: OklchColorEntry;
    red: OklchColorEntry;
    green: OklchColorEntry;
    yellow: OklchColorEntry;
    blue: OklchColorEntry;
    purple: OklchColorEntry;
    cyan: OklchColorEntry;
    white: OklchColorEntry;
    brightBlack: OklchColorEntry;
    brightRed: OklchColorEntry;
    brightGreen: OklchColorEntry;
    brightYellow: OklchColorEntry;
    brightBlue: OklchColorEntry;
    brightPurple: OklchColorEntry;
    brightCyan: OklchColorEntry;
    brightWhite: OklchColorEntry;
  };
  accent?: {
    hex: string;
  };
}

const require = createRequire(import.meta.url);
const indexFile = require('@williamzujkowski/oklch-terminal-themes/index.json') as OklchIndexFile;

/** All WCAG-AAA entries keyed by slug (preserving upstream order). */
export const oklchAaaEntries: OklchIndexEntry[] = indexFile.themes.filter(t =>
  t.tags.includes('wcag-aaa'),
);

export const oklchAaaIndex = new Map<string, OklchIndexEntry>(
  oklchAaaEntries.map(e => [e.slug, e]),
);

/** Subset of WCAG-AAA themes that also pass `ansi-legible` (used for random rotation). */
export const oklchRotationSlugs: string[] = oklchAaaEntries
  .filter(t => t.tags.includes('ansi-legible'))
  .map(t => t.slug);

export const oklchAllSlugs: string[] = oklchAaaEntries.map(t => t.slug);

const themeCache = new Map<string, Theme>();

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

function blendHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return toHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

function channelLum(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channelLum(r) + 0.7152 * channelLum(g) + 0.0722 * channelLum(b);
}

export function contrastRatio(fg: string, bg: string): number {
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Ensure a comment color clears WCAG AA (>= 4.6:1) against the background. */
function ensureCommentContrast(brightBlack: string, bg: string, fg: string): string {
  if (contrastRatio(brightBlack, bg) >= 4.5) return brightBlack;
  // Interpolate from background toward foreground until >= 4.6:1.
  let lo = 0.25;
  let hi = 1.0;
  let best = fg;
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) / 2;
    const candidate = blendHex(bg, fg, mid);
    if (contrastRatio(candidate, bg) >= 4.6) {
      best = candidate;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

/** Convert an upstream OKLCH theme JSON payload into svg-terminal's Theme shape. */
export function toTerminalTheme(raw: OklchThemeJson): Theme {
  const c = raw.colors;
  const bg = c.background.hex;
  const fg = c.foreground.hex;

  const promptCandidates = [c.green.hex, c.cyan.hex, raw.accent?.hex, fg].filter(
    (v): v is string => typeof v === 'string' && v.startsWith('#'),
  );
  const prompt = promptCandidates.find(col => contrastRatio(col, bg) >= 4.5) ?? fg;
  const comment = ensureCommentContrast(c.brightBlack.hex, bg, fg);
  const titleBarBackground = blendHex(bg, raw.isDark ? '#ffffff' : '#000000', 0.06);
  const orange = blendHex(c.red.hex, c.yellow.hex, 0.5);

  const colors: ThemeColors = {
    text: fg,
    comment,
    background: bg,
    titleBarBackground,
    titleBarText: fg,
    prompt,
    cursor: c.cursor.hex,
    red: c.red.hex,
    green: c.green.hex,
    yellow: c.yellow.hex,
    blue: c.blue.hex,
    magenta: c.purple.hex,
    cyan: c.cyan.hex,
    white: c.white.hex,
    orange,
    purple: c.purple.hex,
    pink: c.brightPurple.hex,
    brightRed: c.brightRed.hex,
    brightGreen: c.brightGreen.hex,
    brightYellow: c.brightYellow.hex,
    brightBlue: c.brightBlue.hex,
    brightMagenta: c.brightPurple.hex,
    brightCyan: c.brightCyan.hex,
    brightWhite: c.brightWhite.hex,
    brightBlack: c.brightBlack.hex,
  };

  return {
    name: raw.slug,
    colors,
    buttons: {
      close: '#ff5f56',
      minimize: '#ffbd2e',
      maximize: '#27c93f',
    },
  };
}

/** Load and cache a WCAG-AAA theme from @williamzujkowski/oklch-terminal-themes. */
export function loadOklchTheme(slug: string): Theme | undefined {
  const cached = themeCache.get(slug);
  if (cached) return cached;
  if (!oklchAaaIndex.has(slug)) return undefined;
  const raw = require(`@williamzujkowski/oklch-terminal-themes/themes/${slug}.json`) as OklchThemeJson;
  const converted = toTerminalTheme(raw);
  themeCache.set(slug, converted);
  return converted;
}

/** Get metadata (isDark, tags, display name) for a WCAG-AAA theme slug. */
export function getOklchThemeMeta(slug: string): OklchIndexEntry | undefined {
  return oklchAaaIndex.get(slug);
}
