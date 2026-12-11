import type { ToolResultItem } from '../types';

/**
 * Contract every search backend implements. Only `tavily.ts` ships today; a new
 * provider is a new file plus one branch in `providers/index.ts`.
 */
export interface SearchProvider {
  /** Stable id stored with results and surfaced in the UI. */
  id: string;
  /** Runs one query. Must throw `ToolError` on failure. */
  search(query: string, signal: AbortSignal): Promise<ToolResultItem[]>;
}
