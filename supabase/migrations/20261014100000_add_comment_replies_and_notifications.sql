-- ============================================================================
-- Phase 4 — blog comments (admin replies) + in-app notifications
--
-- Adds:
--   1. public.comments.parent_id      — a reply points at the comment it answers
--   2. public.notifications           — real, per-user notification rows
--   3. public.comments_public (view)  — comments joined to the author's real
--      profile, including their role, so the UI can render a role-checked
--      "Admin" badge instead of a hardcoded label
--
-- Writes to notifications never come from a browser: the site's own
-- /api/comments route writes them with the service-role key after validating
-- the comment. There is deliberately no INSERT policy, so a client cannot
-- fabricate a notification.
--
-- Apply with the Supabase SQL editor / management API. Idempotent: safe to run
-- twice.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. comments.parent_id — threaded replies
-- ----------------------------------------------------------------------------
alter table public.comments
  add column if not exists parent_id uuid
    references public.comments (id) on delete cascade;

comment on column public.comments.parent_id is
  'Set on an admin reply: the comment being answered. NULL for a top-level comment.';

create index if not exists comments_parent_id_idx
  on public.comments (parent_id);

-- ----------------------------------------------------------------------------
-- 2. notifications
--
-- One row per real event, for one recipient. The actor is stored as a display
-- snapshot (name + avatar at the time of the event) so the list renders without
-- joining across schemas and never shows a stale/incorrect identity.
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid (),
  -- Recipient.
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Who caused the event (NULL if that account is later deleted).
  actor_id uuid references auth.users (id) on delete set null,
  actor_name text not null default '',
  actor_avatar text,
  -- 'post_comment'  → an admin is told a user commented on a post
  -- 'admin_reply'   → a user is told an admin replied to their comment
  type text not null check (type in ('post_comment', 'admin_reply')),
  -- The post the event happened on (slug is how comments are keyed).
  post_slug text not null,
  post_title text not null default '',
  comment_id uuid references public.comments (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now ()
);

comment on table public.notifications is
  'Per-user in-app notifications. Written only by the trusted server route (service role).';

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id)
  where read_at is null;

alter table public.notifications enable row level security;

-- The recipient can read their own rows.
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications
  for select
  to authenticated
  using (auth.uid () = user_id);

-- The recipient can mark their own rows as read (read_at only — the row's
-- identity columns are unchanged by the route, and RLS keeps the scope to
-- rows the caller owns).
drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications
  for update
  to authenticated
  using (auth.uid () = user_id)
  with check (auth.uid () = user_id);

-- No INSERT/DELETE policy on purpose: only the service-role key (used by
-- /api/comments and the read route) can write rows.
revoke insert, delete on public.notifications from anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. comments_public — comments + the author's real profile role
--
-- A definer view (like profiles_public): it runs with the owner's privileges,
-- so it can read profiles.role, but it exposes only the columns listed below —
-- never email, never anything else from the profile row. Comments themselves
-- are public (comments_select_all), so nothing new is disclosed except which
-- authors actually hold the admin role — which is exactly what the public
-- "Admin" badge on a reply states.
-- ----------------------------------------------------------------------------
create or replace view public.comments_public
with (security_barrier = true) as
select
  c.id,
  c.post_slug,
  c.user_id,
  c.parent_id,
  c.body,
  c.created_at,
  c.updated_at,
  -- Prefer the live profile values; fall back to the snapshot stored on the row.
  coalesce(nullif(p.display_name, ''), c.author_name) as author_name,
  coalesce(p.avatar_url, c.author_avatar) as author_avatar,
  coalesce(p.role, 'user') as author_role
from public.comments c
left join public.profiles p on p.id = c.user_id;

grant select on public.comments_public to anon, authenticated;
