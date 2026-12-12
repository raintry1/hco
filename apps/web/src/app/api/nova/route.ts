import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/admin';
import {
  importChatHistory,
  loadChatHistory,
  saveChatTurn,
} from '@/lib/chat-history';
import { checkChatRequest } from '@/lib/chat-guard';
import {
  beginChatRun,
  takeChatQuota,
  type ChatQuotaScope,
} from '@/lib/rate-limit';
import { NOVA, type NovaTurn } from '@/lib/nova-config';
import { runHiveMind, type PublicSource, type StatusKind } from '@/lib/ai/orchestrator';

// Server-side proxy for HiveMind.
//
// The browser only ever talks to this route: the upstream API key is read from
// the server-only HIVE_AI_KEY env var here, sent as a Bearer header, and never
// returned to or required from the client. Same-origin calls also remove any
// CORS surface, and the upstream session is stateless — callers replay the
// recent turns, so the conversation still feels continuous.
//
// The route mirrors the login wall on /hivemind — only the signed-in session
// can spend the shared AI quota.
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;
const MAX_QUERY_LENGTH = 2000;
const MAX_TURN_LENGTH = 4000;
const MAX_HISTORY_ITEMS = 24;

// Server-sent events need buffering disabled end to end: `no-transform` keeps
// proxies from compressing, and X-Accel-Buffering switches nginx's proxy buffer
// off so each token reaches the browser as it is generated.
const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
} as const;

const encoder = new TextEncoder();

/** One `data: {...}\n\n` frame for the browser. */
function sseFrame(payload: unknown): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
}

/**
 * Validates the replayed history. Only user/assistant turns with real text are
 * kept, so a crafted body cannot inject a system message or a huge payload.
 */
function readHistory(value: unknown): NovaTurn[] {
  if (!Array.isArray(value)) return [];

  const turns: NovaTurn[] = [];
  for (const item of value.slice(-MAX_HISTORY_ITEMS)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;

    const role =
      record.role === 'assistant' || record.role === 'nova'
        ? ('assistant' as const)
        : record.role === 'user'
          ? ('user' as const)
          : null;
    if (!role) continue;

    const raw = typeof record.content === 'string' ? record.content : record.text;
    const content = typeof raw === 'string' ? raw.trim().slice(0, MAX_TURN_LENGTH) : '';
    if (!content) continue;

    turns.push({ role, content });
  }
  return turns;
}

/**
 * JSON variant (no streaming). Runs the same tool loop as the SSE path, but
 * collects the answer instead of forwarding tokens. Used by GET callers and as
 * the fallback when the browser does not ask for a stream.
 */
