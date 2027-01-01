/**
 * HTTP fetch utilities for dynamic blocks.
 * Uses native Node 22 fetch() with timeout via AbortController.
 * All functions return null on failure — never throw.
 */

import { isIP } from 'node:net';

/** Default fetch timeout in milliseconds. */
export const DEFAULT_FETCH_TIMEOUT = 10000;

/** Max redirect hops to follow before giving up (each hop is SSRF-revalidated). */
const MAX_REDIRECTS = 5;

/**
 * SSRF guard (#113, M3 from the v0.17.0 audit). No built-in block takes an
 * arbitrary URL — every cacheable block hardcodes its upstream host — but
 * `fetchWithTimeout` is public API, so a third-party `registerBlock` consumer
 * could pass one. Block literal private / loopback / link-local addresses and
 * non-http(s) schemes before issuing the request, so a naive or hostile block
 * can't reach `http://169.254.169.254/` (cloud metadata) or `http://localhost:N/`
 * on a CI runner.
 *
 * Scope + honesty: this is belt-and-braces, NOT a hard boundary — a block's
 * `render()` runs arbitrary code and could open its own socket. It is a
 * SYNCHRONOUS check on the URL's literal host: it does not resolve DNS, so a
 * public hostname with a private A-record (or DNS-rebinding) is out of scope.
 * Full coverage would need DNS resolution + a connection-pinned dispatcher;
 * tracked as future hardening. The common abuse vectors (literal metadata IP,
 * localhost) are covered.
 */
function ipv4Blocked(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(p => !Number.isInteger(p) || p < 0 || p > 255)) {
    return false;
  }
  const [a, b] = parts as [number, number, number, number];
  if (a === 0) return true;                          // 0.0.0.0/8 "this host"
  if (a === 10) return true;                         // 10.0.0.0/8 private
  if (a === 127) return true;                        // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true;           // 169.254.0.0/16 link-local (incl. metadata)
  if (a === 172 && b >= 16 && b <= 31) return true;  // 172.16.0.0/12 private
  if (a === 192 && b === 168) return true;           // 192.168.0.0/16 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 255 && b === 255 && parts[2] === 255 && parts[3] === 255) return true; // limited broadcast
  return false;
}

function ipv6Blocked(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v === '::1' || v === '::') return true;        // loopback / unspecified
  if (/^fe[89ab]/.test(v)) return true;              // fe80::/10 link-local
  if (/^f[cd]/.test(v)) return true;                 // fc00::/7 unique-local (private)
  // IPv4-mapped, dotted form (::ffff:a.b.c.d) — validate the embedded v4.
  const dotted = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) return ipv4Blocked(dotted[1]!);
  // IPv4-mapped, hex form (::ffff:hhhh:hhhh) — the URL parser normalizes the
  // dotted form to this, so decode the trailing 32 bits back to a.b.c.d.
  const hex = v.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex) {
    const hi = parseInt(hex[1]!, 16);
    const lo = parseInt(hex[2]!, 16);
    return ipv4Blocked(`${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`);
  }
  return false;
}

/** True if the URL's literal host is a private/loopback/link-local address or
 *  a loopback hostname. See the SSRF guard doc above for the surrounding policy. */
function isBlockedHost(hostname: string): boolean {
  // URL.hostname keeps brackets on IPv6 literals; strip them. Also strip a
  // single trailing dot (FQDN-root form) so `localhost.` / `127.0.0.1.` —
  // which resolvers treat identically — can't slip past the checks below.
  const host = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  const kind = isIP(host);
  if (kind === 4) return ipv4Blocked(host);
  if (kind === 6) return ipv6Blocked(host);
  return false; // non-IP hostname — not resolved here (see guard doc above)
}

/**
 * Validate a URL against the SSRF policy. Returns a scrubbed reason string when
 * the request must be refused, or null when it's allowed.
 */
function fetchBlockReason(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'unparseable URL';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return `unsupported scheme "${parsed.protocol}"`;
  }
  if (isBlockedHost(parsed.hostname)) {
    return 'private / loopback / link-local address';
  }
  return null;
}

