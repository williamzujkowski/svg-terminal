/**
 * last-login block — `last` output with awkward timestamps.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getDisplayWidth, padToWidth } from '../core/box-generator.js';

interface LoginEntry {
  user?: string;
  tty?: string;
  when: string;
  note?: string;
}

const loginEntrySchema = z.object({
  user: z.string().optional(),
  tty: z.string().optional(),
  when: z.string(),
  note: z.string().optional(),
}).strict();

const lastLoginSchema = z.object({
  user: z.string().optional(),
  entries: z.array(loginEntrySchema).optional(),
  command: z.string().optional(),
}).strict();

export const lastLoginBlock: Block = {
  name: 'last-login',
  description: '`last` output with embarrassing timestamps and parentheticals',
  configSchema: lastLoginSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const user = (config['user'] as string) ?? 'dev';
    const entries = (config['entries'] as LoginEntry[]) ?? [
      { tty: 'pts/0', when: 'Tue  03:47 - still logged in', note: 'debugging sleep.c' },
      { tty: 'pts/1', when: 'Mon  23:12 - 23:13  (00:01)', note: 'oops wrong button' },
      { tty: 'pts/0', when: 'Mon  14:33 - 14:34  (00:01)', note: 'left slack open' },
      { tty: 'pts/0', when: 'Fri  09:00 - still logged in', note: 'actually working?' },
    ];
    const command = (config['command'] as string) ?? `last -n ${entries.length}`;

    const userWidth = Math.max(8, ...entries.map(e => getDisplayWidth(e.user ?? user)));
    const ttyWidth = Math.max(5, ...entries.map(e => getDisplayWidth(e.tty ?? 'pts/0')));
    const lines = entries.map(e => {
      const u = `[[bold]][[fg:cyan]]${padToWidth(e.user ?? user, userWidth)}[[/fg]][[/bold]]`;
      const tty = `[[dim]]${padToWidth(e.tty ?? 'pts/0', ttyWidth)}[[/dim]]`;
      const when = e.when.replace('still logged in', '[[fg:green]]still logged in[[/fg]]');
      const note = e.note ? `   [[dim]](${e.note})[[/dim]]` : '';
      return `${u}  ${tty}  ${when}${note}`;
    });

    return { command, lines };
  },
};
