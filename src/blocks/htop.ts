/**
 * htop block — colorful process/resource display.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';

interface Process {
  pid: string;
  user: string;
  cpu: string;
  mem: string;
  command: string;
  state?: string;
}

const processSchema = z.object({
  pid: z.string(),
  user: z.string(),
  cpu: z.string(),
  mem: z.string(),
  command: z.string(),
  state: z.string().optional(),
}).strict();

const htopConfigSchema = z.object({
  cpu: z.number().min(0).max(100).optional(),
  mem: z.number().min(0).max(100).optional(),
  processes: z.array(processSchema).optional(),
  /** Total task count. Defaults to processes.length + 10 (some not in the displayed table). */
  tasks: z.number().int().min(0).optional(),
  /** Load average shown next to memory bar. Defaults to "0.42 0.37 0.31". */
  load: z.string().optional(),
  command: z.string().optional(),
}).strict();

/** htop-style process display block. */
export const htopBlock: Block = {
  name: 'htop',
  description: 'Display an htop-style process and resource monitor',
  configSchema: htopConfigSchema,

  render(_context: BlockContext, config: Record<string, unknown>): BlockResult {
    const cpuPercent = (config['cpu'] as number) ?? 80.5;
    const memPercent = (config['mem'] as number) ?? 50.0;
    const processes = (config['processes'] as Process[]) ?? [
      { pid: '1337', user: 'dev', cpu: '99.9', mem: '5.0', command: 'coding --premium', state: 'R' },
      { pid: '2048', user: 'dev', cpu: '42.0', mem: '3.7', command: 'family --priority=max', state: 'S' },
      { pid: '4096', user: 'dev', cpu: '15.2', mem: '2.1', command: 'security-scanner', state: 'S' },
    ];

    const cpuBar = makeBar(cpuPercent);
    const memBar = makeBar(memPercent);
    // Derive running-count from the table state ('R' running, 'S' sleeping)
    // so customized process lists stay internally consistent. Total tasks
    // defaults to processes.length + 10 (some tasks aren't in the displayed
    // table); users can override either.
    const runningCount = processes.filter(p => (p.state ?? 'S') === 'R').length;
    const totalTasks = (config['tasks'] as number) ?? processes.length + 10;
    const loadStr = (config['load'] as string) ?? '0.42 0.37 0.31';

    const cpuPct = `${cpuPercent.toFixed(1)}%`.padStart(5);
    const memPct = `${memPercent.toFixed(1)}%`.padStart(5);

    const lines: string[] = [
      `  [[bold]][[fg:cyan]]CPU[[/fg]][[/bold]][${colorBar(cpuBar, 'green')}  [[bold]]${cpuPct}[[/bold]]]   [[fg:yellow]]Tasks:[[/fg]] ${totalTasks}, [[fg:green]]${runningCount} running[[/fg]]`,
      `  [[bold]][[fg:cyan]]Mem[[/fg]][[/bold]][${colorBar(memBar, 'blue')}  [[bold]]${memPct}[[/bold]]]   [[fg:yellow]]Load:[[/fg]] ${loadStr}`,
      '',
      `  [[bold]][[fg:cyan]]PID   [[/fg]][[fg:cyan]]USER    [[/fg]] [[fg:cyan]]S[[/fg]] [[fg:cyan]] CPU%[[/fg]] [[fg:cyan]] MEM%[[/fg]]  [[fg:cyan]]Command[[/fg]][[/bold]]`,
    ];

    for (const proc of processes) {
      const state = proc.state ?? 'S';
      const stateColor = state === 'R' ? 'green' : 'yellow';
      lines.push(
        `  ${proc.pid.padEnd(6)}${proc.user.padEnd(8)} [[fg:${stateColor}]]${state}[[/fg]] ${proc.cpu.padStart(5)} ${proc.mem.padStart(5)}  ${proc.command}`,
      );
    }

    return {
      command: (config['command'] as string) ?? 'htop --sort-key=PERCENT_CPU',
      lines,
      typing: 'slow',
      pause: 'long',
    };
  },
};

function makeBar(percent: number): string {
  const filled = Math.round(Math.max(0, Math.min(100, percent)) / 5);
  const empty = 20 - filled;
  return '█'.repeat(filled) + '░'.repeat(empty);
}

function colorBar(bar: string, color: string): string {
  const splitIdx = bar.indexOf('░');
  if (splitIdx === -1) return `[[fg:${color}]]${bar}[[/fg]]`;
  const filled = bar.slice(0, splitIdx);
  const empty = bar.slice(splitIdx);
  return `${filled ? `[[fg:${color}]]${filled}[[/fg]]` : ''}[[dim]]${empty}[[/dim]]`;
}
