import { describe, it, expect } from 'vitest';
import { getTheme, listRotationThemes, listThemes, resolveTheme, themes } from '../index.js';
import { contrastRatio } from '../oklch-adapter.js';
import { mergeConfig } from '../../core/config.js';
import type { ThemeColors } from '../../types.js';

// Curated 20-theme WCAG-AAA showcase gallery sourced from
// @williamzujkowski/oklch-terminal-themes.
const SHOWCASE_THEMES = [
  'dracula', 'nord', 'tokyonight', 'catppuccin-mocha', 'catppuccin-macchiato',
  'gruvbox-dark-hard', 'modus-vivendi', 'oxocarbon', 'rose-pine', 'everforest-dark-hard',
  'kanagawa-wave', 'flexoki-dark', 'monokai-pro', 'solarized-dark-higher-contrast',
  'cyberpunk', 'synthwave', 'amber-crt-retro', 'green-phosphor-crt',
  'github-light-default', 'dayfox',
] as const;

const HEX = /^#[0-9a-fA-F]{6}$/;
const SLOTS: (keyof ThemeColors)[] = [
  'text', 'comment', 'background', 'titleBarBackground', 'titleBarText', 'prompt', 'cursor',
  'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white', 'orange', 'purple', 'pink',
  'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite', 'brightBlack',
];

describe('OKLCH WCAG-AAA theme registry (@williamzujkowski/oklch-terminal-themes)', () => {
  it('exposes a large catalog of strictly WCAG-AAA themes via listThemes() and Proxy', () => {
    const all = listThemes();
    expect(all.length).toBeGreaterThanOrEqual(800);
    expect('dracula' in themes).toBe(true);
    expect(themes['dracula']?.name).toBe('dracula');
    expect(Object.keys(themes).length).toBe(all.length);
  });

  it('excludes non-WCAG-AAA themes (e.g. c64, gameboy, pipboy)', () => {
    expect(getTheme('c64')).toBeUndefined();
    expect(getTheme('gameboy')).toBeUndefined();
    expect(getTheme('pipboy')).toBeUndefined();
    expect(() => resolveTheme('c64')).toThrow(/WCAG-AAA/);
  });

  it('resolves "random" to an ansi-legible WCAG-AAA theme', () => {
    const rot = new Set(listRotationThemes());
    expect(rot.size).toBeGreaterThanOrEqual(500);
    const picked = resolveTheme('random');
    expect(rot.has(picked.name)).toBe(true);
    expect(contrastRatio(picked.colors.text, picked.colors.background)).toBeGreaterThanOrEqual(7);
  });

  for (const name of SHOWCASE_THEMES) {
    describe(name, () => {
      const theme = getTheme(name);

      it('is registered with all 25 color slots as valid hex', () => {
        expect(theme).toBeDefined();
        for (const slot of SLOTS) {
          expect(theme!.colors[slot], `${name}.${slot}`).toMatch(HEX);
        }
        for (const btn of ['close', 'minimize', 'maximize'] as const) {
          expect(theme!.buttons[btn]).toMatch(HEX);
        }
      });

      it('body text clears WCAG AAA (>= 7:1) on the background', () => {
        const c = theme!.colors;
        expect(contrastRatio(c.text, c.background)).toBeGreaterThanOrEqual(7);
      });

      it('prompt, comment, and title-bar text clear WCAG AA (>= 4.5:1)', () => {
        const c = theme!.colors;
        expect(contrastRatio(c.prompt, c.background), 'prompt').toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(c.comment, c.background), 'comment').toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(c.titleBarText, c.titleBarBackground), 'titlebar').toBeGreaterThanOrEqual(4.5);
      });
    });
  }

  it('sampled themes across the entire WCAG-AAA catalog clear contrast floors', () => {
    const all = listThemes();
    const step = Math.max(1, Math.floor(all.length / 40));
    for (let i = 0; i < all.length; i += step) {
      const t = getTheme(all[i]!)!;
      expect(contrastRatio(t.colors.text, t.colors.background), t.name).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(t.colors.prompt, t.colors.background), `${t.name} prompt`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.colors.comment, t.colors.background), `${t.name} comment`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.colors.titleBarText, t.colors.titleBarBackground), `${t.name} titlebar`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('non-CRT themes default scanlines OFF and CRT themes default vignette ON', () => {
    const modern = mergeConfig({ theme: 'modus-vivendi', blocks: [{ block: 'vim-exit' }] });
    expect(modern.effects.scanlines).toBe(false);
    const overridden = mergeConfig({ theme: 'modus-vivendi', blocks: [{ block: 'vim-exit' }], effects: { scanlines: true } });
    expect(overridden.effects.scanlines).toBe(true);

    for (const name of ['amber-crt-retro', 'green-phosphor-crt', 'cyberpunk']) {
      const cfg = mergeConfig({ theme: name, blocks: [{ block: 'vim-exit' }] });
      expect(cfg.effects.vignette, name).toBe(true);
    }
  });
});
