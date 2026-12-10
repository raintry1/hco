/**
 * Nova AI configuration.
 *
 * One place to change how HiveMind talks to the Klyphic API: endpoint, query
 * params, persona, timeout and response-shape handling. Nothing here is
 * secret — the API token lives in the server-only `KLYPHIC_TOKEN` env var and
 * is read inside the route handler (/api/nova), never in this file.
 */

export const NOVA = {
  /** Displayed name in the UI. */
  name: 'HiveMind',
  /** Signature identity of the assistant. */
  identity: 'Hackers Colony AI',

  /** Upstream AI endpoint (called server-side only). */
  endpoint: 'https://apis.klyphic.in/klygen',
  /** The `persona` query param value. */
  persona: 'uncensored',

  /** Give slow generations room to finish. */
  timeoutMs: 90_000,

  /**
   * The behaviour HiveMind is expected to show. Kept verbatim as product copy —
   * it drives the welcome message and the starter prompts in the UI, while the
   * upstream `persona` param selects the model behaviour server-side.
   */
  personaPrompt: [
    'Answer clearly, factually, and directly.',
    'If it does not know something, say so honestly — never fabricate.',
    'Reply in English by default. If the user writes in Hindi or Hinglish, answer in that language instead.',
    'Friendly, positive tone. Never use emojis in a reply.',
  ],
} as const;

/** Starter prompts shown above the composer. */
export const NOVA_STARTERS = [
  'What is SSRF?',
  'How do I install Kali NetHunter in Termux?',
  'How does OTP bypass work?',
  'How do I start bug bounty hunting as a beginner?',
  'How can I stay safe from phishing attacks?',
] as const;

/** localStorage key for the current chat session. */
export const NOVA_HISTORY_KEY = 'hco-nova-chat-v1';

/**
 * Keys an upstream JSON object may use for the assistant text. Klyphic may
 * answer with a plain string or with an object, so both are handled.
 */
export const NOVA_TEXT_KEYS = [
  'reply',
  'response',
  'message',
  'text',
  'content',
  'answer',
  'output',
  'result',
  'data',
] as const;

/** Builds the upstream URL with exactly: q, token, persona. */
export function buildNovaUrl(query: string, token: string): string {
  const url = new URL(NOVA.endpoint);
  url.searchParams.set('q', query);
  url.searchParams.set('token', token);
  url.searchParams.set('persona', NOVA.persona);
  return url.toString();
}

/**
 * Pulls the assistant text out of an upstream payload that may be a plain
 * string or an object. Returns null when nothing usable is present.
 */
export function extractNovaText(data: unknown): string | null {
  if (typeof data === 'string') {
    const text = data.trim();
    return text || null;
  }

  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    for (const key of NOVA_TEXT_KEYS) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
      // Some shapes nest the payload one level deeper, e.g. { data: { text } }.
      if (value && typeof value === 'object') {
        const nested = extractNovaText(value);
        if (nested) return nested;
      }
    }
    if (typeof record.error === 'string' && record.error.trim()) {
      return null;
    }
  }

  return null;
}

/** Human-readable upstream failure, used for honest error surfaces. */
export function describeNovaError(data: unknown): string {
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    for (const key of ['error', 'message', 'detail', 'reason']) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return JSON.stringify(data).slice(0, 300);
  }
  if (typeof data === 'string' && data.trim()) return data.trim().slice(0, 300);
  return 'unknown upstream error';
}