async function askHiveMind(userId: string, query: string, history: NovaTurn[]) {
  const key = process.env.HIVE_AI_KEY?.trim();

  if (!key) {
    return NextResponse.json(
      { error: 'AI not configured yet (server is missing HIVE_AI_KEY).' },
      { status: 500, headers: NO_STORE }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NOVA.timeoutMs);

  try {
    const result = await runHiveMind({
      userId,
      history,
      query,
      signal: controller.signal,
    });

    if (!result.reply) {
      return NextResponse.json(
        { error: 'The AI returned an empty response. Please try again.' },
        { status: 502, headers: NO_STORE }
      );
    }

    // Persist the completed turn so the conversation survives this browser.
    // A storage failure is logged by the helper and never blocks the reply.
    await saveChatTurn(userId, query, result.reply, { sources: result.sources });

    return NextResponse.json(
      {
        reply: result.reply,
        sources: result.sources,
        identity: NOVA.identity,
        model: NOVA.model,
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    // Keep internal details (upstream status text, URLs) out of the response;
    // log them server-side where operators can see them.
    if (!aborted) console.error('[nova] request failed:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        error: aborted
          ? 'The AI took too long to respond. Please try again.'
          : 'The AI service is temporarily unavailable. Please try again.',
      },
      { status: aborted ? 504 : 502, headers: NO_STORE }
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Streaming variant: proxies the upstream SSE stream to the browser so the
 * answer is painted token by token, then persists the completed turn to the
 * account once the stream finishes. A failure before the stream starts still
 * returns a normal JSON error, so the client can show it on the pending bubble.
 */
function streamHiveMind(
  userId: string,
  query: string,
  history: NovaTurn[],
  clientSignal: AbortSignal,
  onFinished: () => void
) {
  const key = process.env.HIVE_AI_KEY?.trim();

  if (!key) {
    onFinished();
    return NextResponse.json(
      { error: 'AI not configured yet (server is missing HIVE_AI_KEY).' },
      { status: 500, headers: NO_STORE }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NOVA.timeoutMs);
  const abortUpstream = () => controller.abort();
  // Stop spending quota if the visitor closes the tab mid-answer.
  clientSignal.addEventListener('abort', abortUpstream);

  const stream = new ReadableStream<Uint8Array>({
    async start(out) {
      const send = (payload: unknown) => {
        try {
          out.enqueue(sseFrame(payload));
        } catch {
          // The browser disconnected; the abort handler stops the upstream.
        }
      };

      try {
        const result = await runHiveMind({
          userId,
          history,
          query,
          signal: controller.signal,
          hooks: {
            onStatus(kind: StatusKind, message: string) {
              send({ status: { kind, message } });
            },
            onSources(sources: PublicSource[]) {
              send({ sources });
            },
            onDelta(text: string) {
              send({ delta: text });
            },
          },
        });

        const reply = result.reply.trim();
        if (!reply) {
          send({ error: 'The AI returned an empty response. Please try again.' });
        } else {
          // Same persistence as the JSON path, plus the cited sources.
          await saveChatTurn(userId, query, reply, { sources: result.sources });
          send({ done: true, reply, sources: result.sources });
        }
      } catch (err) {
        const aborted = err instanceof Error && err.name === 'AbortError';
        // Same rule as the JSON path: details stay in the server log.
        if (!aborted) console.error('[nova] stream failed:', err instanceof Error ? err.message : err);
        send({
          error: aborted
            ? 'The AI took too long to respond. Please try again.'
            : 'The AI service is temporarily unavailable. Please try again.',
        });
      } finally {
        clearTimeout(timer);
        clientSignal.removeEventListener('abort', abortUpstream);
        onFinished();
        try {
          out.close();
        } catch {
          // Already closed by the client disconnecting.
        }
      }
    },
    cancel() {
      clearTimeout(timer);
      clientSignal.removeEventListener('abort', abortUpstream);
      onFinished();
      controller.abort();
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}

function validate(query: string): string | null {
  if (!query) return 'Ask a question first.';
  if (query.length > MAX_QUERY_LENGTH) {
    return `Question is too long (max ${MAX_QUERY_LENGTH} characters).`;
  }
  return null;
}

/** 403 for callers that are not this site's browser app (see chat-guard). */
function rejectForeignRequest(reason: string) {
  return NextResponse.json({ error: reason }, { status: 403, headers: NO_STORE });
}

/** Friendly copy per quota window — no internal numbers leaked. */
function quotaMessage(scope: ChatQuotaScope): string {
  switch (scope) {
    case 'burst':
      return 'You are sending messages too quickly. Please wait a moment and try again.';
    case 'hourly':
      return 'Hourly HiveMind limit reached. Please try again later.';
    case 'daily':
      return 'Daily HiveMind limit reached. Please come back tomorrow.';
    default:
      return 'HiveMind is very busy right now. Please try again in a few minutes.';
  }
}

function rejectQuota(scope: ChatQuotaScope, retryAfter: number) {
  return NextResponse.json(
    { error: quotaMessage(scope) },
    { status: 429, headers: { ...NO_STORE, 'Retry-After': String(retryAfter) } }
  );
}

/** Shared gate: signed-in + real browser call + quota + free generation slot. */
function admit(request: Request, userId: string) {
  const guard = checkChatRequest(request);
  if (!guard.ok) {
    return { response: rejectForeignRequest(guard.reason ?? 'Request rejected.') };
  }

  const quota = takeChatQuota(userId);
  if (!quota.ok) {
    return { response: rejectQuota(quota.scope ?? 'global', quota.retryAfter) };
  }

  const release = beginChatRun(userId);
  if (!release) {
    return {
      response: NextResponse.json(
        { error: 'Please wait for the current answer to finish before asking again.' },
        { status: 429, headers: { ...NO_STORE, 'Retry-After': '5' } }
      ),
    };
  }

  return { release };
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers: NO_STORE });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400, headers: NO_STORE });
  }

  const record = (body ?? {}) as Record<string, unknown>;
  const raw = typeof record.message === 'string' ? record.message : record.q;
  const query = typeof raw === 'string' ? raw.trim() : '';

  const invalid = validate(query);
  if (invalid) {
    return NextResponse.json({ error: invalid }, { status: 400, headers: NO_STORE });
  }

  // Browser-origin check, quotas and the single-flight lock all happen here.
  const admitted = admit(request, session.user.id);
  if ('response' in admitted) return admitted.response;
  const release = admitted.release;

  // Server-side history is the source of truth. When the account has none yet,
  // import the browser cache once so an existing conversation is not lost.
  let history: NovaTurn[] = [];
  try {
    history = await loadChatHistory(session.user.id, NOVA.maxHistory);
    if (history.length === 0) {
      const incoming = readHistory(record.history);
      if (incoming.length > 0) {
        await importChatHistory(session.user.id, incoming, NOVA.maxHistory);
        history = incoming.slice(-NOVA.maxHistory);
      }
    }
  } catch {
    // Never leave the single-flight slot held after an unexpected storage error.
    release();
    return NextResponse.json(
      { error: 'Could not load your conversation. Please try again.' },
      { status: 500, headers: NO_STORE }
    );
  }

  // The browser asks for SSE; plain callers (and GET) keep the JSON contract.
  if (record.stream === true) {
    try {
      return streamHiveMind(session.user.id, query, history, request.signal, release);
    } catch {
      release();
      return NextResponse.json(
        { error: 'The AI request could not be started. Please try again.' },
        { status: 502, headers: NO_STORE }
      );
    }
  }

  try {
    return await askHiveMind(session.user.id, query, history);
  } finally {
    release();
  }
}

/** Same contract over GET (?q=…) for the JSON fallback. */
export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers: NO_STORE });
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') ?? '').trim();

  const invalid = validate(query);
  if (invalid) {
    return NextResponse.json({ error: invalid }, { status: 400, headers: NO_STORE });
  }

  const admitted = admit(request, session.user.id);
  if ('response' in admitted) return admitted.response;
  const release = admitted.release;

  try {
    const history = await loadChatHistory(session.user.id, NOVA.maxHistory);
    return await askHiveMind(session.user.id, query, history);
  } catch {
    return NextResponse.json(
      { error: 'The AI request could not be completed. Please try again.' },
      { status: 502, headers: NO_STORE }
    );
  } finally {
    release();
  }
}
