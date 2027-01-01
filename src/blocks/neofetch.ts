/**
 * Neofetch block — system info display in terminal style.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getDisplayWidth } from '../core/box-generator.js';

const neofetchConfigSchema = z.object({
  username: z.string().optional(),
  hostname: z.string().optional(),
  title: z.string().optional(),
  os: z.string().optional(),
  shell: z.string().optional(),
  uptime: z.string().optional(),
  role: z.string().optional(),
  location: z.string().optional(),
  languages: z.string().optional(),
  editor: z.string().optional(),
  command: z.string().optional(),
}).strict();

/** Neofetch-style system info block. */
export const neofetchBlock: Block = {
  name: 'neofetch',
  description: 'Display system-info style output like neofetch',
  configSchema: neofetchConfigSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const username = (config['username'] as string) ?? 'user';
    const hostname = (config['hostname'] as string) ?? 'terminal';
    const title = (config['title'] as string) ?? `${username}@${hostname}`;
    const os = (config['os'] as string) ?? 'TerminalOS v1.0';
    const shell = (config['shell'] as string) ?? 'bash 5.2';
    const uptime = (config['uptime'] as string) ?? 'a long time';
    const role = (config['role'] as string) ?? 'Developer';
    const location = (config['location'] as string) ?? 'localhost';
    const languages = (config['languages'] as string) ?? 'TypeScript, Python, Go';
    const editor = (config['editor'] as string) ?? 'neovim';
    const separator = '\u2500'.repeat(getDisplayWidth(title));

    const command = (config['command'] as string) ?? `neofetch --ascii_distro ${hostname}`;

    const key = (label: string, pad: string) => `[[bold]][[fg:cyan]]${label}[[/fg]][[/bold]]:${pad}`;
    const lines = [
      `[[bold]][[fg:cyan]]${title}[[/fg]][[/bold]]`,
      `[[dim]]${separator}[[/dim]]`,
      `${key('OS', '        ')}${os}`,
      `${key('Shell', '     ')}${shell}`,
      `${key('Uptime', '    ')}${uptime}`,
      `${key('Role', '      ')}${role}`,
      `${key('Location', '  ')}${location}`,
      `${key('Languages', ' ')}${languages}`,
      `${key('Editor', '    ')}${editor}`,
      '',
      // Color palette row
      '[[fg:red]]\u25CF[[/fg]] [[fg:green]]\u25CF[[/fg]] [[fg:yellow]]\u25CF[[/fg]] [[fg:blue]]\u25CF[[/fg]] [[fg:magenta]]\u25CF[[/fg]] [[fg:cyan]]\u25CF[[/fg]] [[fg:white]]\u25CF[[/fg]] [[fg:orange]]\u25CF[[/fg]]',
    ];

    // pinWidth is a no-op here because every line carries [[fg:cyan]] color
    // markup (parseMarkup → multiple tspans, where textLength on the outer
    // <text> would scale the spacing weirdly). Left off; documented as an
    // available opt-in for custom blocks emitting plain-ASCII output.
    return { command, lines };
  },
};
