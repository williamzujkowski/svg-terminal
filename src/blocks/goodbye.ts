/**
 * Goodbye block — farewell message.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';

const goodbyeSchema = z.object({
  lines: z.array(z.string()).optional(),
  width: z.number().int().min(12).max(200).optional(),
  command: z.string().optional(),
}).strict();

/** Goodbye farewell block. */
export const goodbyeBlock: Block = {
  name: 'goodbye',
  description: 'Display a farewell message',
  configSchema: goodbyeSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const customLines = config['lines'] as string[] | undefined;
    const lines = customLines ?? [
      '',
      '[[bold]][[fg:cyan]]Thanks for visiting![[/fg]][[/bold]]',
      '',
      '[[dim]]May your:[[/dim]]',
      '  • Code compile without warnings',
      '  • Tests pass on first try',
      '  • Bugs be easily reproducible',
      '  • Coffee stay hot',
      '  • Git conflicts be minimal',
      '',
      '[[dim]]See you in the commits![[/dim]]',
      '',
    ];
    const width = resolveBoxWidth(config['width'] as number | undefined, context);

    const box = createBox({
      style: 'double',
      width,
      lines,
      separatorAfter: customLines ? undefined : [1],
      wrap: true,
    });
    return {
      command: (config['command'] as string) ?? 'cat /etc/goodbye.txt',
      lines: box.split('\n'),
      typing: 'medium',
      pause: 'long',
    };
  },
};
