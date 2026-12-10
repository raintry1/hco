-- Admin read access for post_tags.
--
-- The original policy only exposed tag links of *published* posts to the
-- public. Admins could insert/update/delete post_tags rows but not select the
-- rows of a draft, which meant:
--   * the admin tag list under-counted drafts, and
--   * opening a draft in the editor showed no tags selected, so saving it
--     replaced its tag set with an empty one.
--
-- This policy lets an authenticated admin read every post_tags row. The public
-- policy is unchanged, so anon visitors still only see published links.

drop policy if exists "post_tags_admin_select" on public.post_tags;

create policy "post_tags_admin_select"
  on public.post_tags
  for select
  to authenticated
  using (public.is_admin ());
