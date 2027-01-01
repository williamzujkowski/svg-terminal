/**
 * systemctl block — fake systemd service status.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';

const systemctlSchema = z.object({
  service: z.string().optional(),
  description: z.string().optional(),
  pid: z.string().optional(),
  memory: z.string().optional(),
  logs: z.array(z.string()).optional(),
  command: z.string().optional(),
}).strict();

/** systemctl status display block. */
export const systemctlBlock: Block = {
  name: 'systemctl',
  description: 'Display a systemd-style service status',
  configSchema: systemctlSchema,

  render(context: BlockContext, config: Record<string, unknown>): BlockResult {
    const service = (config['service'] as string) ?? 'dev-mode.service';
    const description = (config['description'] as string) ?? 'Development Mode Service';
    const pid = (config['pid'] as string) ?? '1337';
    const memory = (config['memory'] as string) ?? '42.0M';
    const statusLines = (config['logs'] as string[]) ?? [
      'Service started successfully',
      'Maximum productivity achieved',
    ];

    const timestamp = context.now.toISOString().slice(0, 19).replace('T', ' ');

    const unitName = service.replace(/\.service$/, '');
    const lines = [
      `[[fg:green]]●[[/fg]] [[bold]][[fg:cyan]]${service}[[/fg]][[/bold]] - ${description}`,
      `     [[dim]]Loaded:[[/dim]] loaded (/etc/systemd/system/${service}; [[fg:green]]enabled[[/fg]])`,
      `     [[dim]]Active:[[/dim]] [[bold]][[fg:green]]active (running)[[/fg]][[/bold]] since boot`,
      `   [[dim]]Main PID:[[/dim]] ${pid} (${unitName})`,
      `      [[dim]]Tasks:[[/dim]] ∞`,
      `     [[dim]]Memory:[[/dim]] ${memory}`,
    ];

    if (statusLines.length > 0) {
      lines.push('');
      for (const log of statusLines) {
        lines.push(`[[dim]]${timestamp} ${unitName}[${pid}]:[[/dim]] [[fg:green]]✓[[/fg]] ${log}`);
      }
    }

    return {
      command: (config['command'] as string) ?? `systemctl status ${service}`,
      lines,
      typing: 'slow',
      pause: 'long',
    };
  },
};
