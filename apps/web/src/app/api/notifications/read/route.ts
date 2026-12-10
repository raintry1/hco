import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * Marks one notification — or all of them — as read for the signed-in user.
 *
 * `read_at` is the only column written, and row-level security keeps the scope
 * to the caller's own rows (notifications_update_own), so a crafted id can
 * never touch another account's notification.
 */
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let payload: unknown = null;
  try {
    payload = await req.json();
  } catch {
    payload = null;
  }

  const id =
    typeof (payload as Record<string, unknown> | null)?.id === 'string'
      ? ((payload as Record<string, unknown>).id as string).trim()
      : '';

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }

  let query = supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .is('read_at', null);

  if (id) query = query.eq('id', id);

  const { error } = await query;
  if (error) {
    return NextResponse.json(
      { error: 'Could not update notifications.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
