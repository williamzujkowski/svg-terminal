/**
 * Fun Fact block — fetches a random useless fact from uselessfacts.jsph.pl.
 * Always SFW, no API key required.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox } from '../core/box-generator.js';
import { fetchJson } from '../core/http.js';
import { resolveBoxWidth } from '../core/defaults.js';
import { hashConfig } from '../core/cache.js';

const funFactSchema = z.object({
  language: z.string().optional(),
  fallback: z.string().optional(),
  width: z.number().int().min(12).max(200).optional(),
  command: z.string().optional(),
}).strict();

/** Useless Facts API response. */
interface FactResponse {
  id: string;
  text: string;
  source: string;
  source_url: string;
  language: string;
}

/** Fun fact block definition. */
export const funFactBlock: Block = {
  name: 'fun-fact',
  description: 'Display a random fun fact',
  configSchema: funFactSchema,
  cacheable: true,

  async render(context: BlockContext, config: Record<string, unknown>): Promise<BlockResult> {
    const width = resolveBoxWidth(config['width'] as number | undefined, context);
    const language = (config['language'] as string) ?? 'en';
    const fallback = (config['fallback'] as string)
      ?? 'Honey never spoils. Archaeologists have found 3000-year-old honey that was still edible.';
    const timeout = context.config.fetchTimeout;

    const url = `https://uselessfacts.jsph.pl/api/v2/facts/random?language=${encodeURIComponent(language)}`;
    const cacheKey = `fun-fact:${hashConfig(config)}`;
    const data = context.useCache
      ? await context.useCache(cacheKey, () => fetchJson<FactResponse>(url, timeout))
      : await fetchJson<FactResponse>(url, timeout);

    const factText = data?.text ?? fallback;
    const isFallback = !data?.text;

    const lines = [
      '',
      '[[bold]][[fg:yellow]]DID YOU KNOW?[[/fg]][[/bold]]',
      '',
      factText,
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
      command: (config['command'] as string) ?? 'curl -s uselessfacts.jsph.pl/api/v2/facts/random | jq .text',
      lines: box.split('\n'),
      typing: 'fast',
      pause: 'medium',
      fallback: isFallback,
    };
  },
};
