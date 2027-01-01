/**
 * MOTD (Message of the Day) block — welcome banner.
 * Optionally includes live weather data from wttr.in.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';
import { hashConfig } from '../core/cache.js';
import { fetchWeatherSummary } from './weather.js';

const motdConfigSchema = z.object({
  title: z.string().optional(),
  subtitle: z.string().optional(),
  width: z.number().int().min(12).max(200).optional(),
  command: z.string().optional(),
  lines: z.array(z.string()).optional(),
  weather: z.object({
    location: z.string().optional(),
    units: z.enum(['imperial', 'metric', 'both']).optional(),
  }).strict().optional(),
}).strict();

/** MOTD welcome banner block. */
export const motdBlock: Block = {
  name: 'motd',
  description: 'Display a welcome banner / message of the day',
  configSchema: motdConfigSchema,

  async render(context: BlockContext, config: Record<string, unknown>): Promise<BlockResult> {
    const title = (config['title'] as string) ?? 'DEV TERMINAL';
    const subtitle = (config['subtitle'] as string) ?? 'Powered by coffee & late-night debugging';
    const width = resolveBoxWidth(config['width'] as number | undefined, context);
    const timeout = context.config.fetchTimeout;

    const date = context.now;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const version = `v${year}.${month}`;

    const lines: string[] = [
      '',
      `[[bold]][[fg:cyan]]${title}[[/fg]][[/bold]] [[dim]]${version}[[/dim]]`,
      `[[dim]]${subtitle}[[/dim]]`,
    ];

    // Weather integration
    const weatherConfig = config['weather'] as Record<string, unknown> | undefined;
    let isFallback = false;
    let hasBody = false;
    if (weatherConfig) {
      const location = (weatherConfig['location'] as string) ?? '';
      const units = (weatherConfig['units'] as string) ?? 'both';
      if (location.trim()) {
        const cacheKey = `motd-weather:${hashConfig({ location, units })}`;
        const weatherLine = context.useCache
          ? await context.useCache(cacheKey, () => fetchWeatherSummary(location, units, timeout))
          : await fetchWeatherSummary(location, units, timeout);
        if (weatherLine) {
          lines.push(`[[fg:cyan]]${weatherLine}[[/fg]]`);
          hasBody = true;
        } else {
          isFallback = true;
        }
      }
    }

    lines.push('');

    // Optional extra lines
    const extra = config['lines'] as string[] | undefined;
    if (extra && extra.length > 0) {
      for (const line of extra) {
        lines.push(line);
      }
      lines.push('');
      hasBody = true;
    }

    const box = createBox({
      style: 'double',
      width,
      lines,
      separatorAfter: hasBody ? [2] : undefined,
      wrap: true,
    });
    return {
      command: (config['command'] as string) ?? 'cat /etc/motd',
      lines: box.split('\n'),
      typing: 'fast',
      pause: 'medium',
      fallback: isFallback,
    };
  },
};
