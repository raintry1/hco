import { getSearchProvider } from './providers';
import { ToolError, type ToolDefinition, type ToolResultItem } from './types';

/**
 * `web_search` — the first HiveMind tool.
 *
 * The model decides the query; this module validates it, checks the in-memory
 * cache, and calls the configured provider. Results are normalized and bounded
 * (5 rows, 500-char snippets) before anything is sent back to the model.
 */

const MAX_QUERY_LENGTH = 300;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 120;

interface CacheEntry {
  at: number;
  results: ToolResultItem[];
}

const cache = new Map<string, CacheEntry>();

function cacheKey(query: string): string {
  return query.toLowerCase().replace(/\s+/g, ' ').trim();
}

function readCache(key: string): ToolResultItem[] | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.results;
}

function writeCache(key: string, results: ToolResultItem[]): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(key, { at: Date.now(), results });
}

function readQuery(input: unknown): string {
  if (!input || typeof input !== 'object') {
    throw new ToolError('invalid_input', 'web_search expects an object with a "query" field.');
  }
  const raw = (input as { query?: unknown }).query;
  const query = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';

  if (!query) throw new ToolError('invalid_input', 'web_search needs a non-empty query.');
  if (query.length > MAX_QUERY_LENGTH) {
    throw new ToolError('invalid_input', `web_search query is longer than ${MAX_QUERY_LENGTH} characters.`);
  }
  return query;
}

/** At most this many results from one host, so one site cannot fill the list. */
const MAX_PER_HOST = 2;
const MAX_RESULTS = 5;
const MAX_URL = 2048;

/**
 * Deduplicates by canonical URL and caps results per host. Without this, a
 * query like "rea github" used to return five near-identical pages from the
 * same domain, which wasted context and looked broken in the source list.
 */
function diversify(results: ToolResultItem[]): ToolResultItem[] {
  const seen = new Set<string>();
  const perHost = new Map<string, number>();
  const out: ToolResultItem[] = [];

  for (const item of results) {
    if (typeof item.url !== 'string' || item.url.length > MAX_URL) continue;

    let url: URL;
    try {
      url = new URL(item.url);
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    url.hash = '';

    const canonical = url.toString();
    if (seen.has(canonical)) continue;

    // Treat www.example.com and example.com as one site for the cap.
    const host = url.host.replace(/^www\./, '');
    const used = perHost.get(host) ?? 0;
    if (used >= MAX_PER_HOST) continue;

    seen.add(canonical);
    perHost.set(host, used + 1);
    out.push({ ...item, url: canonical });
    if (out.length >= MAX_RESULTS) break;
  }

  return out;
}

export const webSearchTool: ToolDefinition = {
  name: 'web_search',
  description:
    'Search the live web and return the most relevant results with title, url and snippet. ' +
    'Use this for current facts, recent news, releases, prices or anything that may have changed.',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'A focused search query, like a search engine query.',
      },
    },
    required: ['query'],
    additionalProperties: false,
  },

  available(): boolean {
    return getSearchProvider() !== null;
  },

  async run(input, context) {
    const query = readQuery(input);
    const provider = getSearchProvider();
    if (!provider) {
      throw new ToolError('unavailable', 'Web search is not configured on the server.');
    }

    const key = cacheKey(query);
    const cached = readCache(key);
    if (cached) {
      return { tool: 'web_search', provider: provider.id, query, results: cached };
    }

    const results = await provider.search(query, context.signal);
    if (results.length === 0) {
      throw new ToolError('empty', 'The web search returned no usable results.');
    }

    const diverse = diversify(results);
    writeCache(key, diverse);
    return { tool: 'web_search', provider: provider.id, query, results: diverse };
  },
};
