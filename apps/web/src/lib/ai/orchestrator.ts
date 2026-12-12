import { NOVA, buildNovaMessages, describeNovaError, type NovaTurn } from '@/lib/nova-config';
import { takeSearchQuota } from '@/lib/rate-limit';
import { formatSearchResults } from './search-context';
import { formatLocalToolResults } from './tool-context';
import { availableTools, getTool, toolSchemas } from './tools/registry';
import { ToolError, type ToolCall } from './tools/types';

/**
 * HiveMind tool orchestrator.
 *
 * The upstream keeps no session and (on this worker) accepts a canonical
 * OpenAI tool exchange: assistant.tool_calls + role:"tool". The loop is:
 *
 *   1. Ask the model, with `web_search` offered. It either answers directly or
 *      emits a tool call with a query.
 *   2. Run the tool on the server (the model never executes anything), append
 *      the assistant tool call and the tool result to the transcript.
 *   3. Ask again. Repeat for a bounded number of searches.
 *   4. Once the search budget is used, answer with tools disabled so the model
 *      cannot keep searching forever.
 *
 * Streaming: text is forwarded as it arrives. A round that ends in a tool call
 * carries no user-visible text in practice (the model emits the call instead of
 * an answer), so the transcript is not duplicated. Reasoning tokens are never
 * shown or stored.
 */

export type StatusKind = 'thinking' | 'searching' | 'writing';

/** One cited source, as sent to the browser. */
export interface PublicSource {
  index: number;
  title: string;
  url: string;
  host: string;
}

export interface OrchestratorHooks {
  /** Progress line for the UI ("Searching the web…"). */
  onStatus?: (kind: StatusKind, message: string) => void;
  /** Cumulative source list, sent whenever a search adds results. */
  onSources?: (sources: PublicSource[]) => void;
  /** Answer text, token by token on the final round. */
  onDelta?: (text: string) => void;
}

export interface OrchestratorResult {
  reply: string;
  sources: PublicSource[];
  /** Number of tool runs actually executed. */
  searches: number;
}

interface UpstreamToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

type UpstreamMessage =
  | {
      role: 'system' | 'user' | 'assistant';
      content: string | null;
      tool_calls?: UpstreamToolCall[];
    }
  | { role: 'tool'; tool_call_id: string; name: string; content: string };

interface RoundOptions {
  tools: boolean;
  streamDeltas: boolean;
  maxTokens: number;
  signal: AbortSignal;
  onDelta?: (text: string) => void;
}

interface RoundResult {
  content: string;
  toolCalls: ToolCall[];
  finish: string | null;
  /** True when the content was already handed to `onDelta` live. */
  streamed: boolean;
}

