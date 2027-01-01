import { describe, it, expect } from 'vitest';
import {
  parseMarkup,
  stripMarkup,
  hasMarkup,
  resolveColor,
  buildColorMap,
} from '../markup-parser.js';
import { getTheme } from '../../themes/index.js';

const dracula = getTheme('dracula')!;

const colorMap = buildColorMap(dracula.colors);
const fallback = dracula.colors.text;

// ============================================================================
// resolveColor
// ============================================================================

describe('resolveColor', () => {
  it('resolves named colors from the map', () => {
    expect(resolveColor('red', colorMap, fallback)).toBe(dracula.colors.red);
    expect(resolveColor('cyan', colorMap, fallback)).toBe(dracula.colors.cyan);
  });

  it('is case-insensitive for named colors', () => {
    expect(resolveColor('RED', colorMap, fallback)).toBe(dracula.colors.red);
    expect(resolveColor('Green', colorMap, fallback)).toBe(dracula.colors.green);
  });

  it('returns valid hex colors as-is', () => {
    expect(resolveColor('#ff5555', colorMap, fallback)).toBe('#ff5555');
    expect(resolveColor('#ABC', colorMap, fallback)).toBe('#ABC');
    expect(resolveColor('#aabbcc', colorMap, fallback)).toBe('#aabbcc');
  });

  it('returns fallback for invalid hex colors', () => {
    expect(resolveColor('#xyz', colorMap, fallback)).toBe(fallback);
    expect(resolveColor('#12', colorMap, fallback)).toBe(fallback);
    expect(resolveColor('#1234567', colorMap, fallback)).toBe(fallback);
  });

  it('returns fallback for unknown color names', () => {
    expect(resolveColor('nonexistent', colorMap, fallback)).toBe(fallback);
  });

  it('treats inherited object keys as unknown colors', () => {
    expect(resolveColor('constructor', colorMap, fallback)).toBe(fallback);
    expect(resolveColor('__proto__', colorMap, fallback)).toBe(fallback);
  });
});

// ============================================================================
// stripMarkup
// ============================================================================

describe('stripMarkup', () => {
  it('returns empty string for empty input', () => {
    expect(stripMarkup('')).toBe('');
  });

  it('strips fg tags', () => {
    expect(stripMarkup('[[fg:red]]hello[[/fg]]')).toBe('hello');
  });

  it('strips nested tags', () => {
    expect(stripMarkup('[[bold]][[fg:red]]hi[[/fg]][[/bold]]')).toBe('hi');
  });

  it('preserves plain text', () => {
    expect(stripMarkup('no markup here')).toBe('no markup here');
  });

  it('preserves literal [ preceding a markup tag (triple bracket)', () => {
    expect(stripMarkup('[[[fg:green]]██[[/fg]]]')).toBe('[██]');
  });

  it('completes in <2s on a 50K-char hostile string (#114 round-3 ReDoS guard)', () => {
    // CodeQL js/polynomial-redos: prior unbounded `/\[\[[^\]]+\]\]/`
    // backtracked for ~10 seconds on `[[ × 50000`. The {1,256} cap makes
    // the worst case linear in input length — measured ~135ms locally.
    // Budget is 2000ms not ~500ms (#123): the op is ~150ms idle but CPU
    // contention on a shared CI runner can stretch it 3–4×, and a real
    // ReDoS regression blows up to MULTIPLE SECONDS, so a 2s ceiling still
    // catches the regression while tolerating contention. (Was a flaky 500ms.)
    const hostile = '[['.repeat(50_000);
    const start = performance.now();
    const result = stripMarkup(hostile);
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(2000);
    // No `]]` to close anything, so nothing is stripped — output ≈ input.
    expect(result).toBe(hostile);
  });
});

// ============================================================================
// hasMarkup
// ============================================================================

describe('hasMarkup', () => {
  it('returns true for text with markup', () => {
    expect(hasMarkup('[[fg:red]]hello[[/fg]]')).toBe(true);
  });

  it('returns false for plain text', () => {
    expect(hasMarkup('plain text')).toBe(false);
  });

  it('returns false for non-string input', () => {
    expect(hasMarkup(null as unknown as string)).toBe(false);
  });
});

// ============================================================================
// parseMarkup
// ============================================================================

describe('parseMarkup', () => {
  it('returns plain span for text without markup', () => {
    const spans = parseMarkup('hello', colorMap, fallback);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.text).toBe('hello');
    expect(spans[0]!.fg).toBeNull();
  });

  it('returns empty span for empty input', () => {
    const spans = parseMarkup('', colorMap, fallback);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.text).toBe('');
  });

  it('parses fg color tags', () => {
    const spans = parseMarkup('[[fg:red]]hello[[/fg]]', colorMap, fallback);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.text).toBe('hello');
    expect(spans[0]!.fg).toBe(dracula.colors.red);
  });

  it('parses bold tags', () => {
    const spans = parseMarkup('[[bold]]strong[[/bold]]', colorMap, fallback);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.text).toBe('strong');
    expect(spans[0]!.bold).toBe(true);
  });

  it('parses dim tags', () => {
    const spans = parseMarkup('[[dim]]faded[[/dim]]', colorMap, fallback);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.text).toBe('faded');
    expect(spans[0]!.dim).toBe(true);
  });

  it('handles nested tags', () => {
    const spans = parseMarkup('[[bold]][[fg:red]]hello[[/fg]][[/bold]]', colorMap, fallback);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.text).toBe('hello');
    expect(spans[0]!.bold).toBe(true);
    expect(spans[0]!.fg).toBe(dracula.colors.red);
  });

  it('handles mixed plain and styled text', () => {
    const spans = parseMarkup('hello [[fg:red]]world[[/fg]]!', colorMap, fallback);
    expect(spans.length).toBeGreaterThanOrEqual(2);
    const texts = spans.map(s => s.text).join('');
    expect(texts).toBe('hello world!');
  });

  it('handles unclosed tags gracefully', () => {
    const spans = parseMarkup('text [[fg:red', colorMap, fallback);
    // Should not crash, treat unclosed tag as plain text
    const texts = spans.map(s => s.text).join('');
    expect(texts).toContain('text');
    expect(texts).toContain('[[fg:red');
  });

  it('handles mismatched closing tags gracefully', () => {
    // Opening fg:red, closing with /bold — should not crash
    const spans = parseMarkup('[[fg:red]]hello[[/bold]]', colorMap, fallback);
    const texts = spans.map(s => s.text).join('');
    expect(texts).toBe('hello');
  });

  it('merges adjacent spans with same style', () => {
    const spans = parseMarkup('[[fg:red]]hello [[/fg]][[fg:red]]world[[/fg]]', colorMap, fallback);
    // The two red spans could be merged
    const texts = spans.map(s => s.text).join('');
    expect(texts).toBe('hello world');
  });

  it('handles triple bracket [[[ as literal [ followed by markup tag', () => {
    const spans = parseMarkup('CPU[[[fg:green]]██[[/fg]]]', colorMap, fallback);
    expect(spans.map(s => s.text).join('')).toBe('CPU[██]');
    expect(spans[0]!.text).toBe('CPU[');
    expect(spans[0]!.fg).toBeNull();
    expect(spans[1]!.text).toBe('██');
    expect(spans[1]!.fg).toBe(dracula.colors.green);
    expect(spans[2]!.text).toBe(']');
    expect(spans[2]!.fg).toBeNull();
  });
});
