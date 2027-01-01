/**
 * Dad joke block — displays a Q&A joke in a fancy box.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';

interface Joke {
  q: string;
  a: string;
  category?: string;
}

const jokeSchema = z.object({
  q: z.string(),
  a: z.string(),
  category: z.string().optional(),
}).strict();

const dadJokeSchema = z.object({
  jokes: z.array(jokeSchema).min(1).optional(),
  width: z.number().int().min(12).max(200).optional(),
  command: z.string().optional(),
}).strict();

/** Dad joke block. */
export const dadJokeBlock: Block = {
  name: 'dad-joke',
  description: 'Display a dad joke in a fancy ASCII box',
  configSchema: dadJokeSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? './dad-joke --random --format=fancy';
    const jokes = (config['jokes'] as Joke[]) ?? [
      { q: 'Why do programmers prefer dark mode?', a: 'Because light attracts bugs!', category: 'classic' },
    ];
    const width = resolveBoxWidth(config['width'] as number | undefined, context);

    // Rotate based on UTC day of year for CI determinism across timezones.
    const startOfYearUtc = Date.UTC(context.now.getUTCFullYear(), 0, 0);
    const dayOfYear = Math.floor((context.now.getTime() - startOfYearUtc) / 86400000);
    const joke = jokes[dayOfYear % jokes.length] ?? jokes[0];
    if (!joke) {
      return { command, lines: ['No jokes configured!'] };
    }

    const category = (joke.category ?? 'classic').toUpperCase();
    const dateStr = context.now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

    const lines: string[] = [
      '',
      `[[bold]][[fg:yellow]]DAD JOKE OF THE DAY[[/fg]][[/bold]] [[dim]]· ${dateStr} · ${category}[[/dim]]`,
      '',
      `[[bold]]Q:[[/bold]] ${joke.q}`,
      `[[bold]][[fg:cyan]]A:[[/fg]][[/bold]] ${joke.a}`,
      '',
    ];

    const box = createBox({
      style: 'double',
      width,
      lines,
      separatorAfter: [1],
      wrap: true,
    });
    return {
      command,
      lines: box.split('\n'),
      typing: 'slow',
      pause: 'long',
    };
  },
};
