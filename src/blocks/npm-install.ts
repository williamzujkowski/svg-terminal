/**
 * npm-install block — web dev humor about dependency hell.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';

const npmInstallSchema = z.object({
  package: z.string().optional(),
  command: z.string().optional(),
}).strict();

/** npm install joke block. */
export const npmInstallBlock: Block = {
  name: 'npm-install',
  description: 'Display a humorous npm install dependency tree',
  configSchema: npmInstallSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const pkg = (config['package'] as string) ?? 'left-pad';
    const d = (s: string) => `[[dim]]${s}[[/dim]]`;
    const p = (name: string, ver = '1.0.0') => `[[fg:cyan]]${name}[[/fg]]${d(`@${ver}`)}`;

    const sizeNote = pkg === 'left-pad'
      ? 'Package size: [[bold]]2.3 MB[[/bold]] for a function that pads strings'
      : `Package size: [[bold]]2.3 MB[[/bold]] for ${pkg}`;

    const lines = [
      'added [[bold]]847[[/bold]] packages in 42.0s',
      '',
      '[[bold]]Dependencies resolved:[[/bold]]',
      `${d('└── ')}${p(pkg)}`,
      `${d('    ├── ')}${p('is-string')}`,
      `${d('    │   └── ')}${p('is-object')}`,
      `${d('    │       └── ')}${p('is-thing')}`,
      `${d('    │           └── ')}${p('is-anything')}`,
      `${d('    │               └── ')}${p('universe', '∞')}`,
      `${d('    └── ')}${p('string-utils')}`,
      `${d('        └── ... 842 more packages')}`,
      '',
      '[[fg:yellow]]⚠ 3 vulnerabilities (1 moderate, [[/fg]][[bold]][[fg:red]]2 high[[/fg]][[/bold]][[fg:yellow]])[[/fg]]',
      '[[dim]]  Run `npm audit fix` to fix them[[/dim]]',
      '',
      sizeNote,
      'Worth it? [[fg:red]]Absolutely not.[[/fg]] Did we do it anyway? [[fg:green]]Yes.[[/fg]]',
    ];

    return {
      command: (config['command'] as string) ?? `npm install ${pkg}`,
      lines,
      typing: 'medium',
      pause: 'long',
    };
  },
};
