/**
 * Weather block — fetches live weather data from wttr.in.
 * Displays current conditions in a styled terminal box.
 */

import { z } from 'zod';
import type { Block, BlockContext, BlockResult } from '../types.js';
import { createBox } from '../core/box-generator.js';
import { fetchJson } from '../core/http.js';
import { resolveBoxWidth } from '../core/defaults.js';
import { hashConfig } from '../core/cache.js';

const weatherSchema = z.object({
  location: z.string().optional(),
  units: z.enum(['imperial', 'metric', 'both']).optional(),
  compact: z.boolean().optional(),
  width: z.number().int().min(16).max(200).optional(),
  command: z.string().optional(),
}).strict();

/**
 * Encode a wttr.in location for URL embedding. wttr.in's path parser accepts
 * `+`, `~`, `_`, and (sometimes) `%20` as space separators — but they're not
 * all equally reliable. We standardize on `+` (the most widely-documented and
 * universally-honored variant — wttr.in's own examples use it). Both the
 * standalone weather block and `fetchWeatherSummary` (used by `motd`) go
 * through this helper so they can't drift apart again — they previously used
 * `_` and `~` respectively, with each function's comment contradicting the
 * other.
 */
export function encodeWttrLocation(location: string): string {
  return encodeURIComponent(location).replace(/%20/g, '+');
}

/** wttr.in JSON response shape (subset). */
interface WttrResponse {
  current_condition: Array<{
    temp_F: string;
    temp_C: string;
    FeelsLikeF: string;
    FeelsLikeC: string;
    humidity: string;
    weatherDesc: Array<{ value: string }>;
    windspeedMiles: string;
    windspeedKmph: string;
    winddir16Point: string;
    uvIndex: string;
  }>;
  nearest_area: Array<{
    areaName: Array<{ value: string }>;
    region: Array<{ value: string }>;
    country: Array<{ value: string }>;
  }>;
}

/** Format resolved weather location, falling back to configured location. */
function formatWeatherLocation(data: WttrResponse, fallbackLocation: string): string {
  const area = data.nearest_area?.[0];
  const areaName = area?.areaName?.[0]?.value?.trim();
  const region = area?.region?.[0]?.value?.trim();
  if (areaName) {
    return region && region.toLowerCase() !== areaName.toLowerCase()
      ? `${areaName}, ${region}`
      : areaName;
  }
  const fallback = fallbackLocation.trim();
  return fallback || 'Unknown';
}

/** Format weather data into display lines. */
function formatWeather(
  data: WttrResponse,
  fallbackLocation: string,
  units: string,
  compact: boolean,
): string[] {
  const current = data.current_condition[0];
  if (!current) return ['Weather data unavailable'];

  const desc = (current.weatherDesc?.[0]?.value ?? 'Unknown').trim() || 'Unknown';
  const locationStr = formatWeatherLocation(data, fallbackLocation);

  const tempF = `${current.temp_F}°F`;
  const tempC = `${current.temp_C}°C`;
  const feelsF = `${current.FeelsLikeF}°F`;
  const feelsC = `${current.FeelsLikeC}°C`;

  const temp = units === 'imperial' ? tempF
    : units === 'metric' ? tempC
    : `${tempF} / ${tempC}`;

  const feels = units === 'imperial' ? feelsF
    : units === 'metric' ? feelsC
    : `${feelsF} / ${feelsC}`;

  const wind = units === 'metric'
    ? `${current.windspeedKmph} km/h ${current.winddir16Point}`
    : `${current.windspeedMiles} mph ${current.winddir16Point}`;

  if (compact) {
    return [
      `[[bold]][[fg:cyan]]${locationStr}[[/fg]][[/bold]]`,
      `${desc}  [[bold]]${temp}[[/bold]]  [[dim]]Humidity:[[/dim]] ${current.humidity}%`,
    ];
  }

  return [
    '',
    `[[bold]][[fg:cyan]]WEATHER: ${locationStr}[[/fg]][[/bold]]`,
    `${desc}  [[bold]]${temp}[[/bold]]`,
    `[[dim]]Humidity:[[/dim]] ${current.humidity}%   [[dim]]Wind:[[/dim]] ${wind}`,
    `[[dim]]Feels Like:[[/dim]] ${feels}   [[dim]]UV:[[/dim]] ${current.uvIndex}`,
    '',
  ];
}

/** Weather block definition. */
export const weatherBlock: Block = {
  name: 'weather',
  description: 'Display current weather conditions from wttr.in',
  configSchema: weatherSchema,
  cacheable: true,

  async render(context: BlockContext, config: Record<string, unknown>): Promise<BlockResult> {
    const location = ((config['location'] as string) ?? '').trim();
    const units = (config['units'] as string) ?? 'both';
    const compact = (config['compact'] as boolean) ?? false;
    const width = resolveBoxWidth(config['width'] as number | undefined, context);
    const timeout = context.config.fetchTimeout;

    if (!location) {
      return {
        command: (config['command'] as string) ?? 'curl wttr.in',
        lines: ['[[fg:yellow]]Weather: no location configured[[/fg]]'],
        typing: 'fast',
        pause: 'short',
        fallback: true,
      };
    }

    const encodedLoc = encodeWttrLocation(location);
    const url = `https://wttr.in/${encodedLoc}?format=j1`;
    const cacheKey = `weather:${hashConfig(config)}`;
    const data = context.useCache
      ? await context.useCache(cacheKey, () => fetchJson<WttrResponse>(url, timeout))
      : await fetchJson<WttrResponse>(url, timeout);

    let lines: string[];
    let isFallback = false;
    let separatorAfter: number[] | undefined;
    if (data?.current_condition?.length) {
      lines = formatWeather(data, location, units, compact);
      if (!compact) separatorAfter = [1];
    } else {
      lines = compact
        ? [`[[fg:yellow]]Weather data unavailable[[/fg]]`, `[[dim]]Location:[[/dim]] ${location}`]
        : [
            '',
            '[[fg:yellow]]Weather data unavailable[[/fg]]',
            `[[dim]]Location:[[/dim]] ${location}`,
            '',
          ];
      isFallback = true;
    }

    const box = compact
      ? undefined
      : createBox({
          style: 'double',
          width,
          lines,
          separatorAfter,
          wrap: true,
        });
    return {
      command: (config['command'] as string) ?? `curl wttr.in/${encodedLoc}`,
      lines: box ? box.split('\n') : lines,
      typing: 'fast',
      pause: 'medium',
      fallback: isFallback,
    };
  },
};

/**
 * Fetch a one-line weather summary for embedding in other blocks (e.g. MOTD).
 * Returns a formatted string or null if unavailable.
 */
export async function fetchWeatherSummary(
  location: string,
  units: string,
  timeout: number,
): Promise<string | null> {
  if (!location.trim()) return null;

  const url = `https://wttr.in/${encodeWttrLocation(location.trim())}?format=j1`;
  const data = await fetchJson<WttrResponse>(url, timeout);

  if (!data?.current_condition?.length) return null;

  const current = data.current_condition[0]!;
  const desc = (current.weatherDesc?.[0]?.value ?? '').trim();
  const temp = units === 'metric'
    ? `${current.temp_C}°C`
    : units === 'imperial'
      ? `${current.temp_F}°F`
      : `${current.temp_F}°F/${current.temp_C}°C`;

  const locationStr = formatWeatherLocation(data, location);
  const conditions = [desc, temp].filter(Boolean).join(' ');
  return `${locationStr}: ${conditions} | Humidity: ${current.humidity}%`;
}
