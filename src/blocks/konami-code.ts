/**
 * konami-code block — classic ↑ ↑ ↓ ↓ ← → ← → B A cheat code sequence.
 * Honors 1980s Konami gaming lore with interactive badges and 30-lives unlock.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createDoubleBox, getDisplayWidth, wrapText } from '../core/box-generator.js';
import { getMaxColumns, resolveBoxWidth } from '../core/defaults.js';

const konamiCodeSchema = z.object({
  command: z.string().optional(),
  reward: z.string().optional(),
  status: z.string().optional(),
  weapon: z.string().optional(),
  lives: z.number().int().min(1).max(99).optional(),
  badgeColor: z.string().optional(),
}).strict();

export const konamiCodeBlock: Block = {
  name: 'konami-code',
  description: 'Classic Konami cheat code (↑ ↑ ↓ ↓ ← → ← → B A) sequence',
  configSchema: konamiCodeSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? './inject-cheat.sh';
    const lives = (config['lives'] as number) ?? 30;
    const reward = (config['reward'] as string) ?? `${lives} LIVES GRANTED // GOD MODE: ACTIVE`;
    const status = (config['status'] as string) ?? 'UNTOUCHABLE';
    const weapon = (config['weapon'] as string) ?? 'SPREAD GUN';
    const badgeColor = (config['badgeColor'] as string) ?? 'green';

    const maxCols = getMaxColumns(
      context.config.window.width,
      context.config.text.fontSize,
      context.config.text.padding,
    );
    const defaultWidth = resolveBoxWidth(undefined, context);
    const boxWidth = Math.min(Math.max(getDisplayWidth(`★ CHEAT CODE VERIFIED: ${reward} ★`) + 6, 40), defaultWidth);
    const indent = boxWidth + 2 <= maxCols ? '  ' : '';

    const keys = ['↑', '↑', '↓', '↓', '←', '→', '←', '→', 'B', 'A', 'START'];
    const keyBadges = keys
      .map(k => `[[bold]][[fg:${badgeColor}]][${k}][[/fg]][[/bold]]`)
      .join(' ');
    const badgeLines = wrapText(keyBadges, Math.max(20, maxCols - 4)).map(l => `${indent}${l}`);

    const hearts = '♥'.repeat(Math.min(lives, 30));
    const heartGroups = hearts.match(/.{1,10}/g)?.join(' ') ?? hearts;

    const banner = `★ CHEAT CODE VERIFIED: ${reward} ★`;
    const boxLines = createDoubleBox(
      [`[[bold]][[fg:${badgeColor}]]${banner}[[/fg]][[/bold]]`],
      boxWidth,
    ).split('\n').map(line => `${indent}${line}`);

    const statusLine = `[[dim]]STATUS:[[/dim]] [[bold]][[fg:cyan]][${status}][[/fg]][[/bold]]   [[dim]]WEAPON:[[/dim]] [[bold]][[fg:yellow]][${weapon}][[/fg]][[/bold]]   [[dim]]AMMO:[[/dim]] [[fg:magenta]][ ∞ ][[/fg]]`;
    const statusLines = getDisplayWidth(statusLine) + indent.length > maxCols
      ? [
          `${indent}[[dim]]STATUS:[[/dim]] [[bold]][[fg:cyan]][${status}][[/fg]][[/bold]]  [[dim]]AMMO:[[/dim]] [[fg:magenta]][ ∞ ][[/fg]]`,
          `${indent}[[dim]]WEAPON:[[/dim]] [[bold]][[fg:yellow]][${weapon}][[/fg]][[/bold]]`,
        ]
      : [`${indent}${statusLine}`];

    const lines = [
      '',
      ...badgeLines,
      '',
      ...boxLines,
      '',
      ...statusLines,
      `${indent}[[dim]]LIVES:[[/dim]]  [[fg:red]]${heartGroups}[[/fg]] (${lives}/${lives})`,
      '',
    ];

    return {
      command,
      lines,
    };
  },
};
