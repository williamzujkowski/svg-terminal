/**
 * rm-rf block — dramatic fake `rm -rf /` with self-aware commentary.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { padToWidth } from '../core/box-generator.js';

const rmRfSchema = z.object({
  command: z.string().optional(),
}).strict();

export const rmRfBlock: Block = {
  name: 'rm-rf',
  description: 'Fake `rm -rf /` with dramatic narration',
  configSchema: rmRfSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? 'sudo rm -rf / --no-preserve-root';
    const col = 26;
    const row = (path: string, ok: boolean, note = '') => {
      const label = padToWidth(`  [[dim]]removed[[/dim]] ${path}`, col);
      const mark = ok ? '[[fg:green]]✓[[/fg]]' : '[[fg:red]]✗[[/fg]]';
      return `${label}  ${mark}${note ? `  [[dim]](${note})[[/dim]]` : ''}`;
    };

    return {
      command,
      lines: [
        '[[fg:red]]rm: [[bold]]WARNING:[[/bold]] recursively removing root filesystem[[/fg]]',
        '',
        row('/etc', true),
        row('/usr/bin', true),
        row('/home', true, 'you are still reading this how'),
        row('/var/log', true),
        row('[[fg:yellow]]/dev/sanity[[/fg]]', false, 'no such file'),
        '',
        '[[bold]][[fg:red]]System integrity: 0%[[/fg]][[/bold]]',
        '[[dim]]  Hint: update your résumé before the next standup.[[/dim]]',
      ],
      pause: 'long',
    };
  },
};
