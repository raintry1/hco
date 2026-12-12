import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/server';
import type { NovaTurn } from '@/lib/nova-config';

/**
 * Server-only persistence for HiveMind chat history.
 *
 * Rows live in public.chat_messages (see the migration) and are scoped to one
 * user. All writes go through the service-role client after the route has
 * validated the session; the browser never gets the service key.
 *
 * Every helper degrades gracefully when the table has not been applied yet:
 * the chat keeps working from memory, it just is not persisted. That keeps a
 * deploy safe even if the SQL editor step is done later.
 */

/** Newest messages kept per user; older rows are pruned. */
export const MAX_STORED_MESSAGES = 300;

/** Maximum characters accepted for one stored message. */
const MAX_CONTENT_LENGTH = 8000;

/** A source cited by an assistant turn, stored alongside it. */
export interface ChatSource {
  title: string;
  url: string;
}

/** Optional per-message metadata (currently the cited sources). */
export interface ChatTurnMetadata {
  sources?: ChatSource[];
}

let warned = false;

function db(): SupabaseClient | null {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

/** True when PostgREST reports the table/relation is missing. */
function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /does not exist|could not find the table|schema cache/i.test(error.message ?? '')
  );
}

/**
 * True when the optional `metadata` column has not been added yet. The chat
 * keeps working without it — only source chips are lost.
 */
function isMissingMetadataColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /metadata|column .* does not exist|schema cache/i.test(error.message ?? '')
  );
}

function warnOnce(error: { message?: string } | null) {
  if (warned) return;
  warned = true;
  console.warn(
    `[chat-history] Not persisting HiveMind history: ${error?.message ?? 'unknown error'}. ` +
      'Apply supabase/migrations/20261211120000_create_chat_messages.sql to enable it.'
  );
}

function clean(content: string): string {
  return content.trim().slice(0, MAX_CONTENT_LENGTH);
}

interface StoredRow {
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
  metadata?: unknown;
}

/** Defensive shape check for rows returned by PostgREST. */
function normalizeRows(data: unknown): StoredRow[] {
  if (!Array.isArray(data)) return [];

  const rows: StoredRow[] = [];
  for (const entry of data) {
    const row = entry as {
      role?: unknown;
      content?: unknown;
      created_at?: unknown;
      metadata?: unknown;
    };
    if ((row.role === 'user' || row.role === 'assistant') && typeof row.content === 'string') {
      rows.push({
        role: row.role,
        content: row.content,
        created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
        metadata: row.metadata,
      });
    }
  }
  return rows;
}

/** One message as returned to the chat UI. */
export interface UiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  metadata?: ChatTurnMetadata;
}

/** Keeps only well-formed source rows, so bad JSON cannot break the UI. */
function readSources(value: unknown): ChatSource[] {
  const raw = (value as { sources?: unknown } | null)?.sources;
  if (!Array.isArray(raw)) return [];

  const sources: ChatSource[] = [];
  for (const item of raw.slice(0, 8)) {
    const row = item as { title?: unknown; url?: unknown };
    if (typeof row?.title !== 'string' || typeof row?.url !== 'string') continue;
    if (row.url.length > 2048) continue;
    try {
      const url = new URL(row.url);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    } catch {
      continue;
    }
    sources.push({
      title: row.title.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200),
      url: row.url,
    });
  }
  return sources;
}

/** Newest `limit` turns in chronological order, for replay to the model. */
export async function loadChatHistory(
  userId: string,
  limit: number
): Promise<NovaTurn[]> {
  const supabase = db();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('chat_messages')
    .select('role, content')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);

  if (error) {
    if (!isMissingTable(error)) warnOnce(error);
    return [];
  }

  return normalizeRows(data)
    .reverse()
    .filter((row) => row.content.trim())
    .map((row) => ({
      role: row.role,
      content: row.content,
    }));
}

/**
 * Full conversation for the UI (oldest first). `persisted` is false when the
 * table is missing, so the client can keep showing its local cache instead of
 * wiping it.
 */
