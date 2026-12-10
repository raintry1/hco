import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/admin';

// Reports whether the signed-in visitor is an admin so client components (the
// header user menu) can show an Admin link for them and nothing for everyone
// else.
//
// Deliberately returns a single boolean: no email, no role string, no admin
// allowlist, no error detail. The allowlist lives only in server-side env
// (ADMIN_EMAILS), so it can never be read out of the bundle or from here.
//
// Unauthenticated callers simply get { isAdmin: false } — the endpoint is not
// an oracle for anything.
export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAdminSession();

  return NextResponse.json(
    { isAdmin: Boolean(session) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
