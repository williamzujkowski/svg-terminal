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
  hp: z.number().int().min(0),
  maxHp: z.number().int().min(1),
  mp: z.number().int().min(0),
  maxMp: z.number().int().min(1),
  status: z.string().optional(),
}).strict();

const rpgBattleSchema = z.object({
  command: z.string().optional(),
  bossName: z.string().optional(),
  bossLevel: z.number().int().min(1).optional(),
  bossHp: z.number().int().min(0).optional(),
  bossMaxHp: z.number().int().min(1).optional(),
  party: z.array(partyMemberSchema).optional(),
  battleLog: z.array(z.string()).optional(),
}).strict();

function makeGauge(current: number, max: number, width: number, color: string): string {
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.max(0, Math.min(1, current / safeMax));
  const filled = Math.round(ratio * width);
  const empty = width - filled;
  const filledPart = filled > 0 ? `[[fg:${color}]]${'█'.repeat(filled)}[[/fg]]` : '';
  const emptyPart = empty > 0 ? `[[dim]]${'░'.repeat(empty)}[[/dim]]` : '';
  return `${filledPart}${emptyPart}`;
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

    const leadName = party[0]?.name ?? 'HERO';
    const battleLog = (config['battleLog'] as string[]) ?? [
      `>> ${bossName} charges MEGAVOLT BREATH!`,
      `>> ${leadName} prepares DEFENSIVE AEGIS! (Damage reduced by 50%)`,
    ];

    const width = resolveBoxWidth(undefined, context);
    const innerWidth = Math.max(20, width - 4);
    const isNarrow = innerWidth < 56;

    const headerText = '[ BOSS BATTLE ]';
    const headerPad = Math.max(0, Math.floor((innerWidth - getDisplayWidth(headerText)) / 2));
    const headerLine = `${' '.repeat(headerPad)}[[bold]][[fg:yellow]]${headerText}[[/fg]][[/bold]]`;

    const dragon = [
      '    /\\   _   /\\',
      '   /  \\_/ \\_/  \\  ~*',
      '  (  (o)   (o)  )~',
      '   \\  \\ === /  /',
      '    `--^---^--\'',
    ];
    const dragonPad = Math.max(0, Math.floor((innerWidth - 20) / 2));
    const spriteLines = dragon.map(l => `${' '.repeat(dragonPad)}[[fg:red]]${l}[[/fg]]`);

    const bossGauge = makeGauge(bossHp, bossMaxHp, isNarrow ? 10 : 15, 'red');
    const bossLine = isNarrow
      ? `[[bold]][[fg:red]][${bossName}] L${bossLevel}[[/fg]][[/bold]] ${bossGauge} ${bossHp}/${bossMaxHp}`
      : `[[bold]][[fg:red]][${bossName}] LV.${bossLevel}[[/fg]][[/bold]]  HP ${bossGauge} ${bossHp}/${bossMaxHp}`;

    const nameWidth = Math.max(4, ...party.map(m => getDisplayWidth(m.name)));
    const partyLines = party.map(m => {
      const hpGauge = makeGauge(m.hp, m.maxHp, isNarrow ? 6 : 8, 'green');
      const mpGauge = makeGauge(m.mp, m.maxMp, isNarrow ? 4 : 6, 'blue');
      const st = m.status ?? 'READY';
      if (isNarrow) {
        return `${padToWidth(m.name, nameWidth)} HP ${String(m.hp).padStart(3)}/${m.maxHp} ${hpGauge} MP ${String(m.mp).padStart(3)} [[fg:yellow]]${st}[[/fg]]`;
      }
      return `${padToWidth(m.name, nameWidth)} HP: ${String(m.hp).padStart(3)}/${String(m.maxHp).padEnd(3)} ${hpGauge}  MP: ${String(m.mp).padStart(3)}/${String(m.maxMp).padEnd(3)} ${mpGauge}  [[fg:yellow]]${st}[[/fg]]`;
    });

    const commandLine = isNarrow
      ? '[[bold]][[fg:cyan]]CMD >[[/fg]][[/bold]] [⚔️ ATK] [✨ SPL] [🛡️ DEF] [🎒 ITM]'
      : '[[bold]][[fg:cyan]]COMMAND >[[/fg]][[/bold]] [⚔️ ATTACK]   [✨ SPELL]   [🛡️ DEFEND]   [🎒 ITEM]';

    const contentLines: string[] = [
      headerLine,
      '',
      ...spriteLines,
      '',
      bossLine,
      ...battleLog.map(log => `[[fg:cyan]]${log}[[/fg]]`),
      ...partyLines,
      commandLine,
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