function upstreamConfig(): { endpoint: string; model: string; key: string } | null {
  const key = process.env.HIVE_AI_KEY?.trim();
  if (!key) return null;
  return {
    endpoint: NOVA.endpoint,
    model: process.env.HIVE_AI_MODEL?.trim() || NOVA.model,
    key,
  };
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * One streamed completion. Parses SSE frames across chunk boundaries, collects
 * text and tool-call fragments, and ignores `reasoning_content`.
 */
async function streamRound(
  messages: UpstreamMessage[],
  options: RoundOptions
): Promise<RoundResult> {
  const config = upstreamConfig();
  if (!config) throw new Error('AI not configured yet (server is missing HIVE_AI_KEY).');

  const body: Record<string, unknown> = {
    model: config.model,
    messages,
    stream: true,
    max_tokens: options.maxTokens,
  };
  if (options.tools) {
    body.tools = toolSchemas();
    body.tool_choice = 'auto';
  }

  const response = await fetch(config.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.key}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(body),
    signal: options.signal,
    cache: 'no-store',
  });

  if (!response.ok || !response.body) {
    const raw = await response.text().catch(() => '');
    let payload: unknown = raw;
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = raw;
    }
    throw new Error(
      `AI request failed (${response.status}): ${describeNovaError(payload)}`
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const calls: Array<{ id: string; name: string; arguments: string }> = [];
  let content = '';
  let finish: string | null = null;
  let buffer = '';

  const consumeEvent = (event: string) => {
    for (const line of event.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === '[DONE]') continue;

      let payload: unknown;
      try {
        payload = JSON.parse(data);
      } catch {
        continue;
      }

      const choices = (payload as { choices?: unknown }).choices;
      if (!Array.isArray(choices) || choices.length === 0) continue;
      const choice = choices[0] as {
        delta?: unknown;
        finish_reason?: unknown;
      } | null;
      if (!choice) continue;

      const delta = choice.delta;
      if (delta && typeof delta === 'object') {
        const record = delta as { content?: unknown; tool_calls?: unknown };

        if (typeof record.content === 'string' && record.content) {
          content += record.content;
          if (options.streamDeltas) options.onDelta?.(record.content);
        }

        if (Array.isArray(record.tool_calls)) {
          for (const raw of record.tool_calls) {
            const part = raw as {
              index?: unknown;
              id?: unknown;
              function?: { name?: unknown; arguments?: unknown };
            };
            const index = typeof part.index === 'number' ? part.index : 0;
            const slot = (calls[index] ??= { id: '', name: '', arguments: '' });
            if (typeof part.id === 'string' && part.id) slot.id = part.id;
            if (typeof part.function?.name === 'string') slot.name += part.function.name;
            if (typeof part.function?.arguments === 'string') {
              slot.arguments += part.function.arguments;
            }
          }
        }
      }

      if (typeof choice.finish_reason === 'string') finish = choice.finish_reason;
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n');

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        consumeEvent(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
      }
    }

    // A provider may end without the final blank line; do not drop that frame.
    if (buffer.trim()) consumeEvent(buffer);
  } finally {
    void reader.cancel().catch(() => {});
  }

  const toolCalls: ToolCall[] = calls
    .filter((call) => call.name.trim().length > 0)
    .map((call) => ({
      id: call.id || `call-${Math.random().toString(36).slice(2, 10)}`,
      name: call.name,
      arguments: call.arguments || '{}',
    }));

  return {
    content,
    toolCalls,
    finish,
    streamed: options.streamDeltas && content.length > 0,
  };
}

interface ToolOutcome {
  content: string;
  sources: Array<{ title: string; url: string }>;
  /** Search tools consume the provider budget; local tools do not. */
  kind: 'search' | 'local';
}

/** Runs one tool call and always returns a string the model can read. */
async function runTool(
  userId: string,
  call: ToolCall,
  signal: AbortSignal
): Promise<ToolOutcome> {
  const tool = getTool(call.name);
  if (!tool) {
    return { content: `Error: unknown tool "${call.name}".`, sources: [], kind: 'local' };
  }
  if (!tool.available()) {
    return {
      content: `Error: "${call.name}" is not configured on this server.`,
      sources: [],
      kind: tool.kind ?? 'search',
    };
  }

  const kind = tool.kind ?? 'search';

  let input: unknown;
  try {
    input = call.arguments.trim() ? JSON.parse(call.arguments) : {};
  } catch {
    return { content: 'Error: tool arguments were not valid JSON.', sources: [], kind };
  }

  // Only live searches consume the provider budget: the free tier is small and
  // the per-account chat quota alone would allow too many lookups. Local tools
  // read bundled data and must stay available even when the budget is spent.
  if (kind === 'search' && !takeSearchQuota(userId)) {
    return {
      content:
        'Error: the daily live-search budget is exhausted. Answer from your own ' +
        'knowledge and tell the user the web check was unavailable.',
      sources: [],
      kind,
    };
  }

  try {
    const execution = await tool.run(input, { signal });
    return {
      content:
        kind === 'search'
          ? formatSearchResults(execution)
          : formatLocalToolResults(execution),
      sources: execution.results.map((result) => ({ title: result.title, url: result.url })),
      kind,
    };
  } catch (error) {
    const message = error instanceof ToolError ? error.message : 'unexpected tool failure';
    return {
      content:
        `Error: ${call.name} failed (${message}). Answer from your own knowledge ` +
        `${kind === 'search' ? 'and tell the user the web check failed.' : ''}`,
      sources: [],
      kind,
    };
  }
}

/** Maximum number of real tool runs per user question. */
const MAX_SEARCHES = NOVA.maxToolSearches;

