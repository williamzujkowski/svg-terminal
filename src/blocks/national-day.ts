/**
 * National day block — displays today's national/fun day.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';

interface DayEntry {
  name: string;
  desc: string;
  emoji: string;
}

const dayEntrySchema = z.object({
  name: z.string(),
  desc: z.string(),
  emoji: z.string(),
}).strict();

const nationalDaySchema = z.object({
  days: z.array(dayEntrySchema).optional(),
  width: z.number().int().min(16).max(200).optional(),
  command: z.string().optional(),
}).strict();

/** National day display block. */
export const nationalDayBlock: Block = {
  name: 'national-day',
  description: 'Display a fun national day celebration',
  configSchema: nationalDaySchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const days = (config['days'] as DayEntry[]) ?? [];
    const width = resolveBoxWidth(config['width'] as number | undefined, context);
    const command = (config['command'] as string) ?? 'curl -s whatday.today/api | jq .today';

    // Pick day based on UTC day of year for CI determinism across timezones.
    const startOfYearUtc = Date.UTC(context.now.getUTCFullYear(), 0, 0);
    const dayOfYear = Math.floor((context.now.getTime() - startOfYearUtc) / 86400000);

    const day = days.length > 0
      ? days[dayOfYear % days.length]
      : { name: 'National Coding Day', desc: 'Write some code!', emoji: '💻' };

    if (!day) {
      return { command, lines: ['No days configured'] };
    }

    const lines = [
      '',
      `${day.emoji} Today is [[bold]][[fg:yellow]]${day.name}[[/fg]][[/bold]]`,
      `[[dim]]  "${day.desc}"[[/dim]]`,
      '',
    ];
    const box = createBox({
      style: 'rounded',
      width,
      lines,
      wrap: true,
    });

    return {
      command,
      lines: box.split('\n'),
      typing: 'medium',
      pause: 'medium',
    };
  },
};
