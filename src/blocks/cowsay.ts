/**
 * cowsay block — speech bubble + the iconic ASCII cow.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getDisplayWidth, padToWidth, wrapText } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';

const cowsaySchema = z.object({
  say: z.string().optional(),
  width: z.number().int().min(8).max(200).optional(),
  command: z.string().optional(),
}).strict();

function bubble(lines: string[], inner: number): string[] {
  if (lines.length === 0) return [];
  const out: string[] = [];
  out.push(` [[dim]]${'_'.repeat(inner + 2)}[[/dim]]`);
  if (lines.length === 1) {
    out.push(`[[dim]]<[[/dim]] ${padToWidth(lines[0]!, inner)} [[dim]]>[[/dim]]`);
  } else {
    for (let i = 0; i < lines.length; i++) {
      const left = i === 0 ? '/' : i === lines.length - 1 ? '\\' : '|';
      const right = i === 0 ? '\\' : i === lines.length - 1 ? '/' : '|';
      out.push(`[[dim]]${left}[[/dim]] ${padToWidth(lines[i]!, inner)} [[dim]]${right}[[/dim]]`);
    }
  }
  out.push(` [[dim]]${'-'.repeat(inner + 2)}[[/dim]]`);
  return out;
}

const COW = [
  '        \\   ^__^',
  '         \\  (oo)\\_______',
  '            (__)\\       )\\/\\',
  '                ||----w |',
  '                ||     ||',
];

export const cowsayBlock: Block = {
  name: 'cowsay',
  description: 'A cow says something. The cow is always right.',
  configSchema: cowsaySchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? 'cowsay';
    const rawSay = (config['say'] as string) ?? 'moo. I am a cow.';
    const say = rawSay.trim() ? rawSay : ' ';
    const defaultWidth = Math.min(40, Math.max(8, resolveBoxWidth(undefined, context) - 6));
    const width = Math.max(8, (config['width'] as number) ?? defaultWidth);
    const wrapped = say.split('\n').flatMap(p => (p.length === 0 ? [''] : wrapText(p, width)));
    const inner = Math.max(...wrapped.map(l => getDisplayWidth(l)), 1);
    return {
      command,
      lines: [...bubble(wrapped, inner), ...COW],
    };
  },
};
