import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/admin';
import { clearChatHistory, loadChatHistoryForUi } from '@/lib/chat-history';

// Per-user HiveMind history. Scoped to the signed-in session: the browser only
// ever sees the caller's own messages, and deletion only touches their rows.
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers: NO_STORE });
  }

  const { messages, persisted } = await loadChatHistoryForUi(session.user.id);
  return NextResponse.json({ messages, persisted }, { headers: NO_STORE });
}

export async function DELETE() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers: NO_STORE });
  }

  const cleared = await clearChatHistory(session.user.id);
  return NextResponse.json({ ok: true, cleared }, { headers: NO_STORE });
}
