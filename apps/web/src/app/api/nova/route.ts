import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/admin';
import {
  importChatHistory,
  loadChatHistory,
  saveChatTurn,
} from '@/lib/chat-history';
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

  return askHiveMind(session.user.id, query, history);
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

  const history = await loadChatHistory(session.user.id, NOVA.maxHistory);
  return askHiveMind(session.user.id, query, history);
}
