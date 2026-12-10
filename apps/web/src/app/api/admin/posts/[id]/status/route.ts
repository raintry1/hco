import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdminForRoute } from '@/lib/admin';
import { setPostStatus, ApiError } from '@/lib/admin-posts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Publish / unpublish a post from the dashboard list.
 *
 * Deliberately narrow: it only accepts the status, so nothing else on the post
 * can be mutated through this path. Admin access is checked server-side and
 * the write runs under the admin's own session, so RLS is the final gate.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gated = await requireAdminForRoute();
  if ('response' in gated) return gated.response;

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: 'Invalid post id.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const status =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>).status
      : undefined;

  if (status !== 'draft' && status !== 'published') {
    return NextResponse.json(
      { error: 'Status must be "draft" or "published".' },
      { status: 400 }
    );
  }

  try {
    const post = await setPostStatus(gated.session.supabase, id, status);
    return NextResponse.json({ post });
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[api/admin/posts/status]', err);
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 });
  }
}
