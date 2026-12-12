import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { getAdminSession } from '@/lib/admin';
import { sendCommentAlert } from '@/lib/email';
import {
  COMMENT_FIELDS,
  COMMENT_RATE_LIMIT,
  COMMENT_RATE_WINDOW_MS,
  sanitizeCommentBody,
  type CommentRecord,
} from '@/lib/comments';

/**
 * Creates a comment (or an admin reply) on a published post.
 *
 * All comment writes go through the server: the body is sanitized to plain
 * text, the author snapshot comes from the caller's own profile (never from the
 * request), posting is rate limited per user, and the resulting notification
 * rows are written with the service-role key. The comment row itself is written
 * with the caller's session, so row-level security remains the enforcement
 * boundary.
 */
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const record = (
    typeof payload === 'object' && payload !== null ? payload : {}
  ) as Record<string, unknown>;

  const postSlug = typeof record.postSlug === 'string' ? record.postSlug.trim() : '';
  const parentId =
    typeof record.parentId === 'string' && record.parentId.trim() !== ''
      ? record.parentId.trim()
      : null;
  const body = sanitizeCommentBody(record.body);

  if (!postSlug) {
    return NextResponse.json({ error: 'Missing post.' }, { status: 400 });
  }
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
    return NextResponse.json({ error: 'Sign in to comment.' }, { status: 401 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: 'Comments are temporarily unavailable.' },
      { status: 503 }
    );
  }

  // The post has to exist and be published.
  const { data: post } = await admin
    .from('posts')
    .select('slug, title')
    .eq('slug', postSlug)
    .eq('status', 'published')
    .maybeSingle();
  if (!post) {
    return NextResponse.json(
      { error: 'That post is no longer available.' },
      { status: 404 }
    );
  }

  // Rate limit: at most COMMENT_RATE_LIMIT comments per rolling minute.
  const since = new Date(Date.now() - COMMENT_RATE_WINDOW_MS).toISOString();
  const { count } = await admin
    .from('comments')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', since);
  if ((count ?? 0) >= COMMENT_RATE_LIMIT) {
    return NextResponse.json(
      { error: 'You are posting too fast — please wait a minute and try again.' },
      { status: 429 }
    );
  }

  // Replies are admin-only, which is what makes the "Admin" badge truthful and
  // keeps the notification model to the two events the product defines.
  if (parentId) {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Only admins can reply to a comment.' },
        { status: 403 }
      );
    }
    const { data: parent } = await admin
      .from('comments')
      .select('id, post_slug')
      .eq('id', parentId)
      .maybeSingle();
    if (!parent || parent.post_slug !== post.slug) {
      return NextResponse.json(
        { error: 'The comment you are replying to no longer exists.' },
        { status: 404 }
      );
    }
  }

  // Author identity: the caller's own profile row, never request data.
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, avatar_url, role')
    .eq('id', user.id)
    .maybeSingle();

  const displayName =
    (profile?.display_name ?? '').trim() ||
    user.email?.split('@')[0] ||
    'Hackers Colony Member';
  const avatarUrl =
    profile?.avatar_url ??
    (user.user_metadata?.avatar_url as string | undefined) ??
    (user.user_metadata?.picture as string | undefined) ??
    null;

  const { data: inserted, error } = await supabase
    .from('comments')
    .insert({
      post_slug: post.slug,
      user_id: user.id,
      parent_id: parentId,
      body,
      author_name: displayName,
      author_avatar: avatarUrl,
    })
    .select('id')
    .single();

  if (error || !inserted) {
    if (error?.code === '42P01') {
      return NextResponse.json(
        { error: 'Comments are not set up yet.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Could not save your comment. Please try again.' },
      { status: 500 }
    );
  }

  // Notifications for the real events only:
  //   top-level comment → every admin except the author
  //   admin reply       → the author of the comment being answered
  try {
    const commentId = inserted.id as string;
    const base = {
      actor_id: user.id,
      actor_name: displayName,
      actor_avatar: avatarUrl,
      post_slug: post.slug,
      post_title: (post.title as string | null) ?? '',
      comment_id: commentId,
    };

    if (parentId) {
      const { data: parent } = await admin
        .from('comments')
        .select('user_id')
        .eq('id', parentId)
        .maybeSingle();
      const recipient = parent?.user_id as string | undefined;
      if (recipient && recipient !== user.id) {
        await admin
          .from('notifications')
          .insert({ ...base, user_id: recipient, type: 'admin_reply' });
      }
    } else {
      const { data: admins } = await admin
        .from('profiles')
        .select('id')
        .eq('role', 'admin');
      const rows = (admins ?? [])
        .filter((row: { id: string }) => row.id !== user.id)
        .map((row: { id: string }) => ({
          ...base,
          user_id: row.id,
          type: 'post_comment',
        }));
      if (rows.length > 0) await admin.from('notifications').insert(rows);
    }
  } catch {
    // A notification failure must never lose the comment itself.
  }

  // Owner alert by email (hackerscolonynew@gmail.com by default). Members can
  // only write top-level comments — replies are admin-only — so this covers
  // exactly "a member posted something". Admin comments are skipped: they are
  // already visible in the admin panel and mailing them would be noise.
  // Fire-and-forget, so provider latency never delays the commenter's response.
  if (!parentId && (profile?.role as string | undefined) !== 'admin') {
    sendCommentAlert({
      postSlug: post.slug as string,
      postTitle:
        typeof post.title === 'string' ? post.title : (post.slug as string),
      authorName: displayName as string,
      authorEmail: user.email ?? null,
      authorCreatedAt: user.created_at ?? null,
      body,
    });
  }

  const { data: created } = await supabase
    .from('comments_public')
    .select(COMMENT_FIELDS)
    .eq('id', inserted.id)
    .maybeSingle();

  return NextResponse.json(
    { comment: (created ?? null) as CommentRecord | null },
    { status: 201 }
  );
}
