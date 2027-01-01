/**
 * segfault block — fake core dump for low-level humor.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';

const segfaultSchema = z.object({
  program: z.string().optional(),
  command: z.string().optional(),
}).strict();

export const segfaultBlock: Block = {
  name: 'segfault',
  description: 'Fake segmentation fault with a corrupted backtrace',
  configSchema: segfaultSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const program = (config['program'] as string) ?? 'a.out';
    const command = (config['command'] as string) ?? `./${program}`;
    return {
      command,
      lines: [
        `[[bold]][[fg:red]]Segmentation fault (core dumped)[[/fg]][[/bold]]  [[dim]](${program})[[/dim]]`,
        '',
        '  [[dim]]fault address:[[/dim]]  [[fg:cyan]]0xDEADBEEF[[/fg]]',
        '  [[dim]]rip:[[/dim]]            [[fg:cyan]]0xCAFEBABE[[/fg]]',
        '  [[dim]]rsp:[[/dim]]            [[fg:red]]CORRUPTED[[/fg]]',
        '',
        '[[bold]][[fg:yellow]]backtrace:[[/fg]][[/bold]]',
        '  [[dim]]#0  0x4141414141 in[[/dim]] [[fg:cyan]]main[[/fg]] ()',
        '  [[dim]]#1  0x4242424242 in[[/dim]] [[fg:cyan]]definitely_not_a_bug[[/fg]] ()',
        '  [[dim]]#2  0x???        in[[/dim]] [[fg:red]]<corrupted>[[/fg]]',
        '',
        '[[dim]]  Tip: It is always a null pointer.[[/dim]]',
      ],
    };
  },
};
