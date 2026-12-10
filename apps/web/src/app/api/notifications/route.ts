import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { NotificationRecord } from '@/lib/notifications';

/**
 * The signed-in user's own notifications, newest first, with the real unread
 * count. Row-level security scopes the query to rows addressed to the caller,
 * so this route can never read anyone else's notifications.
 *
 * Signed-out callers get an empty list rather than an error: the bell simply
 * does not render for them.
 */
export const dynamic = 'force-dynamic';

const FIELDS =
  'id, type, actor_name, actor_avatar, post_slug, post_title, comment_id, read_at, created_at';

const LIMIT = 20;

export async function GET() {
  const noStore = { headers: { 'Cache-Control': 'no-store' } };

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ notifications: [], unread: 0 }, noStore);
  }

  const [list, unread] = await Promise.all([
    supabase
      .from('notifications')
      .select(FIELDS)
      .order('created_at', { ascending: false })
      .limit(LIMIT),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null),
  ]);

  return NextResponse.json(
    {
      notifications: (list.data ?? []) as NotificationRecord[],
      unread: unread.count ?? 0,
    },
    noStore
  );
}
