-- ============================================================================
-- HiveMind chat messages — source metadata
--
-- Stores the web sources cited by an assistant turn (title + url) next to the
-- message, so the source chips reappear after a reload or on another device.
--
-- Additive and optional: the app detects a missing column and keeps saving the
-- message text without sources, so deploying before this migration is safe.
--
-- Apply with the Supabase SQL editor. Idempotent.
-- ============================================================================

alter table public.chat_messages
  add column if not exists metadata jsonb;

comment on column public.chat_messages.metadata is
  'Optional per-message metadata. Currently { "sources": [{ "title", "url" }] } for assistant turns that used the web search tool.';

-- No RLS change: the owner already reads their own rows, and only the service
-- role writes (there is still no INSERT/UPDATE policy).
