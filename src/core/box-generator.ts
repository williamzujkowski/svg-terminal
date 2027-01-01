/**
 * ASCII Box Generator — creates formatted boxes for terminal output.
 *
 * Supports multiple styles: double, rounded, single, heavy, dashed.
 */

import type { BoxChars, BoxConfig, BoxStyle } from '../types.js';
import { stripMarkup } from './markup-parser.js';

/** Border + padding overhead: 2 border chars + 2 padding spaces. */
const BOX_OVERHEAD = 4;

/** Character sets for each box style. */
export const BOX_STYLES: Record<BoxStyle, BoxChars> = {
  double: {
    topLeft: '\u2554', topRight: '\u2557',
    bottomLeft: '\u255A', bottomRight: '\u255D',
    horizontal: '\u2550', vertical: '\u2551',
    separatorLeft: '\u2560', separatorRight: '\u2563',
  },
  rounded: {
    topLeft: '\u256D', topRight: '\u256E',
    bottomLeft: '\u2570', bottomRight: '\u256F',
    horizontal: '\u2500', vertical: '\u2502',
    separatorLeft: '\u251C', separatorRight: '\u2524',
  },
  single: {
    topLeft: '\u250C', topRight: '\u2510',
    bottomLeft: '\u2514', bottomRight: '\u2518',
    horizontal: '\u2500', vertical: '\u2502',
    separatorLeft: '\u251C', separatorRight: '\u2524',
  },
  heavy: {
    topLeft: '\u250F', topRight: '\u2513',
    bottomLeft: '\u2517', bottomRight: '\u251B',
    horizontal: '\u2501', vertical: '\u2503',
    separatorLeft: '\u2523', separatorRight: '\u252B',
  },
  dashed: {
    topLeft: '\u250C', topRight: '\u2510',
    bottomLeft: '\u2514', bottomRight: '\u2518',
    horizontal: '\u2504', vertical: '\u2506',
    separatorLeft: '\u251C', separatorRight: '\u2524',
  },
};

/**
 * Check whether a Unicode codepoint is zero-width (variation selectors, ZWJ,
 * combining diacritical marks).
 */
function isZeroWidthCodePoint(code: number): boolean {
  return (
    (code >= 0x0300 && code <= 0x036F) || // Combining Diacritical Marks
    code === 0x200D ||                    // Zero-Width Joiner
    (code >= 0xFE00 && code <= 0xFE0F)    // Variation Selectors
  );
}

/**
 * Check whether a BMP codepoint has Unicode Emoji_Presentation=Yes (renders
 * double-wide without needing VS16). Text-presentation symbols like ★, ♥, ✓,
 * ✗, ⚠, ●, ⚔ render single-wide in monospace fonts and are intentionally
 * excluded here so box right borders stay aligned.
 */
function isBmpEmojiPresentation(code: number): boolean {
  return (
    (code >= 0x231A && code <= 0x231B) ||
    (code >= 0x23E9 && code <= 0x23EC) ||
    code === 0x23F0 ||
    code === 0x23F3 ||
    (code >= 0x25FD && code <= 0x25FE) ||
    (code >= 0x2614 && code <= 0x2615) ||
    (code >= 0x2648 && code <= 0x2653) ||
    code === 0x267F ||
    code === 0x2693 ||
    code === 0x26A1 ||
    (code >= 0x26AA && code <= 0x26AB) ||
    (code >= 0x26BD && code <= 0x26BE) ||
    (code >= 0x26C4 && code <= 0x26C5) ||
    code === 0x26CE ||
    code === 0x26D4 ||
    code === 0x26EA ||
    (code >= 0x26F2 && code <= 0x26F3) ||
    code === 0x26F5 ||
    code === 0x26FA ||
    code === 0x26FD ||
    code === 0x2705 ||
    (code >= 0x270A && code <= 0x270B) ||
    code === 0x2728 ||
    code === 0x274C ||
    code === 0x274E ||
    (code >= 0x2753 && code <= 0x2755) ||
    code === 0x2757 ||
    (code >= 0x2795 && code <= 0x2797) ||
    code === 0x27B0 ||
    code === 0x27BF ||
    (code >= 0x2B1B && code <= 0x2B1C) ||
    code === 0x2B50 ||
    code === 0x2B55
  );
}

