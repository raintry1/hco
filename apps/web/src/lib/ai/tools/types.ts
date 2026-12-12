/**
 * Tool framework types.
 *
 * A "tool" is something the model can ask the server to run before it writes
 * the final answer. Each tool owns its JSON schema (sent to the model), its own
 * input validation and its own provider call. The model never executes
 * anything: it only emits a function call, and `lib/ai/orchestrator.ts` runs the
 * matching tool on the server and feeds the result back.
 *
 * Adding a new tool = one file exporting a `ToolDefinition`, then register it in
 * `registry.ts`. Nothing else changes.
 */

/** Passed into every tool run. Aborts on client disconnect or request timeout. */
export interface ToolContext {
  signal: AbortSignal;
}

/** One normalized result row. Providers must map their payload into this shape. */
export interface ToolResultItem {
  title: string;
  url: string;
  snippet: string;
  publishedAt?: string;
}

/** Successful outcome of one tool run. */
export interface ToolExecution {
  /** Tool name, e.g. `web_search`. */
  tool: string;
  /** Backend that answered, e.g. `tavily` or `hco`. */
  provider: string;
  /** The exact query that was run. */
  query: string;
  results: ToolResultItem[];
  /**
   * Trusted text prepended to local-tool output (catalog page, official links,
   * totals). Never populated from the public web.
   */
  context?: string;
}

/** OpenAI `tools[]` entry for one function tool. */
export interface ToolSchema {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

/** A tool the model is allowed to call. */
export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON schema for the call arguments. */
  parameters: Record<string, unknown>;
  /**
   * `search` calls an external provider and consumes the live-search budget;
   * `local` reads bundled site data and costs nothing. Defaults to `search`.
   */
  kind?: 'search' | 'local';
  /** False when the server is not configured for this tool (e.g. no API key). */
  available: () => boolean;
  run: (input: unknown, context: ToolContext) => Promise<ToolExecution>;
}

/** A tool call emitted by the model. */
export interface ToolCall {
  id: string;
  name: string;
  /** Raw JSON string as produced by the model. */
  arguments: string;
}

export type ToolErrorCode = 'invalid_input' | 'unavailable' | 'upstream' | 'timeout' | 'empty';

/** Expected, reportable failure inside a tool. */
export class ToolError extends Error {
  readonly code: ToolErrorCode;

  constructor(code: ToolErrorCode, message: string) {
    super(message);
    this.name = 'ToolError';
    this.code = code;
  }
}
