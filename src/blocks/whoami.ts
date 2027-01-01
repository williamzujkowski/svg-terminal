/**
 * whoami block — returns username + existential bullets.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { wrapText } from '../core/box-generator.js';
import { getMaxColumns } from '../core/defaults.js';

const whoamiSchema = z.object({
  user: z.string().optional(),
  /** UID, GID, and group memberships for the default 1-line `id` style. */
  uid: z.number().int().nonnegative().optional(),
  gid: z.number().int().nonnegative().optional(),
  groups: z.array(z.string()).optional(),
  /** Opt into the previous existential-bullets render (multi-line). */
  verbose: z.boolean().optional(),
  /** Override the bullets shown in verbose mode. */
  bullets: z.array(z.string()).optional(),
  command: z.string().optional(),
}).strict();

export const whoamiBlock: Block = {
  name: 'whoami',
  description: 'Real `id` style (default) or existential bullets via `verbose: true`',
  configSchema: whoamiSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const user = (config['user'] as string) ?? 'dev';
    const verbose = (config['verbose'] as boolean) ?? false;
    const command = (config['command'] as string) ?? (verbose ? 'whoami' : 'id');

    // Default rendering: terse 1-line `uid=N(name) gid=N(name) groups=...`
    // — standard Linux `id` output. Easy to tell apart from finger/last-login/who
    // at gallery-thumbnail size. Set `verbose: true` for existential bullets.
    if (!verbose) {
      const uid = (config['uid'] as number) ?? 1000;
      const gid = (config['gid'] as number) ?? 1000;
      const groups = (config['groups'] as string[]) ?? [`${gid}(${user})`, '100(users)', '27(sudo)', '999(docker)'];
      const fullLine = `uid=${uid}([[fg:green]]${user}[[/fg]]) gid=${gid}(${user}) groups=${groups.join(',')}`;
      const maxCols = getMaxColumns(
        context.config.window.width,
        context.config.text.fontSize,
        context.config.text.padding,
      );
      const styled = `[[dim]]uid=[[/dim]]${uid}([[fg:green]]${user}[[/fg]]) [[dim]]gid=[[/dim]]${gid}(${user}) [[dim]]groups=[[/dim]]${groups.join(',')}`;
      return {
        command,
        lines: fullLine.length > maxCols - 2 ? wrapText(styled, Math.max(16, maxCols - 2)) : [styled],
      };
    }

    const bullets = (config['bullets'] as string[]) ?? [
      'a developer?            [[fg:green]]sort of[[/fg]]',
      'a debugger?             [[fg:green]]always[[/fg]]',
      'awake?                  [[fg:yellow]]debatable[[/fg]]',
      'productive?             [[fg:red]]ask after coffee[[/fg]]',
    ];
    return {
      command,
      lines: [
        user,
        '',
        '[[dim]]but who are you really?[[/dim]]',
        ...bullets.map(b => `  • ${b}`),
      ],
    };
  },
};
