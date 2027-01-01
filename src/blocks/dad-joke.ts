/**
 * Dad joke block — displays a Q&A joke in a fancy box.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createDoubleBox } from '../core/box-generator.js';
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
  jokes: z.array(jokeSchema).optional(),
  width: z.number().positive().optional(),
  command: z.string().optional(),
}).strict();

/** Dad joke block. */
export const dadJokeBlock: Block = {
  name: 'dad-joke',
  description: 'Display a dad joke in a fancy ASCII box',
  configSchema: dadJokeSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const jokes = (config['jokes'] as Joke[]) ?? [
      { q: 'Why do programmers prefer dark mode?', a: 'Because light attracts bugs!', category: 'classic' },
    ];
    const width = resolveBoxWidth(config['width'] as number | undefined, context);

    // Rotate based on day
    const dayOfYear = Math.floor(
      (context.now.getTime() - new Date(context.now.getFullYear(), 0, 0).getTime()) / 86400000,
    );
    const joke = jokes[dayOfYear % jokes.length] ?? jokes[0];
    if (!joke) {
      return { command: './dad-joke', lines: ['No jokes configured!'] };
    }

    const category = (joke.category ?? 'classic').toUpperCase();
    const dateStr = context.now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const lines: string[] = [
      '',
      `[[bold]][[fg:yellow]]DAD JOKE OF THE DAY[[/fg]][[/bold]] [[dim]]· ${dateStr} · ${category}[[/dim]]`,
      '',
      `[[bold]]Q:[[/bold]] ${joke.q}`,
      `[[bold]][[fg:cyan]]A:[[/fg]][[/bold]] ${joke.a}`,
      '',
    ];

    const box = createDoubleBox(lines, width, [1]);
    return {
      command: (config['command'] as string) ?? './dad-joke --random --format=fancy',
      lines: box.split('\n'),
      typing: 'slow',
      pause: 'long',
    };
  },
};