/**
 * Check whether a Unicode codepoint occupies two monospace cells.
 */
function isWideCodePoint(code: number): boolean {
  return (
    (code >= 0x1F1E6 && code <= 0x1F1FF) || // Regional indicators / flags
    (code >= 0x1F300 && code <= 0x1FAFF) || // Supplementary pictographs & emoji
    (code >= 0x2E80 && code <= 0x9FFF) ||   // CJK Radicals / Ideographs
    (code >= 0xAC00 && code <= 0xD7AF) ||   // Hangul Syllables
    (code >= 0xF900 && code <= 0xFAFF) ||   // CJK Compatibility Ideographs
    (code >= 0xFE10 && code <= 0xFE6F) ||   // Vertical / Small Forms
    (code >= 0xFF00 && code <= 0xFF60) ||   // Fullwidth Forms
    isBmpEmojiPresentation(code)
  );
}

/**
 * Calculate display width of a string, accounting for wide emoji, zero-width
 * combining/variation-selector codepoints, and markup.
 * Strips both ANSI escape codes and [[markup]] tags before measuring.
 */
export function getDisplayWidth(str: string): number {
  if (!str) return 0;
  // Strip [[markup]] tags first, then ANSI escapes
  // eslint-disable-next-line no-control-regex
  const cleaned = stripMarkup(str).replace(/\x1b\[[0-9;]*m/g, '');
  let width = 0;

  for (const char of cleaned) {
    const code = char.codePointAt(0) ?? 0;
    if (isZeroWidthCodePoint(code)) {
      continue;
    } else if (isWideCodePoint(code)) {
      width += 2;
    } else {
      width += 1;
    }
  }
  return width;
}

/** Pad a string to a target display width. */
export function padToWidth(str: string, targetWidth: number, padChar = ' '): string {
  const padding = Math.max(0, targetWidth - getDisplayWidth(str));
  return str + padChar.repeat(padding);
}

/** Closing tag for a given opening [[markup]] tag. */
function closingTagFor(openTag: string): string {
  if (openTag.startsWith('[[fg:')) return '[[/fg]]';
  if (openTag.startsWith('[[bg:')) return '[[/bg]]';
  if (openTag === '[[bold]]') return '[[/bold]]';
  if (openTag === '[[dim]]') return '[[/dim]]';
  return '';
}

/** Close currently open markup tags in LIFO order. */
function closeAllTags(stack: string[]): string {
  let out = '';
  for (let i = stack.length - 1; i >= 0; i--) {
    out += closingTagFor(stack[i]!);
  }
  return out;
}

/** Reopen tags from a stack in FIFO order. */
function reopenTags(stack: string[]): string {
  return stack.join('');
}

/** Tokenize text into [[markup]] tags and single visible codepoints (zero ReDoS). */
function tokenizeMarkup(str: string): Array<{ isTag: boolean; value: string }> {
  const tokens: Array<{ isTag: boolean; value: string }> = [];
  let pos = 0;
  while (pos < str.length) {
    const open = str.indexOf('[[', pos);
    if (open === -1) {
      for (const ch of str.slice(pos)) tokens.push({ isTag: false, value: ch });
      break;
    }
    if (open > pos) {
      for (const ch of str.slice(pos, open)) tokens.push({ isTag: false, value: ch });
    }
    if (str[open + 2] === '[') {
      tokens.push({ isTag: false, value: '[' });
      pos = open + 1;
      continue;
    }
    const close = str.indexOf(']]', open);
    if (close === -1) {
      for (const ch of str.slice(open)) tokens.push({ isTag: false, value: ch });
      break;
    }
    tokens.push({ isTag: true, value: str.slice(open, close + 2) });
    pos = close + 2;
  }
  return tokens;
}

/** Update an open-tag stack for a single [[tag]] token. */
function updateTagStack(stack: string[], tag: string): void {
  if (tag.startsWith('[[/')) {
    if (stack.length > 0) stack.pop();
  } else {
    stack.push(tag);
  }
}

/** Truncate a string to a maximum display width with ellipsis, preserving [[markup]]. */
export function truncateToWidth(str: string, maxWidth: number): string {
  if (getDisplayWidth(str) <= maxWidth) return str;
  if (maxWidth <= 3) return '...'.slice(0, Math.max(0, maxWidth));

  const tokens = tokenizeMarkup(str);
  const stack: string[] = [];
  let width = 0;
  let result = '';

  for (const tok of tokens) {
    if (tok.isTag) {
      updateTagStack(stack, tok.value);
      result += tok.value;
      continue;
    }
    const charWidth = getDisplayWidth(tok.value);
    if (width + charWidth + 3 > maxWidth) {
      return result + closeAllTags(stack) + '...';
    }
    result += tok.value;
    width += charWidth;
  }
  return result + closeAllTags(stack);
}

/**
 * Break a single word that exceeds maxWidth into character-level chunks.
 * Markup-aware: preserves open/close tags across chunk boundaries.
 */
function breakLongWord(word: string, maxWidth: number): string[] {
  const chunks: string[] = [];
  const stack: string[] = [];
  let chunk = '';
  let chunkWidth = 0;

  for (const tok of tokenizeMarkup(word)) {
    if (tok.isTag) {
      updateTagStack(stack, tok.value);
      chunk += tok.value;
      continue;
    }
    const charWidth = getDisplayWidth(tok.value);
    if (chunkWidth + charWidth > maxWidth && chunkWidth > 0) {
      chunks.push(chunk + closeAllTags(stack));
      chunk = reopenTags(stack) + tok.value;
      chunkWidth = charWidth;
    } else {
      chunk += tok.value;
      chunkWidth += charWidth;
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks;
}

/**
 * Wrap text to fit within a max width, breaking at word boundaries.
 * Markup-aware: keeps [[style]] tags balanced across wrapped lines so
 * continuation lines retain color/weight styling.
 * Falls back to character-level breaking for words exceeding maxWidth.
 * Indent is prepended to continuation lines (not the first line).
 */
export function wrapText(text: string, maxWidth: number, indent = ''): string[] {
  if (!text || getDisplayWidth(text) <= maxWidth) return [text || ''];

  const words = text.split(/\s+/);
  const lines: string[] = [];
  const openTags: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if (!word) continue;
    const wordWidth = getDisplayWidth(word);
    const wordTagsBefore = [...openTags];

    // Update openTags snapshot after consuming this word's tags
    const wordTokens = tokenizeMarkup(word);
    const tagsAfterWord = [...openTags];
    for (const tok of wordTokens) {
      if (tok.isTag) updateTagStack(tagsAfterWord, tok.value);
    }

    // Handle words longer than maxWidth — break character-by-character
    if (wordWidth > maxWidth) {
      if (currentLine !== '') {
        lines.push(currentLine + closeAllTags(wordTagsBefore));
        currentLine = '';
      }
      const prefixedWord = reopenTags(wordTagsBefore) + word;
      const avail = lines.length > 0 ? Math.max(1, maxWidth - getDisplayWidth(indent)) : maxWidth;
      const chunks = breakLongWord(prefixedWord, avail);
      for (const chunk of chunks) {
        if (lines.length === 0 && currentLine === '') {
          currentLine = chunk;
        } else {
          if (currentLine !== '') lines.push(currentLine);
          currentLine = indent + chunk;
        }
      }
      openTags.length = 0;
      openTags.push(...tagsAfterWord);
      continue;
    }

    const lineWidth = getDisplayWidth(currentLine);

    if (currentLine === '') {
      currentLine = (lines.length > 0 ? indent + reopenTags(wordTagsBefore) : '') + word;
    } else if (lineWidth + 1 + wordWidth <= maxWidth) {
      currentLine += ' ' + word;
    } else {
      lines.push(currentLine + closeAllTags(wordTagsBefore));
      currentLine = indent + reopenTags(wordTagsBefore) + word;
    }
    openTags.length = 0;
    openTags.push(...tagsAfterWord);
  }
  if (currentLine) lines.push(currentLine + closeAllTags(openTags));
  return lines;
}

/** Create an ASCII box with automatic padding and alignment. */
export function createBox(config: BoxConfig): string {
  const {
    style = 'double',
    width = 56,
    lines = [],
    separatorAfter = [],
    truncate = true,
    wrap = false,
  } = config;

  const chars = BOX_STYLES[style];
  const innerWidth = width - BOX_OVERHEAD;
  const result: string[] = [];

  // Top border
  result.push(chars.topLeft + chars.horizontal.repeat(width - 2) + chars.topRight);

  // Content lines — optionally wrap or truncate
  const expanded: { content: string; separateAfter: boolean }[] = [];
  lines.forEach((line, index) => {
    const isSep = separatorAfter?.includes(index) ?? false;
    if (wrap && getDisplayWidth(line) > innerWidth) {
      const wrapped = wrapText(line, innerWidth);
      wrapped.forEach((wl, wi) => {
        expanded.push({ content: wl, separateAfter: wi === wrapped.length - 1 && isSep });
      });
    } else {
      let content = line;
      if (truncate && getDisplayWidth(content) > innerWidth) {
        content = truncateToWidth(content, innerWidth);
      }
      expanded.push({ content, separateAfter: isSep });
    }
  });

  for (const { content, separateAfter } of expanded) {
    const padded = padToWidth(content, innerWidth);
    result.push(chars.vertical + ' ' + padded + ' ' + chars.vertical);
    if (separateAfter) {
      result.push(chars.separatorLeft + chars.horizontal.repeat(width - 2) + chars.separatorRight);
    }
  }

  // Bottom border
  result.push(chars.bottomLeft + chars.horizontal.repeat(width - 2) + chars.bottomRight);

  return result.join('\n');
}

/** Convenience: create a double-line box. */
export function createDoubleBox(lines: string[], width = 56, separatorAfter?: number[]): string {
  return createBox({ style: 'double', width, lines, separatorAfter });
}

/** Convenience: create a rounded box. */
export function createRoundedBox(lines: string[], width = 48, separatorAfter?: number[]): string {
  return createBox({ style: 'rounded', width, lines, separatorAfter });
}

/** Create a titled box with a header section separated from content. */
export function createTitledBox(opts: {
  title: string;
  subtitle?: string;
  content: string[];
  width?: number;
  style?: BoxStyle;
}): string {
  const { title, subtitle, content = [], width = 56, style = 'double' } = opts;
  const lines = ['', title];
  if (subtitle) lines.push(subtitle);
  const separatorIndex = lines.length - 1;
  lines.push(...content);
  return createBox({ style, width, lines, separatorAfter: [separatorIndex] });
}

/** Configuration for auto-sizing boxes. */
export interface AutoBoxConfig {
  lines: string[];
  style?: BoxStyle;
  minWidth?: number;
  maxWidth?: number;
  separatorAfter?: number[];
}

/** Create a box that auto-sizes to fit its content. */
export function createAutoBox(config: AutoBoxConfig): string {
  const { lines, style = 'double', minWidth = 0, maxWidth = 120, separatorAfter } = config;

  // Find the longest line's display width
  let longestLine = 0;
  for (const line of lines) {
    const w = getDisplayWidth(line);
    if (w > longestLine) longestLine = w;
  }

  // Calculate box width: content width + borders/padding
  let boxWidth = longestLine + BOX_OVERHEAD;
  boxWidth = Math.max(boxWidth, minWidth);

  // If content exceeds maxWidth, wrap it
  if (boxWidth > maxWidth) {
    return createBox({ style, width: maxWidth, lines, separatorAfter, wrap: true });
  }

  return createBox({ style, width: boxWidth, lines, separatorAfter });
}
