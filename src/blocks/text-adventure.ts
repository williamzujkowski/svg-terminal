/**
 * text-adventure block — classic 1980s text adventure (Zork / Infocom) format.
 * Features inverse status line, room description, interactive prompt, and compass exits.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getDisplayWidth, padToWidth, wrapText } from '../core/box-generator.js';
import { getMaxColumns } from '../core/defaults.js';

const interactionSchema = z.object({
  prompt: z.string(),
  response: z.string(),
}).strict();

const textAdventureSchema = z.object({
  command: z.string().optional(),
  location: z.string().optional(),
  description: z.string().optional(),
  score: z.number().int().min(0).optional(),
  maxScore: z.number().int().min(1).optional(),
  moves: z.number().int().min(0).optional(),
  interactions: z.array(interactionSchema).optional(),
  exits: z.string().optional(),
}).strict();

export const textAdventureBlock: Block = {
  name: 'text-adventure',
  description: 'Classic 1980s text adventure game (Zork / Infocom style)',
  configSchema: textAdventureSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? 'zork';
    const location = (config['location'] as string) ?? 'West of House';
    const description = (config['description'] as string)
      ?? 'You are standing in an open field west of a white house, with a boarded front door. There is a small mailbox here.';
    const score = (config['score'] as number) ?? 10;
    const maxScore = (config['maxScore'] as number) ?? 100;
    const moves = (config['moves'] as number) ?? 4;
    const exits = (config['exits'] as string) ?? 'NORTH | EAST | SOUTHWEST';

    const interactions = (config['interactions'] as z.infer<typeof interactionSchema>[]) ?? [
      {
        prompt: 'open small mailbox',
        response: 'Opening the small mailbox reveals a leaflet.',
      },
      {
        prompt: 'read leaflet',
        response: '"WELCOME TO ZORK! A game of adventure, danger, and low cunning."',
      },
    ];

    const maxCols = getMaxColumns(
      context.config.window.width,
      context.config.text.fontSize,
      context.config.text.padding,
    );
    const barWidth = Math.min(72, Math.max(28, maxCols - 2));
    const innerWidth = barWidth - 2;
    const statsStr = `Score: ${score}/${maxScore}  Moves: ${moves}`;
    const statsWidth = getDisplayWidth(statsStr);

    let headerText: string;
    if (getDisplayWidth(location) + 2 + statsWidth <= innerWidth) {
      headerText = `${padToWidth(location, innerWidth - statsWidth)}${statsStr}`;
    } else {
      headerText = `${location}`;
    }
    const divider = '─'.repeat(barWidth);

    const scriptLines: string[] = [];
    for (const item of interactions) {
      for (const pl of wrapText(item.prompt, Math.max(12, innerWidth - 2))) {
        scriptLines.push(` > [[bold]][[fg:yellow]]${pl}[[/fg]][[/bold]]`);
      }
      for (const rl of wrapText(item.response, Math.max(12, innerWidth))) {
        scriptLines.push(` ${rl}`);
      }
      scriptLines.push('');
    }

    const lines = [
      ` [[bold]][[fg:cyan]]${headerText}[[/fg]][[/bold]]`,
      ...(getDisplayWidth(location) + 2 + statsWidth > innerWidth
        ? [` [[dim]]${statsStr}[[/dim]]`]
        : []),
      `[[dim]]${divider}[[/dim]]`,
      ...wrapText(description, Math.max(12, innerWidth)).map(l => ` ${l}`),
      '',
      ...scriptLines,
      ...wrapText(`[ EXITS: ${exits} ]`, Math.max(12, innerWidth)).map(
        l => ` [[bold]][[fg:cyan]]${l}[[/fg]][[/bold]]`,
      ),
    ];

    return {
      command,
      lines,
    };
  },
};
