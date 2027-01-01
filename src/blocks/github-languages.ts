/**
 * GitHub Languages block — fetches a user's public repos and renders the
 * top-N programming languages as horizontal percentage bars (like GitHub's
 * own "Most used languages" widget).
 *
 * When a GitHub token is available (GITHUB_TOKEN or GH_TOKEN) and mode is
 * 'bytes' (default), uses a single GraphQL query to aggregate exact byte
 * counts across every repo (and optional public orgs). Falls back cleanly to
 * the unauthenticated REST endpoint (weighted by repo size KB in 'bytes' mode,
 * or 1 per repo in 'repos' mode).
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { getDisplayWidth, padToWidth } from '../core/box-generator.js';
import { getMaxColumns } from '../core/defaults.js';
import { fetchJson, githubAuthHeaders } from '../core/http.js';
import { hashConfig } from '../core/cache.js';

const githubLanguagesSchema = z.object({
  username: z.string().optional(),
  top: z.number().int().min(1).max(10).optional(),
  command: z.string().optional(),
  barWidth: z.number().int().min(5).max(40).optional(),
  excludeForks: z.boolean().optional(),
  mode: z.enum(['bytes', 'repos']).optional(),
  orgs: z.array(z.string().min(1)).max(10).optional(),
  exclude: z.array(z.string().min(1)).optional(),
  fallback: z.array(z.object({
    name: z.string().min(1),
    percent: z.number().min(0).max(100),
  })).optional(),
}).strict();

/** GitHub REST repos API entry (subset). */
interface GitHubRepo {
  language: string | null;
  fork?: boolean;
  size?: number;
}

/** GitHub GraphQL language edge shape. */
interface GraphQLLangEdge {
  size: number;
  node: { name: string };
}

interface GraphQLRepoNode {
  languages?: { edges?: GraphQLLangEdge[] };
}

interface GraphQLResponse {
  data?: {
    user?: { repositories?: { nodes?: GraphQLRepoNode[] } };
    [key: string]: { repositories?: { nodes?: GraphQLRepoNode[] } } | undefined;
  };
}

/** A computed language slice (post-aggregation). */
interface LanguageSlice {
  name: string;
  percent: number;
}

/** Colors cycled per row for visual variety. */
const ROW_COLORS = ['cyan', 'green', 'yellow', 'magenta', 'blue'] as const;

/** Safe login validator to prevent GraphQL query injection. */
const LOGIN_RE = /^[A-Za-z0-9-]+$/;

/** Static fallback used when no username + no user fallback is provided. */
const STATIC_FALLBACK: LanguageSlice[] = [
  { name: 'TypeScript', percent: 65 },
  { name: 'JavaScript', percent: 20 },
  { name: 'Rust', percent: 10 },
  { name: 'Go', percent: 5 },
];

/** Convert raw language weights into sorted top-N percentage slices. */
function finalizeCounts(
  counts: Map<string, number>,
  top: number,
  exclude: string[],
): LanguageSlice[] {
  const excluded = new Set(exclude.map(e => e.toLowerCase()));
  const filtered = Array.from(counts.entries())
    .filter(([name, weight]) => weight > 0 && !excluded.has(name.toLowerCase()));
  const total = filtered.reduce((sum, [, w]) => sum + w, 0);
  if (total === 0) return [];

  return filtered
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([name, weight]) => ({
      name,
      percent: Math.round((weight / total) * 100),
    }));
}

/** Aggregate REST repo entries into top-N slices. */
function aggregateRest(
  repos: GitHubRepo[],
  top: number,
  excludeForks: boolean,
  mode: 'bytes' | 'repos',
  exclude: string[],
): LanguageSlice[] {
  const counts = new Map<string, number>();
  for (const repo of repos) {
    if (excludeForks && repo.fork === true) continue;
    if (!repo.language) continue;
    const weight = mode === 'bytes' && typeof repo.size === 'number' && repo.size > 0
      ? repo.size
      : 1;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + weight);
  }
  return finalizeCounts(counts, top, exclude);
}

/** Fetch exact byte-weighted language stats via one GraphQL call. */
async function fetchGraphQLLanguages(
  username: string,
  top: number,
  excludeForks: boolean,
  orgs: string[],
  exclude: string[],
  timeout: number,
): Promise<LanguageSlice[] | null> {
  const url = 'https://api.github.com/graphql';
  const auth = githubAuthHeaders(url);
  if (!auth['Authorization'] || !LOGIN_RE.test(username)) return null;

  const forkFilter = excludeForks ? ', isFork: false' : '';
  const validOrgs = orgs.filter(o => LOGIN_RE.test(o));
  const orgFragments = validOrgs.map((org, idx) =>
    `o${idx}: organization(login: "${org}") { repositories(first: 100, privacy: PUBLIC${forkFilter}) { nodes { languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name } } } } } }`,
  ).join('\n');

  const query = `{
  user(login: "${username}") {
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC${forkFilter}) {
      nodes {
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name } }
        }
      }
    }
  }
  ${orgFragments}
}`;

  const res = await fetchJson<GraphQLResponse>(url, timeout, {
    method: 'POST',
    headers: {
      ...auth,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query }),
  });

  if (!res?.data) return null;

  const counts = new Map<string, number>();
  const addNodes = (nodes?: GraphQLRepoNode[]): void => {
    if (!nodes) return;
    for (const node of nodes) {
      const edges = node.languages?.edges;
      if (!edges) continue;
      for (const edge of edges) {
        const name = edge.node?.name;
        if (!name || typeof edge.size !== 'number' || edge.size <= 0) continue;
        counts.set(name, (counts.get(name) ?? 0) + edge.size);
      }
    }
  };

  addNodes(res.data.user?.repositories?.nodes);
  for (let i = 0; i < validOrgs.length; i++) {
    addNodes(res.data[`o${i}`]?.repositories?.nodes);
  }

  const slices = finalizeCounts(counts, top, exclude);
  return slices.length > 0 ? slices : null;
}

