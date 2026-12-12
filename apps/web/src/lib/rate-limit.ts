/**
 * Quotas and concurrency control for the paid AI route.
 *
 * The upstream model costs money per call and Supabase has no built-in quota,
 * so a signed-in visitor could otherwise script thousands of requests and use
 * HiveMind as a free personal API. The endpoint cannot be made impossible to
 * automate (the browser itself must call it), but its damage can be bounded:
 *
 *   - several sliding windows per account (burst / hourly / daily),
 *   - one rolling budget for the whole site,
 *   - one in-flight generation per account, so parallel farming is rejected.
 *
 * State is per Node process: with PM2 cluster mode the effective ceiling is
 * roughly (workers x max). That is deliberate — it needs no extra service and
 * still caps abuse, while the global budget keeps the bill predictable.
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;

/**
 * Per-account ceilings. A normal reader sends a handful of questions per
 * session, so these are far above real usage while still useless for farming.
 */
export const CHAT_QUOTAS = {
  burst: { max: 12, windowMs: MINUTE },
  hourly: { max: 80, windowMs: HOUR },
  daily: { max: 200, windowMs: DAY },
} as const;

/** Site-wide ceiling, so one abusive account cannot drain the shared budget. */
const GLOBAL_BUDGET = { max: 400, windowMs: HOUR };

const MAX_KEYS = 5000;

const buckets = new Map<string, number[]>();

export type ChatQuotaScope = 'burst' | 'hourly' | 'daily' | 'global';

export interface QuotaResult {
  ok: boolean;
  scope?: ChatQuotaScope;
  /** Seconds until the window frees up (only when blocked). */
  retryAfter: number;
}

interface Window {
  key: string;
  scope: ChatQuotaScope;
  max: number;
  windowMs: number;
}

/** Reads (and prunes) one window without counting the current request. */
function inspect(window: Window, now: number) {
  const recent = (buckets.get(window.key) ?? []).filter((at) => at > now - window.windowMs);
  buckets.set(window.key, recent);

  if (recent.length >= window.max) {
    return {
      ok: false as const,
      retryAfter: Math.max(1, Math.ceil((recent[0] + window.windowMs - now) / 1000)),
    };
  }
  return { ok: true as const, retryAfter: 0 };
}

/** Counts the request in one window. */
function record(key: string, now: number) {
  const recent = buckets.get(key) ?? [];
  recent.push(now);
  buckets.set(key, recent);
}

function prune(now: number) {
  if (buckets.size <= MAX_KEYS) return;
  // Monthly buckets must survive: a search made two days ago still counts
  // against the provider's monthly allowance.
  buckets.forEach((hits, key) => {
    if (hits.length === 0 || hits[hits.length - 1] <= now - MONTH) buckets.delete(key);
  });
}

/**
 * Checks every quota window first and only then counts the request, so a
 * rejected call does not consume part of the allowance.
 */
export function takeChatQuota(userId: string): QuotaResult {
  const now = Date.now();

  const windows: Window[] = [
    { key: `chat:burst:${userId}`, scope: 'burst', ...CHAT_QUOTAS.burst },
    { key: `chat:hourly:${userId}`, scope: 'hourly', ...CHAT_QUOTAS.hourly },
    { key: `chat:daily:${userId}`, scope: 'daily', ...CHAT_QUOTAS.daily },
    { key: 'chat:global', scope: 'global', ...GLOBAL_BUDGET },
  ];

  for (const window of windows) {
    const verdict = inspect(window, now);
    if (!verdict.ok) {
      return { ok: false, scope: window.scope, retryAfter: verdict.retryAfter };
    }
  }

  for (const window of windows) record(window.key, now);
  prune(now);

  return { ok: true, retryAfter: 0 };
}

/**
 * Live-search budget. Each HiveMind question can trigger up to
 * `NOVA.maxToolSearches` provider calls and the free Tavily tier is 1,000
 * searches per month, so searches get their own ceilings on top of the chat
 * quota. Values are per Node process; with two PM2 workers the effective
 * ceiling is roughly double, which the monthly default still stays under.
 * When a budget is spent the model answers from its own knowledge instead.
 */
function envLimit(name: string, fallback: number): number {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : fallback;
}

export const SEARCH_QUOTAS = {
  userDaily: { max: envLimit('SEARCH_USER_DAILY_LIMIT', 15), windowMs: DAY },
  daily: { max: envLimit('SEARCH_DAILY_LIMIT', 60), windowMs: DAY },
  monthly: { max: envLimit('SEARCH_MONTHLY_LIMIT', 400), windowMs: MONTH },
} as const;

/** Counts one real tool/search run. Returns false when the budget is spent. */
export function takeSearchQuota(userId: string): boolean {
  const now = Date.now();

  const windows: Window[] = [
    { key: `search:user:${userId}`, scope: 'daily', ...SEARCH_QUOTAS.userDaily },
    { key: 'search:global:daily', scope: 'global', ...SEARCH_QUOTAS.daily },
    { key: 'search:global:monthly', scope: 'global', ...SEARCH_QUOTAS.monthly },
  ];

  for (const window of windows) {
    if (!inspect(window, now).ok) return false;
  }
  for (const window of windows) record(window.key, now);
  prune(now);

  return true;
}

const activeRuns = new Map<string, number>();

/**
 * Acquires the single generation slot for an account. Returns a release
 * function, or null when that account already has an answer in flight.
 * The release function is idempotent.
 */
export function beginChatRun(userId: string): (() => void) | null {
  if ((activeRuns.get(userId) ?? 0) >= 1) return null;
  activeRuns.set(userId, 1);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeRuns.delete(userId);
  };
}
