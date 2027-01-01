/**
 * matrix-rain block — single-frame ASCII Matrix screen.
 * The typing/scroll animation already provides cascade-in; no per-frame work needed.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getMaxColumns } from '../core/defaults.js';

const matrixRainSchema = z.object({
  rows: z.number().int().min(1).max(40).optional(),
  cols: z.number().int().min(1).max(200).optional(),
  message: z.string().optional(),
  command: z.string().optional(),
}).strict();

// Half-width katakana so every glyph occupies exactly 1 monospace cell.
const KATAKANA = 'ｦｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ';
const DIGITS = '0123456789';
const SYMBOLS = '*+-=<>:;(){}/\\|';
const POOL = (KATAKANA + DIGITS + SYMBOLS).split('');

/** Deterministic PRNG seeded by date so output is stable per day. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const matrixRainBlock: Block = {
  name: 'matrix-rain',
  description: 'Single-frame Matrix rain screen with ACCESS GRANTED footer',
  configSchema: matrixRainSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? './neo.sh';
    const rows = (config['rows'] as number) ?? 6;
    const maxCols = getMaxColumns(
      context.config.window.width,
      context.config.text.fontSize,
      context.config.text.padding,
    );
    const defaultCols = Math.min(56, Math.max(16, maxCols - 2));
    const cols = (config['cols'] as number) ?? defaultCols;
    const message = (config['message'] as string) ?? 'access granted.';

    const dayOfYear = Math.floor(context.now.getTime() / 86400000);
    const rand = mulberry32(dayOfYear);

    // Column depths give a subtle cascading rain feel with dim/normal/bold runs.
    const colHead: number[] = Array.from({ length: cols }, () => Math.floor(rand() * (rows + 2)));

    const lines: string[] = [];
    type RainStyle = 'dim' | 'norm' | 'bold';
    for (let r = 0; r < rows; r++) {
      let row = '';
      let activeTag: RainStyle | null = null;
      const closeTag = (t: RainStyle | null) => (t === 'dim' ? '[[/dim]]' : t === 'bold' ? '[[/bold]]' : '');
      for (let c = 0; c < cols; c++) {
        const ch = POOL[Math.floor(rand() * POOL.length)] ?? ' ';
        const head = colHead[c] ?? 0;
        const nextTag: RainStyle = r === head ? 'bold' : r > head ? 'dim' : 'norm';
        if (nextTag !== activeTag) {
          row += closeTag(activeTag);
          if (nextTag === 'dim') row += '[[dim]]';
          else if (nextTag === 'bold') row += '[[bold]]';
          activeTag = nextTag;
        }
        row += ch;
      }
      row += closeTag(activeTag);
      lines.push(`[[fg:green]]${row}[[/fg]]`);
    }
    lines.push('');
    lines.push(`[[fg:green]][[bold]]> ${message}[[/bold]][[/fg]]`);

    return { command, lines, color: 'green' };
  },
};
