/**
 * vim-exit block — the eternal "how do I quit vim?" meme.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getMaxColumns } from '../core/defaults.js';

const vimExitSchema = z.object({
  command: z.string().optional(),
}).strict();

function centerSplash(text: string, width: number): string {
  const inner = Math.max(text.length, width - 1);
  const left = Math.max(0, Math.floor((inner - text.length) / 2));
  return `${' '.repeat(left)}${text}`;
}

export const vimExitBlock: Block = {
  name: 'vim-exit',
  description: 'The classic "how do I exit vim?" message',
  configSchema: vimExitSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? 'vim';
    const maxCols = getMaxColumns(
      context.config.window.width,
      context.config.text.fontSize,
      context.config.text.padding,
    );
    const width = Math.min(48, Math.max(24, maxCols - 2));
    const tilde = '[[fg:blue]]~[[/fg]]';

    return {
      command,
      lines: [
        `${tilde}[[bold]]${centerSplash('VIM - Vi IMproved', width)}[[/bold]]`,
        tilde,
        `${tilde}[[dim]]${centerSplash('version 9.1.0', width)}[[/dim]]`,
        `${tilde}[[dim]]${centerSplash('by Bram Moolenaar et al.', width)}[[/dim]]`,
        tilde,
        '[[bold]][[fg:yellow]]How do you exit this thing?[[/fg]][[/bold]]',
        '',
        '  [[dim]]type[[/dim]]  [[bold]][[fg:cyan]]:q[[/fg]][[/bold]]   to quit',
        '  [[dim]]type[[/dim]]  [[bold]][[fg:cyan]]:q![[/fg]][[/bold]]  to force-quit without saving',
        '  [[dim]]type[[/dim]]  [[bold]][[fg:cyan]]:wq[[/fg]][[/bold]]  to save and quit',
        '',
        '[[dim]]  (you were never in insert mode anyway)[[/dim]]',
      ],
      pause: 'medium',
    };
  },
};
