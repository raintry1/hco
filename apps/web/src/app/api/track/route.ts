import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminClient, createClient } from '@/lib/supabase/server';

/**
 * First-party analytics ingest.
 *
 * Privacy: stores only an opaque random session id (first-party httpOnly
 * cookie), the path, the referrer *hostname* and an optional active-time
 * duration. No IP address, no user agent, no full referrer URL.
 *
 * Writes use the service-role client, so an anonymous visitor can never insert
 * rows into analytics_events directly through PostgREST. Every response is
 * 204 and every failure is swallowed — analytics must never break a page.
 */

export const dynamic = 'force-dynamic';

const COOKIE_NAME = 'hc_sid';
const SESSION_RE = /^[a-f0-9-]{16,64}$/i;
const MAX_PATH_LENGTH = 300;
const MAX_DURATION_MS = 12 * 60 * 60 * 1000; // 12h upper bound per interval

function safePath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const path = value.trim();
  if (!path.startsWith('/') || path.length > MAX_PATH_LENGTH) return null;
  // Never track admin usage — it is not visitor analytics.
  if (path === '/admin' || path.startsWith('/admin/')) return null;
  return path;
}

function referrerHost(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  try {
    return new URL(value).hostname.slice(0, 200);
  } catch {
    return null;
  }
}

function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noContent();
  }

  const record =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {};

  const path = safePath(record.path);
  if (!path) return noContent();

  const eventType = record.type === 'duration' ? 'duration' : 'view';

  let durationMs: number | null = null;
  if (eventType === 'duration') {
    const parsed = Number(record.durationMs);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_DURATION_MS) {
      return noContent();
    }
    durationMs = Math.round(parsed);
    if (durationMs < 250) return noContent(); // ignore accidental blips
  }

  // Session id: reuse the first-party cookie, or mint one on first visit.
  const store = cookies();
  const existing = store.get(COOKIE_NAME)?.value;
  const isNewSession = !existing || !SESSION_RE.test(existing);
  const sessionId = isNewSession ? crypto.randomUUID() : existing;

  // Best-effort: attach the signed-in user id (nullable, never required).
  let userId: string | null = null;
  try {
    const {
      data: { user },
    } = await createClient().auth.getUser();
    userId = user?.id ?? null;
  } catch {
    userId = null;
  }

  try {
    const admin = createAdminClient();
    await admin.from('analytics_events').insert({
      session_id: sessionId,
      user_id: userId,
      path,
      referrer_host: referrerHost(record.referrer),
      event_type: eventType,
      duration_ms: durationMs,
    });
  } catch {
    // Never surface analytics failures to the visitor.
  }

  const res = noContent();
  if (isNewSession) {
    res.cookies.set(COOKIE_NAME, sessionId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return res;
}
