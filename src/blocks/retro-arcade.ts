/**
 * retro-arcade block — 8-bit arcade cabinet screen with animated Pac-Man corridor.
 * Multi-frame animation featuring Pac-Man chomping along a pellet corridor while chasing ghosts.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';

const retroArcadeSchema = z.object({
  command: z.string().optional(),
  score: z.number().int().min(0).optional(),
  highScore: z.number().int().min(0).optional(),
  stage: z.number().int().min(1).optional(),
  fps: z.number().int().min(1).max(10).optional(),
}).strict();

export const retroArcadeBlock: Block = {
  name: 'retro-arcade',
  description: 'Classic 8-bit arcade screen with animated Pac-Man corridor',
  configSchema: retroArcadeSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? 'arcade --game pacman';
    const score = (config['score'] as number) ?? 14200;
    const highScore = (config['highScore'] as number) ?? 99990;
    const stage = (config['stage'] as number) ?? 3;
    const fps = (config['fps'] as number) ?? 4;

    const padScore = (n: number) => String(n).padStart(6, '0');
    const header = ` [[bold]]1UP[[/bold]]   ${padScore(score)}       [[bold]][[fg:red]]HIGH SCORE[[/fg]][[/bold]]   ${padScore(highScore)}       [[bold]]STAGE[[/bold]] ${String(stage).padStart(2, '0')}`;

    const pel = '[[dim]]·[[/dim]]';
    const pwr = '[[bold]][[fg:yellow]]●[[/fg]][[/bold]]';
    const w = (s: string) => `[[fg:blue]]${s}[[/fg]]`;

    // 4-frame animation of Pac-Man chomping right along a 54-char inner corridor.
    const corridorRows = [
      ` ${w('╔══════════════════════════════════════════════════════╗')}`,
      ` ${w('║')} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel}  ${w('║')}`,
      ` ${w('║')} ${pel} ${w('╔══════╗')} ${pel} ${w('╔══════════════╗')} ${pel} ${w('╔══════════╗')} ${pel} ${w('╔══╗')}${pel} ${w('║')}`,
    ];

    const bottomCorridor = [
      ` ${w('║')} ${pel} ${w('╚══════╝')} ${pel} ${w('╚══════════════╝')} ${pel} ${w('╚══════════╝')} ${pel} ${w('╚══╝')}${pel} ${w('║')}`,
      ` ${w('╚══════════════════════════════════════════════════════╝')}`,
      ` LIVES: [[fg:yellow]]ᗧ ᗧ ᗧ[[/fg]]         BONUS: [🍒] [🍓]        CREDIT 01`,
    ];

    const actionRows = [
      ` ${w('║')}   [[fg:yellow]]ᗧ[[/fg]] ${pel} ${pel} ${pel} ${pel} ${pel} (${pwr}) ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} [[fg:red]]ᗣ[[/fg]]  [[fg:cyan]]ᗣ[[/fg]]                 ${w('║')}`,
      ` ${w('║')}   [[fg:yellow]]O[[/fg]] ${pel} ${pel} ${pel} ${pel} ${pel} (${pwr}) ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} [[fg:red]]ᗣ[[/fg]]  [[fg:cyan]]ᗣ[[/fg]]                 ${w('║')}`,
      ` ${w('║')}     [[fg:yellow]]ᗧ[[/fg]] ${pel} ${pel} ${pel} ${pel} (${pwr}) ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} [[fg:red]]ᗣ[[/fg]]  [[fg:cyan]]ᗣ[[/fg]]                 ${w('║')}`,
      ` ${w('║')}     [[fg:yellow]]O[[/fg]] ${pel} ${pel} ${pel} ${pel} (${pwr}) ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} ${pel} [[fg:red]]ᗣ[[/fg]]  [[fg:cyan]]ᗣ[[/fg]]                 ${w('║')}`,
    ];

    const frames: string[][] = actionRows.map(action => [
      header,
      ...corridorRows,
      action,
      ...bottomCorridor,
    ]);

    return {
      command,
      lines: frames[0]!,
      animation: { frames, fps },
    };
  },
};
