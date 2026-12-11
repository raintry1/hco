import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { usableCookies } from '@/lib/supabase/cookies';

/**
 * Refreshes the Supabase auth session for every request and returns a
 * response carrying any updated session cookies.
 *
 * All public routes stay public — this only keeps the session alive so
 * visitors can read the website without any friction.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  // Skip session handling until Supabase is configured so the public site
  // stays accessible even without environment variables set.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return usableCookies(request.cookies.getAll());
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to
  // debug issues with users being randomly logged out.
  //
  // Calling getUser() refreshes the session automatically when it is about
  // to expire; the updated cookies are written via setAll above.
  //
  // A forged or truncated auth cookie makes Supabase's cookie decoder throw
  // ("Invalid UTF-8 sequence"). That used to bubble up as a 500 and also made
  // Next try to append headers after the response had started. Treating the
  // request as signed-out keeps every page and API healthy instead.
  try {
    await supabase.auth.getUser();
  } catch {
    // No usable session for this request; public routes still render.
  }

  return supabaseResponse;
}