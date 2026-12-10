-- ============================================================================
-- Phase 3 — first-party, privacy-respecting analytics
--
-- Stores one row per page view and one row per completed session interval.
-- Deliberately stores NO IP address, NO user agent, and only the referrer's
-- hostname (never the full URL). Sessions are identified by an opaque random
-- id held in a first-party httpOnly cookie.
--
-- Writes never happen from the browser: the site's own /api/track route
-- validates the payload and inserts with the service-role key, so there is no
-- anon INSERT policy to abuse. Reads are admin-only.
--
-- Apply with the Supabase CLI (`supabase db push`) or the SQL editor.
-- Idempotent: safe to run twice.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. analytics_events
-- ----------------------------------------------------------------------------
create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  session_id text not null,
  user_id uuid references auth.users (id) on delete set null,
  path text not null,
  referrer_host text,
  event_type text not null default 'view'
    check (event_type in ('view', 'duration')),
  duration_ms integer
    check (duration_ms is null or (duration_ms >= 0 and duration_ms <= 43200000)),
  created_at timestamptz not null default now()
);

comment on table public.analytics_events is
  'First-party analytics. No IP addresses, user agents or full referrer URLs are stored.';
comment on column public.analytics_events.session_id is
  'Opaque random id from the first-party hc_sid cookie; no personal data.';
comment on column public.analytics_events.duration_ms is
  'Active (visible) time in ms; only set on event_type = ''duration''.';

create index if not exists analytics_events_created_at_idx
  on public.analytics_events (created_at desc);
create index if not exists analytics_events_session_idx
  on public.analytics_events (session_id, created_at desc);
create index if not exists analytics_events_path_idx
  on public.analytics_events (path, created_at desc);

-- ----------------------------------------------------------------------------
-- 2. RLS — admins may read; nobody may write except the service role.
-- ----------------------------------------------------------------------------
alter table public.analytics_events enable row level security;

drop policy if exists analytics_admin_read on public.analytics_events;
create policy analytics_admin_read
  on public.analytics_events
  for select
  to authenticated
  using (public.is_admin ());

-- No INSERT/UPDATE/DELETE policies on purpose: the /api/track route writes
-- with the service-role key (which bypasses RLS), so an anonymous client
-- cannot write rows directly through PostgREST.

-- ----------------------------------------------------------------------------
-- 3. analytics_overview(days) — server-side aggregation for the dashboard.
--
-- SECURITY DEFINER + EXECUTE revoked from anon/authenticated, so only the
-- service-role (used exclusively in server components) can call it. Returns a
-- single jsonb payload to keep the dashboard to one round trip.
-- ----------------------------------------------------------------------------
create or replace function public.analytics_overview (days integer default 30)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  with window_events as (
    select *
    from public.analytics_events
    where created_at >= now()
      - (greatest(1, least(coalesce(days, 30), 365)) || ' days')::interval
  )
  select jsonb_build_object(
    'total_users', (select count(*)::int from public.profiles),
    'visitors_today', (
      select count(distinct session_id)::int
      from public.analytics_events
      where created_at >= date_trunc('day', now())
    ),
    'visitors_7d', (
      select count(distinct session_id)::int
      from public.analytics_events
      where created_at >= now() - interval '7 days'
    ),
    'visitors_30d', (
      select count(distinct session_id)::int
      from public.analytics_events
      where created_at >= now() - interval '30 days'
    ),
    'page_views_30d', (
      select count(*)::int
      from public.analytics_events
      where event_type = 'view' and created_at >= now() - interval '30 days'
    ),
    'total_time_seconds', coalesce((
      select round(sum(duration_ms) / 1000.0)::int
      from window_events
      where event_type = 'duration'
    ), 0),
    'avg_session_seconds', coalesce((
      select round(sum(duration_ms) / 1000.0 / nullif(count(distinct session_id), 0))::int
      from window_events
      where event_type = 'duration'
    ), 0),
    'top_pages', coalesce((
      select jsonb_agg(jsonb_build_object('path', path, 'views', views) order by views desc)
      from (
        select path, count(*)::int as views
        from window_events
        where event_type = 'view'
        group by path
        order by views desc
        limit 8
      ) t
    ), '[]'::jsonb),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('date', to_char(day, 'YYYY-MM-DD'), 'views', views) order by day)
      from (
        select date_trunc('day', created_at) as day, count(*)::int as views
        from window_events
        where event_type = 'view'
        group by 1
      ) d
    ), '[]'::jsonb)
  );
$$;

comment on function public.analytics_overview (integer) is
  'Aggregated analytics for the admin dashboard. Service-role only.';

revoke all on function public.analytics_overview (integer) from public;
revoke all on function public.analytics_overview (integer) from anon;
revoke all on function public.analytics_overview (integer) from authenticated;
grant execute on function public.analytics_overview (integer) to service_role;
