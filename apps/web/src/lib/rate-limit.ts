/**
 * Tiny in-memory rate limiter for the paid AI route.
 *
 * The upstream model costs money per call and there is no per-user quota in
 * Supabase, so a signed-in visitor could otherwise script thousands of requests.
 * A sliding window per user caps that without any extra infrastructure.
 *
 * Notes:
 * - State is per Node process. With PM2 cluster mode the effective ceiling is
 *   roughly (workers x max), which is acceptable for abuse protection.
 * - The map is pruned whenever it grows, so memory stays bounded.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 40;
const MAX_KEYS = 5000;

const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the oldest request leaves the window (only when blocked). */
  retryAfter: number;
}

export function takeRateLimit(
  key: string,
  max = MAX_REQUESTS,
  windowMs = WINDOW_MS
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;

  const recent = (buckets.get(key) ?? []).filter((at) => at > cutoff);

  if (recent.length >= max) {
    buckets.set(key, recent);
    const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
    return { ok: false, retryAfter };
  }

  recent.push(now);
  buckets.set(key, recent);

  if (buckets.size > MAX_KEYS) {
    buckets.forEach((hits, candidate) => {
      if (hits.length === 0 || hits[hits.length - 1] <= cutoff) buckets.delete(candidate);
    });
  }

  return { ok: true, retryAfter: 0 };
}
