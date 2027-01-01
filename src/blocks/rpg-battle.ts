/**
 * rpg-battle block — classic 16-bit turn-based JRPG boss battle screen.
 * Features boss ASCII sprite, party HP/MP gauges, battle log, and action command menu.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox, getDisplayWidth, padToWidth } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';

const partyMemberSchema = z.object({
  name: z.string(),
  hp: z.number().int(),
  maxHp: z.number().int(),
  mp: z.number().int(),
  maxMp: z.number().int(),
  status: z.string().optional(),
}).strict();

const rpgBattleSchema = z.object({
  command: z.string().optional(),
  bossName: z.string().optional(),
  bossLevel: z.number().int().optional(),
  bossHp: z.number().int().optional(),
  bossMaxHp: z.number().int().optional(),
  party: z.array(partyMemberSchema).optional(),
  battleLog: z.array(z.string()).optional(),
}).strict();

function makeGauge(current: number, max: number, width = 10): string {
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.max(0, Math.min(1, current / safeMax));
  const filled = Math.round(ratio * width);
  const empty = width - filled;
  return '█'.repeat(filled) + '░'.repeat(empty);
}

export const rpgBattleBlock: Block = {
  name: 'rpg-battle',
  description: 'Classic 16-bit turn-based RPG boss battle HUD',
  configSchema: rpgBattleSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const command = (config['command'] as string) ?? 'battle --boss cyber-dragon';
    const bossName = (config['bossName'] as string) ?? 'CYBER-DRAGON';
    const bossLevel = (config['bossLevel'] as number) ?? 99;
    const bossHp = (config['bossHp'] as number) ?? 680;
    const bossMaxHp = (config['bossMaxHp'] as number) ?? 1000;

    const party = (config['party'] as z.infer<typeof partyMemberSchema>[]) ?? [
      { name: 'HERO', hp: 245, maxHp: 280, mp: 45, maxMp: 60, status: 'READY' },
      { name: 'MAGE', hp: 110, maxHp: 140, mp: 98, maxMp: 100, status: 'CASTING' },
    ];

    const battleLog = (config['battleLog'] as string[]) ?? [
      `>> ${bossName} charges MEGAVOLT BREATH!`,
      '>> Hero prepares DEFENSIVE AEGIS! (Damage reduced by 50%)',
    ];

    const width = Math.max(68, resolveBoxWidth(undefined, context));
    const innerWidth = width - 4;

    const headerText = '[ BOSS BATTLE ]';
    const headerPad = Math.max(0, Math.floor((innerWidth - getDisplayWidth(headerText)) / 2));
    const headerLine = `${' '.repeat(headerPad)}[[bold]][[fg:yellow]]${headerText}[[/fg]][[/bold]]`;

    const bossGauge = makeGauge(bossHp, bossMaxHp, 15);
    const bossLine = `[[bold]][[fg:red]][${bossName}] LV.${bossLevel}  HP [${bossGauge}] ${bossHp}/${bossMaxHp}[[/fg]][[/bold]]`;

    const nameWidth = Math.max(6, ...party.map(m => getDisplayWidth(m.name)));
    const partyLines = party.map(m => {
      const hpGauge = makeGauge(m.hp, m.maxHp, 8);
      const mpGauge = makeGauge(m.mp, m.maxMp, 6);
      const st = m.status ?? 'READY';
      return `${padToWidth(m.name, nameWidth)} HP: ${String(m.hp).padStart(3)}/${String(m.maxHp).padEnd(3)} [[fg:green]]${hpGauge}[[/fg]]  MP: ${String(m.mp).padStart(2)}/${String(m.maxMp).padEnd(3)} [[fg:blue]]${mpGauge}[[/fg]]  [[fg:yellow]]${st}[[/fg]]`;
    });

    const contentLines: string[] = [
      headerLine,
      '',
      '                  / \\__',
      '                 (    @\\___',
      '                 /         O',
      '                /   (_____/',
      '               /_____/   U',
      '',
      bossLine,
      ...battleLog.map(log => `[[fg:cyan]]${log}[[/fg]]`),
      ...partyLines,
      'COMMAND > [⚔️ ATTACK]   [✨ SPELL]   [🛡️ DEFEND]   [🎒 ITEM]',
    ];

    const separatorAfter = [
      0,
      8,
      8 + battleLog.length,
      8 + battleLog.length + partyLines.length,
    ];

    const box = createBox({
      style: 'single',
      width,
      lines: contentLines,
      separatorAfter,
      truncate: true,
    });

    return {
      command,
      lines: ['', ...box.split('\n'), ''],
    };
  },
};
