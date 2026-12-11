import { ToolError, type ToolResultItem } from '../types';
import type { SearchProvider } from './search-provider';

/**
 * Tavily search adapter.
 *
 * Tavily returns `{ results: [{ title, url, content, score, published_date? }] }`.
 * We keep only what the answer needs: title, url and a bounded snippet. URLs
 * that are not http(s) are dropped, so a malicious payload cannot smuggle a
 * `javascript:` or `file:` link into the source cards.
 */

const ENDPOINT = 'https://api.tavily.com/search';
const MAX_RESULTS = 5;
const MAX_SNIPPET = 500;
const REQUEST_TIMEOUT_MS = 8000;

interface TavilyResult {
  title?: unknown;
  url?: unknown;
  content?: unknown;
  published_date?: unknown;
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function createTavilyProvider(apiKey: string): SearchProvider {
  return {
    id: 'tavily',

    async search(query: string, signal: AbortSignal): Promise<ToolResultItem[]> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      const forwardAbort = () => controller.abort();
      signal.addEventListener('abort', forwardAbort);

      try {
        const response = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query,
            search_depth: 'basic',
            max_results: MAX_RESULTS,
            include_answer: false,
            include_raw_content: false,
          }),
          signal: controller.signal,
          cache: 'no-store',
        });

        if (!response.ok) {
          throw new ToolError('upstream', `search provider returned HTTP ${response.status}`);
        }

        const payload: unknown = await response.json().catch(() => null);
        const rows = (payload as { results?: unknown } | null)?.results;
        if (!Array.isArray(rows)) return [];

        const seen = new Set<string>();
        const results: ToolResultItem[] = [];

        for (const row of rows) {
          const item = row as TavilyResult;
          const url = safeUrl(item.url);
          if (!url || seen.has(url)) continue;

          const title = cleanText(item.title, 200) || new URL(url).host;
          const snippet = cleanText(item.content, MAX_SNIPPET);
          if (!snippet) continue;

          seen.add(url);
          results.push({
            title,
            url,
            snippet,
            publishedAt: cleanText(item.published_date, 40) || undefined,
          });
          if (results.length >= MAX_RESULTS) break;
        }

        return results;
      } catch (error) {
        if (error instanceof ToolError) throw error;
        const aborted = error instanceof Error && error.name === 'AbortError';
        throw new ToolError(
          aborted ? 'timeout' : 'upstream',
          aborted ? 'search timed out' : 'search provider is unreachable'
        );
      } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', forwardAbort);
      }
    },
  };
}
