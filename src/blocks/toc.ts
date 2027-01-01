/**
 * toc block — auto-generates a markdown anchor-link TOC from a list of section titles.
 * Each title becomes `  • Title  → #anchor` where the anchor is the github-flavored
 * lowercase-and-dashed slug.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getDisplayWidth, padToWidth } from '../core/box-generator.js';

const tocSchema = z.object({
  title: z.string().optional(),
  sections: z.array(z.string()).min(1).optional(),
  color: z.string().optional(),
  command: z.string().optional(),
}).strict();

/**
 * GitHub-flavored anchor slug: lower, strip non-anchor punctuation (Unicode-safe
 * so letters/numbers in other scripts survive), then replace each whitespace
 * char with a dash (GH does NOT collapse runs: "Foo & Bar" -> "foo--bar").
 */
function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

export const tocBlock: Block = {
  name: 'toc',
  description: 'Auto-generates a markdown anchor-link table of contents',
  configSchema: tocSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const title = (config['title'] as string) ?? 'Table of Contents';
    const color = (config['color'] as string) ?? 'cyan';
    const sections = (config['sections'] as string[]) ?? [
      'Introduction',
      'Getting Started',
      'Configuration',
      'Examples',
      'Contributing',
    ];
    const command = (config['command'] as string) ?? 'cat TOC.md';

    const labelWidth = Math.max(...sections.map(s => getDisplayWidth(s)));
    const lines: string[] = [`[[fg:${color}]][[bold]]${title}[[/bold]][[/fg]]`, ''];
    for (const s of sections) {
      const slug = slugify(s);
      const anchor = slug ? `  [[dim]]→ #${slug}[[/dim]]` : '';
      lines.push(`  [[fg:${color}]]•[[/fg]] ${padToWidth(s, labelWidth)}${anchor}`);
    }

    return {
      command,
      lines,
      typing: 'fast',
      pause: 'medium',
    };
  },
};
