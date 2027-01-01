/**
 * GitHub Stats block — fetches live user stats from the GitHub API.
 * No authentication required (60 requests/hour per IP).
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createDoubleBox, getDisplayWidth, padToWidth } from '../core/box-generator.js';
import { resolveBoxWidth } from '../core/defaults.js';
import { fetchJson, githubAuthHeaders } from '../core/http.js';
import { hashConfig } from '../core/cache.js';

const githubStatsSchema = z.object({
  username: z.string().optional(),
  width: z.number().int().min(12).max(200).optional(),
  command: z.string().optional(),
}).strict();

/** GitHub user API response (subset). */
interface GitHubUser {
  public_repos: number;
  followers: number;
  following: number;
  public_gists: number;
  created_at: string;
  bio: string | null;
}

/** Format a number with K/M suffix for large values. */
function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

/** GitHub stats block definition. */
export const githubStatsBlock: Block = {
  name: 'github-stats',
  description: 'Display live GitHub user statistics',
  configSchema: githubStatsSchema,
  cacheable: true,

  async render(context: BlockContext, config: Record<string, unknown>): Promise<BlockResult> {
    const username = (config['username'] as string) ?? '';
    const width = resolveBoxWidth(config['width'] as number | undefined, context);
    const timeout = context.config.fetchTimeout;

    if (!username) {
      return {
        command: (config['command'] as string) ?? 'gh api users/???',
        lines: ['[[fg:yellow]]github-stats: no username configured[[/fg]]'],
        typing: 'fast',
        pause: 'short',
        fallback: true,
      };
    }

    const url = `https://api.github.com/users/${encodeURIComponent(username)}`;
    const cacheKey = `github-stats:${hashConfig(config)}`;
    const data = context.useCache
      ? await context.useCache(cacheKey, () => fetchJson<GitHubUser>(url, timeout, { headers: githubAuthHeaders(url) }))
      : await fetchJson<GitHubUser>(url, timeout, { headers: githubAuthHeaders(url) });

    let lines: string[];
    let separatorAfter: number[] | undefined;
    if (data) {
      const since = new Date(data.created_at);
      const sinceStr = Number.isNaN(since.getTime())
        ? 'Unknown'
        : `${since.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${since.getUTCFullYear()}`;
      const col1a = `[[dim]]Repos:[[/dim]] [[bold]]${formatCount(data.public_repos)}[[/bold]]`;
      const col1b = `[[dim]]Following:[[/dim]] [[bold]]${formatCount(data.following)}[[/bold]]`;
      const col2a = `[[dim]]Followers:[[/dim]] [[bold]]${formatCount(data.followers)}[[/bold]]`;
      const col2b = `[[dim]]Gists:[[/dim]] [[bold]]${formatCount(data.public_gists)}[[/bold]]`;
      const innerWidth = width - 4;
      const leftWidth = Math.max(getDisplayWidth(col1a), getDisplayWidth(col1b)) + 4;
      const stack = innerWidth < 36 || leftWidth + Math.max(getDisplayWidth(col2a), getDisplayWidth(col2b)) > innerWidth;

      lines = stack
        ? [
            '',
            `[[bold]][[fg:cyan]]GITHUB: @${username}[[/fg]][[/bold]]`,
            col1a,
            col2a,
            col1b,
            col2b,
            `[[dim]]Member since:[[/dim]] ${sinceStr}`,
            '',
          ]
        : [
            '',
            `[[bold]][[fg:cyan]]GITHUB: @${username}[[/fg]][[/bold]]`,
            `${padToWidth(col1a, leftWidth)}${col2a}`,
            `${padToWidth(col1b, leftWidth)}${col2b}`,
            `[[dim]]Member since:[[/dim]] ${sinceStr}`,
            '',
          ];
      separatorAfter = [1];
    } else {
      lines = [
        '',
        `[[fg:yellow]]GitHub stats unavailable for @${username}[[/fg]]`,
        '',
      ];
    }

    const box = createDoubleBox(lines, width, separatorAfter);
    return {
      command: (config['command'] as string) ?? `gh api users/${username} --jq '.public_repos,.followers'`,
      lines: box.split('\n'),
      typing: 'fast',
      pause: 'medium',
      fallback: !data,
    };
  },
};