/** Format slices as markup lines with crisp filled/dim bars + percentages. */
function renderSlices(slices: LanguageSlice[], barWidth: number): string[] {
  if (slices.length === 0) {
    return ['[[fg:yellow]]github-languages: no language data available[[/fg]]'];
  }
  const nameWidth = Math.max(...slices.map((s) => getDisplayWidth(s.name)));
  return slices.map((slice, i) => {
    const color = ROW_COLORS[i % ROW_COLORS.length];
    const filled = Math.max(0, Math.min(barWidth, Math.round((slice.percent / 100) * barWidth)));
    const empty = barWidth - filled;
    const filledBar = filled > 0 ? `[[fg:${color}]]${'█'.repeat(filled)}[[/fg]]` : '';
    const emptyBar = empty > 0 ? `[[dim]]${'░'.repeat(empty)}[[/dim]]` : '';
    const namePadded = padToWidth(slice.name, nameWidth);
    const pctPadded = `${slice.percent}%`.padStart(4, ' ');
    return `[[fg:${color}]]${namePadded}[[/fg]]  ${filledBar}${emptyBar} ${pctPadded}`;
  });
}

/** GitHub languages block definition. */
export const githubLanguagesBlock: Block = {
  name: 'github-languages',
  description: 'Top languages in a user\'s public repos, with percentage bars',
  configSchema: githubLanguagesSchema,
  cacheable: true,

  async render(context: BlockContext, config: Record<string, unknown>): Promise<BlockResult> {
    const username = (config['username'] as string | undefined) ?? '';
    const top = (config['top'] as number | undefined) ?? 5;
    const requestedBarWidth = (config['barWidth'] as number | undefined) ?? 20;
    const excludeForks = (config['excludeForks'] as boolean | undefined) ?? true;
    const mode = (config['mode'] as 'bytes' | 'repos' | undefined) ?? 'bytes';
    const orgs = (config['orgs'] as string[] | undefined) ?? [];
    const exclude = (config['exclude'] as string[] | undefined) ?? [];
    const userFallback = config['fallback'] as LanguageSlice[] | undefined;
    const timeout = context.config.fetchTimeout;

    const maxCols = getMaxColumns(
      context.config.window.width,
      context.config.text.fontSize,
      context.config.text.padding,
    );
    const clampBar = (slices: LanguageSlice[]): number => {
      const longestName = slices.length > 0 ? Math.max(...slices.map(s => getDisplayWidth(s.name))) : 10;
      const available = maxCols - longestName - 9; // 2 spaces + 1 space + 4 pct + 2 margin
      return Math.max(5, Math.min(requestedBarWidth, available));
    };

    const fallbackSlices = (userFallback && userFallback.length > 0
      ? userFallback
      : STATIC_FALLBACK).slice(0, top);

    if (!username) {
      return {
        command: (config['command'] as string) ?? 'gh langs --top ' + top,
        lines: renderSlices(fallbackSlices, clampBar(fallbackSlices)),
        typing: 'fast',
        pause: 'medium',
        fallback: true,
      };
    }

    const fetchLive = async (): Promise<LanguageSlice[] | null> => {
      if (mode === 'bytes') {
        const gql = await fetchGraphQLLanguages(username, top, excludeForks, orgs, exclude, timeout);
        if (gql) return gql;
      }
      const url = `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=pushed`;
      const repos = await fetchJson<GitHubRepo[]>(url, timeout, {
        headers: githubAuthHeaders(url),
      });
      if (repos && Array.isArray(repos)) {
        const aggregated = aggregateRest(repos, top, excludeForks, mode, exclude);
        if (aggregated.length > 0) return aggregated;
      }
      return null;
    };

    const cacheKey = `github-languages:${hashConfig({ username, top, mode, excludeForks, orgs, exclude })}`;
    const fetched = context.useCache
      ? await context.useCache(cacheKey, fetchLive)
      : await fetchLive();

    const slices = fetched && fetched.length > 0 ? fetched : fallbackSlices;
    const usedFallback = !(fetched && fetched.length > 0);

    return {
      command: (config['command'] as string) ?? `gh api users/${username}/repos --langs`,
      lines: renderSlices(slices, clampBar(slices)),
      typing: 'fast',
      pause: 'medium',
      fallback: usedFallback,
    };
  },
};
