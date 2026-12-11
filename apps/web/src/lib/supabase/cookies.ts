/**
 * Cookie hardening for Supabase auth.
 *
 * Supabase stores the session in `sb-<ref>-auth-token` (chunked into `.0`,
 * `.1`, … when it is large). Its decoder throws on values that are not valid
 * base64url-encoded JSON. A forged cookie such as `base64-forged` therefore
 * produced "Invalid UTF-8 sequence" errors on every request — and an unhandled
 * promise rejection in the auth client — even though the request should simply
 * be treated as signed out.
 *
 * `usableCookies` validates each auth-cookie group as a whole (chunks are only
 * meaningful concatenated) and silently drops anything that cannot be a real
 * session. Everything else passes through untouched.
 */

/** Supabase auth cookies are `sb-<ref>-auth-token` plus `.0`, `.1`… chunks. */
const AUTH_COOKIE = /^(sb-[a-z0-9]+-auth-token)(?:\.(\d+))?$/i;

/** True when a Supabase cookie value can actually be decoded into a session. */
function isDecodableAuthValue(value: string): boolean {
  // Older Supabase versions stored raw JSON here; leave those untouched.
  if (!value.startsWith('base64-')) return true;

  try {
    const base64 = value.slice('base64-'.length).replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);

    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    // Supabase stores the session as JSON; anything else cannot be a session.
    JSON.parse(decoded);
    return true;
  } catch {
    return false;
  }
}

interface CookieLike {
  name: string;
  value: string;
}

/** Drops auth-cookie groups that cannot be decoded, keeping everything else. */
export function usableCookies<T extends CookieLike>(cookies: T[]): T[] {
  const groups = new Map<string, { cookie: T; index: number }[]>();
  const kept: T[] = [];

  for (const cookie of cookies) {
    const match = AUTH_COOKIE.exec(cookie.name);
    if (!match) {
      kept.push(cookie);
      continue;
    }
    const list = groups.get(match[1]) ?? [];
    list.push({ cookie, index: match[2] ? Number(match[2]) : 0 });
    groups.set(match[1], list);
  }

  groups.forEach((list) => {
    const combined = list
      .sort((a, b) => a.index - b.index)
      .map((entry) => entry.cookie.value)
      .join('');

    if (isDecodableAuthValue(combined)) {
      for (const entry of list) kept.push(entry.cookie);
    }
  });

  return kept;
}
