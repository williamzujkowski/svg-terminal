/**
 * Profile block — developer/user profile info card.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';

const profileConfigSchema = z.object({
  name: z.string().optional(),
  github: z.string().optional(),
  web: z.string().optional(),
  focus: z.string().optional(),
  motto: z.string().optional(),
  width: z.number().int().min(12).max(200).optional(),
  command: z.string().optional(),
}).strict();

/** Profile info card block. */
export const profileBlock: Block = {
  name: 'profile',
  description: 'Display a developer profile info card',
  configSchema: profileConfigSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const name = (config['name'] as string) ?? 'Developer';
    const github = config['github'] as string | undefined;
    const web = config['web'] as string | undefined;
    const focus = config['focus'] as string | undefined;
    const motto = config['motto'] as string | undefined;
    const width = resolveBoxWidth(config['width'] as number | undefined, context);

    const details: string[] = [];
    if (github) details.push(`[[dim]]GitHub: [[/dim]] ${github}`);
    if (web) details.push(`[[dim]]Web:    [[/dim]] [[dim]]${web}[[/dim]]`);
    if (focus) details.push(`[[dim]]Focus:  [[/dim]] ${focus}`);
    if (motto) details.push(`[[dim]]Motto:  [[/dim]] "${motto}"`);

    const lines: string[] = [
      '',
      `[[bold]][[fg:cyan]]👤 ${name.toUpperCase()}[[/fg]][[/bold]]`,
      ...(details.length > 0 ? ['', ...details] : []),
      '',
    ];

    const box = createBox({
      style: 'rounded',
      width,
      lines,
      separatorAfter: details.length > 0 ? [1] : undefined,
      wrap: true,
    });
    return {
      command: (config['command'] as string) ?? 'cat /etc/profile',
      lines: box.split('\n'),
      typing: 'medium',
      pause: 'medium',
    };
  },
};
