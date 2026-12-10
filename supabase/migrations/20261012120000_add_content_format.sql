-- Phase 2G — per-post content format.
--
-- Authors choose how a post body is authored and rendered: Markdown (the
-- default, and what every pre-existing row already contains), raw HTML, or
-- plain text. Additive with a default, so existing rows and readers are
-- unaffected; the client renders according to this value.
alter table public.posts
  add column if not exists content_format text not null default 'markdown';

alter table public.posts
  drop constraint if exists posts_content_format_check;

alter table public.posts
  add constraint posts_content_format_check
  check (content_format in ('markdown', 'html', 'text'));
