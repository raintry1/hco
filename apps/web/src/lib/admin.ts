import { NextResponse } from 'next/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createClient, createAdminClient } from '@/lib/supabase/server';

/**
 * Server-only admin helpers. Authorization is ultimately enforced by Supabase
 * RLS (is_admin()); these helpers gate the UI/route layer for good UX.
 *
 * The service-role key is used in exactly one narrow place — promoting a
 * allowlisted email to role = 'admin' when it signs in (see ensureAdminRole).
 * It never leaves the server, and no browser code ever sees the allowlist.
 */

export interface AdminSession {
  supabase: SupabaseClient;
  user: User;
}

/**
 * Emails allowed to hold the admin role, read from the server-only ADMIN_EMAILS
 * env var (comma-separated, case-insensitive).
 *
 * Deliberately NOT a NEXT_PUBLIC_ variable: this list must never be inlined
 * into the client bundle, or any visitor could read who the admins are.
 */
export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/** True when the email is on the server-side admin allowlist. */
export function isAllowlistedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}

/** Current session user + server client, or null when signed out. */
export async function getSessionUser(): Promise<AdminSession | null> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    return { supabase, user };
  } catch {
    // Corrupt/forged cookies must read as "signed out", never as a 500.
    return null;
  }
}

/** True when the given user's profile row has role = 'admin'. */
export async function isAdminUser(
  supabase: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();
  return data?.role === 'admin';
}

/**
 * Grants the admin role to an allowlisted email and reports whether the user
 * now holds it. Server-only: the write goes through the service-role client so
 * a normal user can never promote themselves.
 *
 * Only ever promotes — it never touches any other user's role, so nothing a
 * non-allowlisted visitor does here can change their own access.
 */
export async function ensureAdminRole(
  supabase: SupabaseClient,
  user: User
): Promise<boolean> {
  if (!isAllowlistedAdminEmail(user.email)) return false;
  if (await isAdminUser(supabase, user.id)) return true;

  try {
    const admin = createAdminClient();
    const { data: updated, error } = await admin
      .from('profiles')
      .update({ role: 'admin' })
      .eq('id', user.id)
      .select('id');
    if (error) return false;
    if (updated && updated.length > 0) return true;

    // Accounts created before the profile trigger existed have no profiles row
    // at all, so the UPDATE above matches nothing while still reporting
    // success. Create the row instead, otherwise the panel would open but every
    // write would be refused by RLS (is_admin() reads profiles.role).
    const meta = (user.user_metadata ?? {}) as {
      full_name?: string;
      name?: string;
      avatar_url?: string;
      picture?: string;
    };
    const { error: insertError } = await admin.from('profiles').insert({
      id: user.id,
      display_name:
        meta.full_name || meta.name || (user.email ?? '').split('@')[0] || 'Member',
      avatar_url: meta.avatar_url || meta.picture || null,
      role: 'admin',
    });
    return !insertError;
  } catch {
    // Service-role key missing or the write failed — treat as non-admin
    // rather than failing open.
    return false;
  }
}

/**
 * Resolves admin access for a signed-in user.
 *
 * Two conditions must both hold:
 *   1. the email is on the server-side ADMIN_EMAILS allowlist, and
 *   2. the profiles row carries role = 'admin'.
 *
 * Allowlisted emails are promoted on demand, so a new admin needs no manual
 * database edit. Non-allowlisted users are rejected even if a stale
 * role = 'admin' row exists, which keeps the env var the single source of
 * truth. With no allowlist configured at all we fall back to the database
 * role alone, so an unset variable can never lock everyone out.
 */
async function hasAdminAccess(session: AdminSession): Promise<boolean> {
  if (getAdminEmails().length === 0) {
    return isAdminUser(session.supabase, session.user.id);
  }
  if (!isAllowlistedAdminEmail(session.user.email)) return false;
  return ensureAdminRole(session.supabase, session.user);
}

/** Session + admin role, or null (used by pages to redirect to /login). */
export async function getAdminSession(): Promise<AdminSession | null> {
  const session = await getSessionUser();
  if (!session) return null;
  if (!(await hasAdminAccess(session))) return null;
  return session;
}

/**
 * Route-handler gate. Returns the admin session, or a ready-made 401/403
 * NextResponse. Authorization is still ultimately enforced by RLS on every
 * write below — this only produces friendly error codes.
 */
export async function requireAdminForRoute(): Promise<
  | { session: AdminSession }
  | { response: NextResponse }
> {
  const session = await getSessionUser();
  if (!session) {
    return {
      response: NextResponse.json({ error: 'Sign in required.' }, { status: 401 }),
    };
  }
  if (!(await hasAdminAccess(session))) {
    return {
      response: NextResponse.json(
        { error: 'Admin access required.' },
        { status: 403 }
      ),
    };
  }
  return { session };
}
