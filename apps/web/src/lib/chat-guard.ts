/**
 * Request guard for the HiveMind endpoints.
 *
 * The chat UI runs in the browser, so the browser must be able to call
 * `/api/nova` while signed in. That means no server can make the endpoint
 * literally impossible to automate: anyone who owns a valid session can still
 * replay the same requests with a script. What this guard does is close the
 * cheap, high-value paths:
 *
 *   1. Other websites cannot embed/proxy the endpoint (Origin/Sec-Fetch-Site
 *      must belong to this site), so "copy the URL into my own frontend" fails.
 *   2. A bare HTTP client that simply copies the URL and the session cookie
 *      gets 403, because browsers always accompany these calls with
 *      Origin / Sec-Fetch-Site / Referer headers and plain scripts do not.
 *
 * The remaining surface (a signed-in user deliberately spoofing browser
 * headers) is bounded by the per-account quotas and the single-flight lock in
 * `rate-limit.ts`. Together these keep the paid upstream from being farmed.
 */

export interface GuardResult {
  ok: boolean;
  reason?: string;
}

/** Sec-Fetch-Site values a same-site browser call can carry. */
const SAFE_SITES = new Set(['same-origin', 'same-site', 'none']);

/** Extracts the lower-cased host (including a non-default port) from a URL. */
function urlHost(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * True when the request comes from this very site.
 *
 * Works behind nginx: `Host`/`X-Forwarded-Host` are the public host, and the
 * browser's `Origin`/`Referer` carry the same host, so no allow-list of
 * domains is needed (apex, www, IP and localhost all keep working).
 */
export function checkChatRequest(request: Request): GuardResult {
  const method = request.method.toUpperCase();
  const isRead = method === 'GET' || method === 'HEAD';

  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');
  const site = (request.headers.get('sec-fetch-site') ?? '').toLowerCase();

  const requestHost = (
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  // A cross-site browser request is never a legitimate chat call.
  if (site && !SAFE_SITES.has(site)) {
    return { ok: false, reason: 'Cross-origin requests are not allowed.' };
  }

  // If an Origin is present it must be this exact host. Browsers send Origin
  // on every POST/DELETE and on cross-origin GET.
  const originHost = urlHost(origin);
  if (originHost) {
    if (!requestHost || originHost !== requestHost) {
      return { ok: false, reason: 'Cross-origin requests are not allowed.' };
    }
    return { ok: true };
  }

  // Same-origin browser fetch/XHR. GET carries no Origin, so Sec-Fetch-Site is
  // the signal there. Only reads may be top-level navigations, and only reads
  // may come from a sibling subdomain (any POST from `same-site` would have
  // sent an Origin header, so it is not a real browser flow).
  if (site === 'same-origin' || (isRead && (site === 'same-site' || site === 'none'))) {
    return { ok: true };
  }
  if (site) {
    return { ok: false, reason: 'Requests must come from the Hackers Colony web app.' };
  }

  // Older browsers do not send Sec-Fetch-*; Referer is the fallback.
  const refererHost = urlHost(referer);
  if (refererHost && requestHost && refererHost === requestHost) {
    return { ok: true };
  }

  return { ok: false, reason: 'Requests must come from the Hackers Colony web app.' };
}
