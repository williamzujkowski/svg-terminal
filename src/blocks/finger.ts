/**
 * finger block — faux user metadata in classic finger(1) layout.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';

const fingerSchema = z.object({
  user: z.string().optional(),
  shell: z.string().optional(),
  directory: z.string().optional(),
  lastLogin: z.string().optional(),
  mail: z.number().int().min(0).optional(),
  plan: z.array(z.string()).optional(),
  command: z.string().optional(),
}).strict();

export const fingerBlock: Block = {
  name: 'finger',
  description: 'Faux finger(1) user info card',
  configSchema: fingerSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const user = (config['user'] as string) ?? 'dev';
    const command = (config['command'] as string) ?? `finger ${user}`;
    const shell = (config['shell'] as string) ?? '/bin/bash (and vim, and screaming)';
    const directory = (config['directory'] as string) ?? `/home/${user}`;
    const lastLogin = (config['lastLogin'] as string) ?? '2 minutes ago, from keyboard';
    const mail = (config['mail'] as number) ?? 842;
    const plan = (config['plan'] as string[]) ?? [
      'too many tabs open',
      'coffee dependency: critical',
      'debugger of broken dreams',
    ];

    const mailLine = mail === 0
      ? `[[fg:green]]0[[/fg]] [[dim]](inbox zero)[[/dim]]`
      : `[[fg:red]]${mail}[[/fg]] [[dim]](unread since 2019)[[/dim]]`;

    return {
      command,
      lines: [
        `[[dim]]Login:      [[/dim]]${user}`,
        `[[dim]]Directory:  [[/dim]]${directory}`,
        `[[dim]]Shell:      [[/dim]]${shell}`,
        `[[dim]]Last login: [[/dim]]${lastLogin}`,
        `[[dim]]New mail:   [[/dim]]${mailLine}`,
        '',
        '[[dim]]Plan:[[/dim]]',
        ...plan.map(p => `  • ${p}`),
      ],
    };
  },
};
