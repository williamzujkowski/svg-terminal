/**
 * ascii-clock block — HH:MM:SS clock with pulsing colon separators.
 * Time is baked at generation; the animation just pulses the colons so the
 * output feels alive without the timestamp drifting against context.now.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';

const asciiClockSchema = z.object({
  format: z.enum(['12h', '24h']).optional(),
  color: z.string().optional(),
  label: z.string().optional(),
  command: z.string().optional(),
}).strict();

export const asciiClockBlock: Block = {
  name: 'ascii-clock',
  description: 'HH:MM:SS clock with pulsing colon separators',
  configSchema: asciiClockSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const format = (config['format'] as '12h' | '24h') ?? '24h';
    const color = (config['color'] as string) ?? 'cyan';
    const label = (config['label'] as string) ?? '';
    const command = (config['command'] as string) ?? (format === '12h' ? 'date "+%I:%M:%S %p"' : 'date +%H:%M:%S');

    const h24 = context.now.getHours();
    const m = String(context.now.getMinutes()).padStart(2, '0');
    const s = String(context.now.getSeconds()).padStart(2, '0');
    let hh: string;
    let suffix = '';
    if (format === '12h') {
      const h12 = h24 % 12 || 12;
      hh = String(h12).padStart(2, '0');
      suffix = h24 >= 12 ? ' PM' : ' AM';
    } else {
      hh = String(h24).padStart(2, '0');
    }

    const labelPart = label ? `[[dim]]${label}[[/dim]]  ` : '';
    const sepOn = `[[bold]][[fg:${color}]]:[[/fg]][[/bold]]`;
    const sepOff = `[[dim]]:[[/dim]]`;
    const boldPart = (v: string) => `[[bold]][[fg:${color}]]${v}[[/fg]][[/bold]]`;
    // Two frames: bright colon vs dim colon. Cycles ~1 Hz.
    const frameWithColons = [`${labelPart}${boldPart(hh)}${sepOn}${boldPart(m)}${sepOn}${boldPart(s)}${suffix ? `[[fg:${color}]]${suffix}[[/fg]]` : ''}`];
    const frameWithDim = [`${labelPart}${boldPart(hh)}${sepOff}${boldPart(m)}${sepOff}${boldPart(s)}${suffix ? `[[fg:${color}]]${suffix}[[/fg]]` : ''}`];

    return {
      command,
      lines: frameWithColons,
      animation: { frames: [frameWithColons, frameWithDim], fps: 1 },
    };
  },
};
