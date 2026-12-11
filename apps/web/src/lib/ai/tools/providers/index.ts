import type { SearchProvider } from './search-provider';
import { createTavilyProvider } from './tavily';

/**
 * Resolves the configured search backend from server-only env vars.
 *
 * Returns null when nothing is configured, which is the normal state before the
 * key is set: HiveMind then answers without tools instead of failing. The key
 * is read here and nowhere else, so it can never leak to the browser.
 */
export function getSearchProvider(): SearchProvider | null {
  const provider = (process.env.SEARCH_PROVIDER ?? 'tavily').trim().toLowerCase();
  const tavilyKey = process.env.TAVILY_API_KEY?.trim();

  if (provider === 'tavily' && tavilyKey) return createTavilyProvider(tavilyKey);
  return null;
}
