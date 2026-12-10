import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/admin';
import {
  NOVA,
  buildNovaUrl,
  describeNovaError,
  extractNovaText,
} from '@/lib/nova-config';

// Server-side proxy for HiveMind.
//
// The browser only ever talks to this route: the Klyphic token is read from
// the server-only KLYPHIC_TOKEN env var here, injected into the upstream URL,
// and never returned to or required from the client. Same-origin calls also
// remove any CORS surface.
//
// The route mirrors the login wall on /nova — only the signed-in session can
// spend the shared AI quota.
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;
const MAX_QUERY_LENGTH = 2000;

async function askKlyphic(query: string) {
  const token = process.env.KLYPHIC_TOKEN?.trim();

  if (!token) {
    return NextResponse.json(
      { error: 'AI not configured yet (server is missing KLYPHIC_TOKEN).' },
      { status: 500, headers: NO_STORE }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NOVA.timeoutMs);

  try {
    const upstream = await fetch(buildNovaUrl(query, token), {
      signal: controller.signal,
      cache: 'no-store',
    });

    // The API may answer with a plain string or with a JSON object — read the
    // raw body first, then parse only if it actually is JSON.
    const raw = await upstream.text();
    let payload: unknown = raw;
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = raw;
    }

    const reply = extractNovaText(payload);

    if (!upstream.ok || !reply) {
      // Honest failure: the upstream message (e.g. "Invalid API Key") is passed
      // on instead of a fabricated answer.
      return NextResponse.json(
        {
          error: `AI request failed (${upstream.status}): ${describeNovaError(payload)}`,
        },
        { status: 502, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      { reply, identity: NOVA.identity, persona: NOVA.persona },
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

  return askKlyphic(query);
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

  return askKlyphic(query);
}
