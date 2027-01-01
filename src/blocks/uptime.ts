/**
 * uptime block — ridiculous fake uptime with parenthetical commentary.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getMaxColumns } from '../core/defaults.js';

const uptimeSchema = z.object({
  days: z.number().int().min(0).optional(),
  users: z.number().int().min(0).optional(),
  load: z.tuple([z.number().min(0), z.number().min(0), z.number().min(0)]).optional(),
  lastIncident: z.string().optional(),
  command: z.string().optional(),
}).strict();

export const uptimeBlock: Block = {
  name: 'uptime',
  description: 'Fake uptime with absurd numbers and SRE commentary',
  configSchema: uptimeSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const days = (config['days'] as number) ?? 632;
    const users = (config['users'] as number) ?? 1;
    const load = (config['load'] as [number, number, number]) ?? [0.42, 0.37, 0.31];
    const lastIncident = (config['lastIncident'] as string) ?? 'that one incident';
    const command = (config['command'] as string) ?? 'uptime';

    const time = context.now.toLocaleTimeString('en-GB', { hour12: false, timeZone: 'UTC' });
    const dayLabel = days === 1 ? 'day' : 'days';
    const userLabel = users === 1 ? 'user' : 'users';
    const loadStr = load.map(n => n.toFixed(2)).join(', ');

    const maxCols = getMaxColumns(
      context.config.window.width,
      context.config.text.fontSize,
      context.config.text.padding,
    );
    const fullLine = ` ${time}  up ${days} ${dayLabel},  3:14,  ${users} ${userLabel},  load average: ${loadStr}`;
    const uptimeLines = fullLine.length > maxCols - 2
      ? [
          ` [[dim]]${time}[[/dim]]  up [[fg:cyan]]${days} ${dayLabel}[[/fg]],  3:14,  ${users} ${userLabel}`,
          ` [[dim]]load average:[[/dim]] ${loadStr}`,
        ]
      : [
          ` [[dim]]${time}[[/dim]]  up [[fg:cyan]]${days} ${dayLabel}[[/fg]],  3:14,  ${users} ${userLabel},  [[dim]]load average:[[/dim]] ${loadStr}`,
        ];

    return {
      command,
      lines: [
        ...uptimeLines,
        '',
        `[[dim]](last reboot: ${lastIncident} — don't touch it)[[/dim]]`,
        '',
        '[[dim]]System health:[[/dim]] [[bold]][[fg:green]]STABLE[[/fg]][[/bold]]',
      ],
    };
  },
};
