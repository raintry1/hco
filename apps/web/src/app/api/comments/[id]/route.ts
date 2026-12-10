import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  COMMENT_FIELDS,
  sanitizeCommentBody,
  type CommentRecord,
} from '@/lib/comments';

/**
 * Edits or deletes a single comment.
 *
 * Authorization is row-level security, not this handler: updates and deletes
 * run with the caller's session, so a user can only touch their own comment and
 * an admin can manage any comment (comments_update_own / comments_delete_own /
 * comments_admin_all). Editing re-sanitizes the body, so an edit can never smuggle
 * markup in after the fact.
 */
export const dynamic = 'force-dynamic';

async function loadComment(
  supabase: ReturnType<typeof createClient>,
  id: string
): Promise<CommentRecord | null> {
  const { data } = await supabase
    .from('comments_public')
    .select(COMMENT_FIELDS)
    .eq('id', id)
    .maybeSingle();
  return (data ?? null) as CommentRecord | null;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const body = sanitizeCommentBody(
    (payload as Record<string, unknown> | null)?.body
  );
  if (!body) {
    return NextResponse.json(
      { error: 'Your comment is empty after formatting (or too long).' },
      { status: 400 }
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in to edit a comment.' }, { status: 401 });
  }

  const { data: updated, error } = await supabase
    .from('comments')
    .update({ body })
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Could not update your comment. Please try again.' },
      { status: 500 }
    );
  }
  if (!updated) {
    return NextResponse.json(
      { error: 'You can only edit your own comment.' },
      { status: 403 }
    );
  }

  return NextResponse.json({ comment: await loadComment(supabase, id) });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in to delete a comment.' }, { status: 401 });
  }

  const { data: deleted, error } = await supabase
    .from('comments')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Could not delete the comment. Please try again.' },
      { status: 500 }
    );
  }
  if (!deleted) {
    return NextResponse.json(
      { error: 'You can only delete your own comment.' },
      { status: 403 }
    );
  }

  return NextResponse.json({ ok: true });
}
