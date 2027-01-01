/**
 * Blog post block — show latest blog post title.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';

const blogPostSchema = z.object({
  title: z.string().optional(),
  url: z.string().optional(),
  width: z.number().int().min(12).max(200).optional(),
  command: z.string().optional(),
}).strict();

/** Blog post display block. */
export const blogPostBlock: Block = {
  name: 'blog-post',
  description: 'Display a blog post title in a box',
  configSchema: blogPostSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const title = (config['title'] as string) ?? 'My Latest Post';
    const url = (config['url'] as string) ?? '';
    const width = resolveBoxWidth(config['width'] as number | undefined, context);

    const lines: string[] = ['', '[[bold]][[fg:cyan]]📝 LATEST FROM THE BLOG[[/fg]][[/bold]]', '', `[[bold]]${title}[[/bold]]`];
    if (url) lines.push('', `[[dim]]🔗 ${url}[[/dim]]`);
    lines.push('');

    const box = createBox({
      style: 'rounded',
      width,
      lines,
      separatorAfter: [1],
      wrap: true,
    });
    return {
      command: (config['command'] as string) ?? 'curl -s blog/feed.xml | grep -m1 title',
      lines: box.split('\n'),
      typing: 'slow',
      pause: 'medium',
    };
  },
};