export async function loadChatHistoryForUi(userId: string): Promise<{
  messages: UiChatMessage[];
  persisted: boolean;
}> {
  const supabase = db();
  if (!supabase) return { messages: [], persisted: false };

  let rows: StoredRow[] | null = null;

  const withMetadata = await supabase
    .from('chat_messages')
    .select('role, content, created_at, metadata')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(MAX_STORED_MESSAGES);

  if (withMetadata.error && isMissingMetadataColumn(withMetadata.error)) {
    // Migration not applied yet: load the same rows without the extra column.
    const plain = await supabase
      .from('chat_messages')
      .select('role, content, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(MAX_STORED_MESSAGES);

    if (plain.error) {
      if (!isMissingTable(plain.error)) warnOnce(plain.error);
      return { messages: [], persisted: false };
    }
    rows = normalizeRows(plain.data);
  } else if (withMetadata.error) {
    if (!isMissingTable(withMetadata.error)) warnOnce(withMetadata.error);
    return { messages: [], persisted: false };
  } else {
    rows = normalizeRows(withMetadata.data);
  }

  return {
    messages: rows.map((row) => {
      const sources = readSources(row.metadata);
      return {
        role: row.role,
        content: row.content,
        createdAt: row.created_at ?? new Date().toISOString(),
        ...(sources.length > 0 ? { metadata: { sources } } : {}),
      };
    }),
    persisted: true,
  };
}

/** True when this user already has at least one stored turn. */
async function hasHistory(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('id')
    .eq('user_id', userId)
    .limit(1);

  if (error) {
    if (!isMissingTable(error)) warnOnce(error);
    return false;
  }
  return (data ?? []).length > 0;
}

/** Keeps only the newest MAX_STORED_MESSAGES rows for the user. */
async function trimHistory(supabase: SupabaseClient, userId: string): Promise<void> {
  const { data } = await supabase
    .from('chat_messages')
    .select('id')
    .eq('user_id', userId)
    .order('id', { ascending: false })
    .range(MAX_STORED_MESSAGES - 1, MAX_STORED_MESSAGES - 1)
    .maybeSingle();

  const cutoff = (data as { id?: number } | null)?.id;
  if (!cutoff) return;
  await supabase.from('chat_messages').delete().eq('user_id', userId).lt('id', cutoff);
}

/** Persists a completed user+assistant turn. Failure never breaks the reply. */
export async function saveChatTurn(
  userId: string,
  query: string,
  reply: string,
  metadata?: ChatTurnMetadata
): Promise<boolean> {
  const supabase = db();
  if (!supabase) return false;

  const question = clean(query);
  const answer = clean(reply);
  if (!question || !answer) return false;

  const userRow = { user_id: userId, role: 'user', content: question };
  const assistantRow: Record<string, unknown> = {
    user_id: userId,
    role: 'assistant',
    content: answer,
  };

  const sources = readSources(metadata);
  if (sources.length > 0) assistantRow.metadata = { sources };

  let { error } = await supabase.from('chat_messages').insert([userRow, assistantRow]);

  if (error && assistantRow.metadata && isMissingMetadataColumn(error)) {
    // Column not added yet: save the text, drop the source chips.
    delete assistantRow.metadata;
    ({ error } = await supabase.from('chat_messages').insert([userRow, assistantRow]));
  }

  if (error) {
    if (!isMissingTable(error)) warnOnce(error);
    return false;
  }

  await trimHistory(supabase, userId);
  return true;
}

/**
 * One-time migration of the browser's local cache: only runs when the account
 * has no stored history yet, and only keeps the last few turns.
 */
export async function importChatHistory(
  userId: string,
  turns: NovaTurn[],
  limit: number
): Promise<boolean> {
  const supabase = db();
  if (!supabase) return false;
  if (turns.length === 0) return false;
  if (await hasHistory(supabase, userId)) return false;

  const rows = turns
    .slice(-limit)
    .map((turn) => ({ user_id: userId, role: turn.role, content: clean(turn.content) }))
    .filter((row) => row.content.length > 0);

  if (rows.length === 0) return false;

  const { error } = await supabase.from('chat_messages').insert(rows);
  if (error) {
    if (!isMissingTable(error)) warnOnce(error);
    return false;
  }

  await trimHistory(supabase, userId);
  return true;
}

/** Deletes the user's whole conversation. */
export async function clearChatHistory(userId: string): Promise<boolean> {
  const supabase = db();
  if (!supabase) return false;

  const { error } = await supabase.from('chat_messages').delete().eq('user_id', userId);
  if (error) {
    if (!isMissingTable(error)) warnOnce(error);
    return false;
  }
  return true;
}
