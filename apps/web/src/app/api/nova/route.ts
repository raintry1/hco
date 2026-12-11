import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/admin';
import {
  importChatHistory,
  loadChatHistory,
  saveChatTurn,
} from '@/lib/chat-history';
import { takeRateLimit } from '@/lib/rate-limit';
import {
  NOVA,
  buildNovaMessages,
  describeNovaError,
  extractNovaText,
  type NovaTurn,
} from '@/lib/nova-config';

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
 * Assistant text carried by one upstream stream chunk. Only `delta.content` is
 * used: `delta.reasoning_content` is the model's private thinking and must not
 * be shown or stored.
 */
function readChunkText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return '';

  const choice = choices[0] as { delta?: unknown; text?: unknown } | null;
  if (!choice) return '';

  const delta = choice.delta;
  if (delta && typeof delta === 'object') {
    const content = (delta as { content?: unknown }).content;
    if (typeof content === 'string') return content;
  }
  // Legacy completions shape.
  if (typeof choice.text === 'string') return choice.text;
  return '';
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
    const upstream = await fetch(NOVA.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.HIVE_AI_MODEL?.trim() || NOVA.model,
        messages: buildNovaMessages(history, query),
        stream: false,
      }),
      signal: controller.signal,
      cache: 'no-store',
    });

    // Read the raw body first, then parse only if it actually is JSON.
    const raw = await upstream.text();
    let payload: unknown = raw;
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = raw;
    }

    const reply = extractNovaText(payload);

    if (!upstream.ok || !reply) {
      // Honest failure: the upstream message is passed on instead of a
      // fabricated answer.
      return NextResponse.json(
        {
          error: `AI request failed (${upstream.status}): ${describeNovaError(payload)}`,
        },
        { status: 502, headers: NO_STORE }
      );
    }

    // Persist the completed turn so the conversation survives this browser.
    // A storage failure is logged by the helper and never blocks the reply.
    await saveChatTurn(userId, query, reply);

    return NextResponse.json(
      { reply, identity: NOVA.identity, model: NOVA.model },
      { headers: NO_STORE }
    );
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    return NextResponse.json(
      {
        error: aborted
          ? 'The AI took too long to respond. Please try again.'
          : `AI request failed: ${err instanceof Error ? err.message : 'unknown error'}`,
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
async function streamHiveMind(
  userId: string,
  query: string,
  history: NovaTurn[],
  clientSignal: AbortSignal
) {
  const key = process.env.HIVE_AI_KEY?.trim();

  if (!key) {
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

  let upstream: Response;
  try {
    upstream = await fetch(NOVA.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model: process.env.HIVE_AI_MODEL?.trim() || NOVA.model,
        messages: buildNovaMessages(history, query),
        stream: true,
      }),
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (err) {
    clearTimeout(timer);
    clientSignal.removeEventListener('abort', abortUpstream);
    const aborted = err instanceof Error && err.name === 'AbortError';
    return NextResponse.json(
      {
        error: aborted
          ? 'The AI took too long to respond. Please try again.'
          : `AI request failed: ${err instanceof Error ? err.message : 'unknown error'}`,
      },
      { status: aborted ? 504 : 502, headers: NO_STORE }
    );
  }

  if (!upstream.ok || !upstream.body) {
    clearTimeout(timer);
    clientSignal.removeEventListener('abort', abortUpstream);
    const raw = await upstream.text().catch(() => '');
    let payload: unknown = raw;
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = raw;
    }
    return NextResponse.json(
      { error: `AI request failed (${upstream.status}): ${describeNovaError(payload)}` },
      { status: 502, headers: NO_STORE }
    );
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let full = '';

  const stream = new ReadableStream<Uint8Array>({
    async start(out) {
      let buffer = '';
      const send = (payload: unknown) => out.enqueue(sseFrame(payload));

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;

          // Chunk boundaries can split an event or a line, so keep the tail.
          buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n');

          let boundary = buffer.indexOf('\n\n');
          while (boundary !== -1) {
            const event = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);

            for (const line of event.split('\n')) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data:')) continue;
              const data = trimmed.slice(5).trim();
              if (!data || data === '[DONE]') continue;

              let parsed: unknown;
              try {
                parsed = JSON.parse(data);
              } catch {
                continue;
              }

              const text = readChunkText(parsed);
              if (!text) continue;
              full += text;
              send({ delta: text });
            }

            boundary = buffer.indexOf('\n\n');
          }
        }

        const reply = full.trim();
        if (!reply) {
          send({ error: 'The AI returned an empty response. Please try again.' });
        } else {
          // Same persistence as the non-streaming path.
          await saveChatTurn(userId, query, reply);
          send({ done: true, reply });
        }
      } catch (err) {
        const aborted = err instanceof Error && err.name === 'AbortError';
        send({
          error: aborted
            ? 'The AI took too long to respond. Please try again.'
            : `AI request failed: ${err instanceof Error ? err.message : 'unknown error'}`,
        });
      } finally {
        clearTimeout(timer);
        clientSignal.removeEventListener('abort', abortUpstream);
        try {
          out.close();
        } catch {
          // Already closed by the client disconnecting.
        }
        void reader.cancel().catch(() => {});
      }
    },
    cancel() {
      clearTimeout(timer);
      clientSignal.removeEventListener('abort', abortUpstream);
      controller.abort();
      void reader.cancel().catch(() => {});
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

  // Paid upstream: cap how often one account can call it.
  const limit = takeRateLimit(`nova:${session.user.id}`);
  if (!limit.ok) {
    return NextResponse.json(
      {
        error: `Too many messages in a short time. Please wait ${limit.retryAfter}s and try again.`,
      },
      {
        status: 429,
        headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfter) },
      }
    );
  }

  // Server-side history is the source of truth. When the account has none yet,
  // import the browser cache once so an existing conversation is not lost.
  let history = await loadChatHistory(session.user.id, NOVA.maxHistory);
  if (history.length === 0) {
    const incoming = readHistory(record.history);
    if (incoming.length > 0) {
      await importChatHistory(session.user.id, incoming, NOVA.maxHistory);
      history = incoming.slice(-NOVA.maxHistory);
    }
  }

  // The browser asks for SSE; plain callers (and GET) keep the JSON contract.
  return record.stream === true
    ? streamHiveMind(session.user.id, query, history, request.signal)
    : askHiveMind(session.user.id, query, history);
}

/** Same contract over GET (?q=…) so the endpoint can be checked with curl. */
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

  const limit = takeRateLimit(`nova:${session.user.id}`);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Too many messages in a short time. Please wait ${limit.retryAfter}s and try again.` },
      { status: 429, headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfter) } }
    );
  }

  const history = await loadChatHistory(session.user.id, NOVA.maxHistory);
  return askHiveMind(session.user.id, query, history);
}