/**
 * Strip the query string + fragment from a URL for safe logging.
 * Today no built-in block embeds tokens in query strings, but defense in
 * depth: a future block (or third-party `registerBlock` consumer) might,
 * and unscrubbed URLs in `console.warn` end up in CI logs and shareable
 * stack traces. (#114 L3.) Falls back to the host on parse failure.
 */
function safeUrlForLog(url: string): string {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}${u.pathname}`;
  } catch {
    return url.split('?')[0] ?? url;
  }
}

/**
 * Per-response byte cap to bound memory + parse time when an upstream
 * misbehaves. Largest legitimate payload we know of is ~50 KB from
 * github-stats; 1 MiB leaves several orders of magnitude of headroom
 * while preventing a hostile / compromised endpoint from OOMing CI by
 * streaming a multi-GB body inside our timeout window. (Closes M4 from
 * the v0.17.0 security review — timeout alone doesn't bound bytes once
 * headers arrive.)
 */
const MAX_RESPONSE_BYTES = 1024 * 1024;

/**
 * Read a Response body but abort when MAX_RESPONSE_BYTES is exceeded.
 * Returns the buffered text or null if the cap fires.
 */
async function readCappedText(response: Response, url: string, signal: AbortSignal): Promise<string | null> {
  // Fast path: respect Content-Length when present.
  const contentLength = response.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_RESPONSE_BYTES) {
    void response.body?.cancel().catch(() => {});
    console.warn(`[svg-terminal] Response too large (${contentLength} bytes, cap ${MAX_RESPONSE_BYTES}) from ${safeUrlForLog(url)}`);
    return null;
  }
  // Stream the body so we can short-circuit even when Content-Length is absent
  // or lies. The request deadline remains active throughout the body read.
  const reader = response.body?.getReader();
  if (!reader) return response.text(); // edge: no body stream (test mocks)

  const cancel = (): void => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  if (signal.aborted) cancel();

  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      total += value.length;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        console.warn(`[svg-terminal] Response exceeded ${MAX_RESPONSE_BYTES}-byte cap mid-stream from ${safeUrlForLog(url)}`);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

// Injected by tsup `define`; falls back to a dev tag under `tsx`.
declare const __PKG_VERSION__: string;
const USER_AGENT = `svg-terminal/${typeof __PKG_VERSION__ !== 'undefined' ? __PKG_VERSION__ : '0.0.0-dev'}`;

/** Optional HTTP request customization for fetch helpers. */
export interface RequestOptions {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
}

/** Return Authorization header ONLY for https://api.github.com URLs. */
export function githubAuthHeaders(url: string): Record<string, string> {
  const token = process.env['GITHUB_TOKEN'] || process.env['GH_TOKEN'];
  if (!token) return {};
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' && parsed.host === 'api.github.com') {
      return { Authorization: `Bearer ${token}` };
    }
  } catch {
    return {};
  }
  return {};
}

/** Remove Authorization header if a redirect leaves https://api.github.com. */
function stripAuthIfCrossOrigin(headers: Record<string, string>, nextUrl: string): Record<string, string> {
  if (!headers['Authorization'] && !headers['authorization']) return headers;
  try {
    const parsed = new URL(nextUrl);
    if (parsed.protocol === 'https:' && parsed.host === 'api.github.com') {
      return headers;
    }
  } catch {
    // Strip on unparseable URL
  }
  const rest: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() !== 'authorization') rest[k] = v;
  }
  return rest;
}

/**
 * Share redirect validation, deadline enforcement, and fallback handling.
 * The consumer runs inside the same deadline as the network request.
 */
async function withTimedResponse<T>(
  url: string,
  timeoutMs: number,
  consume: (response: Response, signal: AbortSignal) => Promise<T>,
  options?: RequestOptions,
): Promise<T | null> {
  // SSRF guard (#113) — refuse private/loopback/link-local hosts + non-http(s)
  // schemes before any network I/O. See fetchBlockReason / the guard doc above.
  const blocked = fetchBlockReason(url);
  if (blocked) {
    console.warn(`[svg-terminal] Refused to fetch ${safeUrlForLog(url)}: ${blocked}`);
    return null;
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error('The operation was aborted'));
      controller.abort();
    }, timeoutMs);
  });

  try {
    return await Promise.race([deadline, (async () => {
      // Follow redirects MANUALLY so the SSRF guard re-validates every hop
      // (#113 F1). With the default `redirect: 'follow'`, an allowed public host
      // could 3xx to http://169.254.169.254/ or http://localhost:N/ and the
      // guard — which only ran on the initial URL — would never see it.
      let currentUrl = url;
      let currentHeaders: Record<string, string> = {
        'User-Agent': USER_AGENT,
        ...options?.headers,
      };
      const method = options?.method ?? 'GET';
      const body = method === 'POST' ? options?.body : undefined;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const init: RequestInit = {
          method,
          signal: controller.signal,
          headers: currentHeaders,
          redirect: 'manual',
          ...(body !== undefined ? { body } : {}),
        };
        const response = await fetch(currentUrl, init);
        if (controller.signal.aborted) {
          void response.body?.cancel().catch(() => {});
          return null;
        }
        if (response.status >= 300 && response.status < 400 && response.headers.has('location')) {
          void response.body?.cancel().catch(() => {});
          let next: string;
          try {
            next = new URL(response.headers.get('location')!, currentUrl).toString();
          } catch {
            console.warn(`[svg-terminal] Bad redirect Location from ${safeUrlForLog(currentUrl)}`);
            return null;
          }
          const blockedHop = fetchBlockReason(next);
          if (blockedHop) {
            console.warn(`[svg-terminal] Refused redirect to ${safeUrlForLog(next)}: ${blockedHop}`);
            return null;
          }
          currentHeaders = stripAuthIfCrossOrigin(currentHeaders, next);
          currentUrl = next;
          continue;
        }
        if (!response.ok) {
          void response.body?.cancel().catch(() => {});
          console.warn(`[svg-terminal] HTTP ${response.status} from ${safeUrlForLog(currentUrl)}`);
          return null;
        }
        return consume(response, controller.signal);
      }
      console.warn(`[svg-terminal] Too many redirects (>${MAX_REDIRECTS}) fetching ${safeUrlForLog(url)}`);
      return null;
    })()]);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    if (controller.signal.aborted || message.toLowerCase().includes('abort')) {
      console.warn(`[svg-terminal] Timeout after ${timeoutMs}ms fetching ${safeUrlForLog(url)}`);
    } else {
      console.warn(`[svg-terminal] Fetch failed for ${safeUrlForLog(url)}: ${message}`);
    }
    return null;
  } finally {
    clearTimeout(timer!);
  }
}

/**
 * Fetch response headers with a timeout. Callers consuming the returned body
 * manage their own deadline; fetchJson/fetchText include body consumption.
 */
export async function fetchWithTimeout(
  url: string,
  timeoutMs: number = DEFAULT_FETCH_TIMEOUT,
): Promise<Response | null> {
  return withTimedResponse(url, timeoutMs, async response => response);
}

/** Fetch JSON with one deadline covering redirects, headers, and body. */
export async function fetchJson<T = unknown>(
  url: string,
  timeoutMs: number = DEFAULT_FETCH_TIMEOUT,
  options?: RequestOptions,
): Promise<T | null> {
  return withTimedResponse(url, timeoutMs, async (response, signal) => {
    const text = await readCappedText(response, url, signal);
    if (text === null) return null;
    try {
      return JSON.parse(text) as T;
    } catch {
      console.warn(`[svg-terminal] Invalid JSON from ${safeUrlForLog(url)}`);
      return null;
    }
  }, options);
}

/** Fetch text with one deadline covering redirects, headers, and body. */
export async function fetchText(
  url: string,
  timeoutMs: number = DEFAULT_FETCH_TIMEOUT,
): Promise<string | null> {
  return withTimedResponse(url, timeoutMs, (response, signal) => readCappedText(response, url, signal));
}
