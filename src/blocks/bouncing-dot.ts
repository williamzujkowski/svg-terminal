/**
 * bouncing-dot block — single glyph that ping-pongs left-right within a width.
 * Pure kinetic eye-candy; minimal logic to prove the v0.7 single-line animation
 * primitive still works for pure motion.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getDisplayWidth } from '../core/box-generator.js';

const bouncingDotSchema = z.object({
  width: z.number().int().min(8).max(80).optional(),
  glyph: z.string().min(1).max(2).optional(),
  color: z.string().optional(),
  fps: z.number().int().min(1).max(30).optional(),
  command: z.string().optional(),
}).strict();

export const bouncingDotBlock: Block = {
  name: 'bouncing-dot',
  description: 'A single glyph bouncing left ↔ right',
  configSchema: bouncingDotSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const width = (config['width'] as number) ?? 24;
    const glyph = (config['glyph'] as string) ?? '●';
    const color = (config['color'] as string) ?? 'magenta';
    const fps = (config['fps'] as number) ?? 8;
    const command = (config['command'] as string) ?? './bounce';

    const glyphWidth = Math.max(1, getDisplayWidth(glyph));
    const maxPos = Math.max(1, width - glyphWidth);

    // Ping-pong: positions 0..maxPos..0 — full out-and-back.
    const positions: number[] = [];
    for (let i = 0; i <= maxPos; i++) positions.push(i);
    for (let i = maxPos - 1; i > 0; i--) positions.push(i);

    const frames = positions.map(pos => {
      const left = pos > 0 ? `[[dim]]${'·'.repeat(pos)}[[/dim]]` : '';
      const rightCount = Math.max(0, width - pos - glyphWidth);
      const right = rightCount > 0 ? `[[dim]]${'·'.repeat(rightCount)}[[/dim]]` : '';
      return [`${left}[[fg:${color}]]${glyph}[[/fg]]${right}`];
    });

    return {
      command,
      lines: frames[0]!,
      animation: { frames, fps },
    };
  },
};