/** Maximum sources shown and stored for one answer. */
const MAX_PUBLIC_SOURCES = 8;
/** Maximum sources from one site across all search rounds. */
const MAX_SOURCES_PER_HOST = 2;

export async function runHiveMind(input: {
  userId: string;
  history: NovaTurn[];
  query: string;
  signal: AbortSignal;
  hooks?: OrchestratorHooks;
}): Promise<OrchestratorResult> {
  const { userId, history, query, signal, hooks = {} } = input;

  const messages: UpstreamMessage[] = buildNovaMessages(history, query).map((message) => ({
    role: message.role,
    content: message.content,
  }));

  const sources: PublicSource[] = [];
  const seen = new Set<string>();
  const hasTools = availableTools().length > 0;
  let searches = 0;
  let toolRuns = 0;
  /** Local lookups do not use search budget, but still need a hard stop. */
  const MAX_TOOL_RUNS = MAX_SEARCHES + 4;

  hooks.onStatus?.('thinking', 'Thinking…');

  for (let round = 0; round < MAX_TOOL_RUNS + 2; round += 1) {
    const allowTools = hasTools && searches < MAX_SEARCHES && toolRuns < MAX_TOOL_RUNS;

    const result = await streamRound(messages, {
      tools: allowTools,
      streamDeltas: true,
      maxTokens: allowTools ? NOVA.maxPlanTokens : NOVA.maxAnswerTokens,
      signal,
      onDelta: hooks.onDelta,
    });

    const text = result.content.trim();
    if (text && result.toolCalls.length === 0) {
      // Deltas already reached the browser; nothing to replay.
      if (!result.streamed) hooks.onDelta?.(text);
      return { reply: text, sources, searches };
    }

    // No tool call (and no usable text): nothing more to try in this round.
    if (!allowTools || result.toolCalls.length === 0) break;

    const call = result.toolCalls[0];
    hooks.onStatus?.(
      'searching',
      call.name === 'web_search'
        ? 'Searching the web…'
        : call.name === 'hco_resources'
          ? 'Looking up Hackers Colony tools…'
          : 'Running a tool…'
    );

    messages.push({
      role: 'assistant',
      content: null,
      tool_calls: [
        {
          id: call.id,
          type: 'function',
          function: { name: call.name, arguments: call.arguments },
        },
      ],
    });

    const outcome = await runTool(userId, call, signal);

    messages.push({
      role: 'tool',
      tool_call_id: call.id,
      name: call.name,
      content: outcome.content,
    });

    if (outcome.sources.length > 0) {
      const perHost = new Map<string, number>();
      for (const existing of sources) {
        const host = existing.host;
        perHost.set(host, (perHost.get(host) ?? 0) + 1);
      }

      for (const item of outcome.sources) {
        if (sources.length >= MAX_PUBLIC_SOURCES) break;
        if (seen.has(item.url)) continue;

        const host = hostOf(item.url);
        // The 2-per-site cap exists to stop a search engine filling the list
        // with one domain. Catalog links are all on github.com, so local tools
        // are exempt and use the overall 8-source cap instead.
        if (
          outcome.kind === 'search' &&
          (perHost.get(host) ?? 0) >= MAX_SOURCES_PER_HOST
        ) {
          continue;
        }

        seen.add(item.url);
        perHost.set(host, (perHost.get(host) ?? 0) + 1);
        sources.push({
          index: sources.length + 1,
          title: item.title,
          url: item.url,
          host,
        });
      }
      hooks.onSources?.(sources.slice());
    }

    searches += outcome.kind === 'search' ? 1 : 0;
    toolRuns += 1;
  }

  // Budget used or the model produced nothing usable: ask one last time with
  // tools disabled, so the user still gets an answer instead of an error.
  hooks.onStatus?.('writing', 'Writing the answer…');
  messages.push({
    role: 'user',
    content:
      'Answer the question now using the conversation and any search or tool results above. ' +
      'Do not call tools.',
  });

  const final = await streamRound(messages, {
    tools: false,
    streamDeltas: true,
    maxTokens: NOVA.maxAnswerTokens,
    signal,
    onDelta: hooks.onDelta,
  });

  return { reply: final.content.trim(), sources, searches };
}
