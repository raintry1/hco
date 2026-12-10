import type { SupabaseClient } from '@supabase/supabase-js';
import { slugify } from '@/lib/utils';
import { ApiError } from '@/lib/admin-posts';

/**
 * Server-only tag management over the caller's authenticated Supabase client.
 *
 * Tags have no colour/icon and no ordering of their own — they are just a name
 * and a slug, joined to posts through post_tags. RLS is the enforcement
 * boundary (tags_admin_* policies), so a non-admin is rejected by the database
 * even if this code were bypassed.
 *
 * Deleting a tag is allowed: post_tags has ON DELETE CASCADE, so the tag is
 * detached from every post but the posts themselves are untouched. The UI makes
 * that explicit before the admin confirms.
 */

export const TAG_DEFAULT_MAX_LENGTH = 40;

export interface AdminTag {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  /** Real number of posts carrying this tag (drafts included — admin scope). */
  postCount: number;
}

export interface TagInput {
  name: string;
  slug: string;
}

interface TagRow {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  post_tags: { count: number }[] | null;
}

const SELECT = 'id, name, slug, created_at, post_tags(count)';

function mapTag(row: unknown): AdminTag {
  const tag = row as TagRow;
  return {
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
    createdAt: tag.created_at,
    postCount: tag.post_tags?.[0]?.count ?? 0,
  };
}

export async function listTags(supabase: SupabaseClient): Promise<AdminTag[]> {
  const { data, error } = await supabase.from('tags').select(SELECT).order('name');

  if (error) throw new ApiError(500, error.message);
  return (data ?? []).map((row) => mapTag(row));
}

/** Validates a create/update payload; the slug falls back to the name. */
export function validateTagInput(
  body: unknown,
  mode: 'create' | 'update'
): TagInput | { errors: string[] } {
  const record = (typeof body === 'object' && body !== null ? body : {}) as Record<
    string,
    unknown
  >;

  const errors: string[] = [];

  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (mode === 'create' || 'name' in record) {
    if (!name) errors.push('Name is required.');
    else if (name.length > TAG_DEFAULT_MAX_LENGTH) {
      errors.push(`Name must be ${TAG_DEFAULT_MAX_LENGTH} characters or fewer.`);
    }
  }

  const rawSlug = typeof record.slug === 'string' ? record.slug.trim() : '';
  const slug = rawSlug ? slugify(rawSlug) : slugify(name);
  if ((mode === 'create' || 'slug' in record || 'name' in record) && !slug) {
    errors.push('Slug is required (letters, numbers and dashes).');
  }
  if (slug.length > 60) errors.push('Slug must be 60 characters or fewer.');

  if (errors.length > 0) return { errors };
  return { name, slug };
}

async function assertSlugFree(
  supabase: SupabaseClient,
  slug: string,
  excludeId?: string
): Promise<void> {
  const { data } = await supabase
    .from('tags')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();
  if (data && data.id !== excludeId) {
    throw new ApiError(409, `The slug “${slug}” is already used by another tag.`);
  }
}

export async function createTag(
  supabase: SupabaseClient,
  input: TagInput
): Promise<AdminTag> {
  await assertSlugFree(supabase, input.slug);

  const { data, error } = await supabase
    .from('tags')
    .insert({ name: input.name, slug: input.slug })
    .select(SELECT)
    .single();

  if (error) {
    if (/duplicate key/i.test(error.message)) {
      throw new ApiError(409, 'A tag with this slug already exists.');
    }
    throw new ApiError(500, error.message);
  }
  return mapTag(data);
}

export async function updateTag(
  supabase: SupabaseClient,
  id: string,
  input: TagInput
): Promise<AdminTag> {
  const { data: existing } = await supabase
    .from('tags')
    .select('id')
    .eq('id', id)
    .maybeSingle();
  if (!existing) throw new ApiError(404, 'Tag not found.');

  await assertSlugFree(supabase, input.slug, id);

  const { data, error } = await supabase
    .from('tags')
    .update({ name: input.name, slug: input.slug })
    .eq('id', id)
    .select(SELECT)
    .single();

  if (error) {
    if (/duplicate key/i.test(error.message)) {
      throw new ApiError(409, 'A tag with this slug already exists.');
    }
    throw new ApiError(500, error.message);
  }
  return mapTag(data);
}

export async function deleteTag(supabase: SupabaseClient, id: string): Promise<void> {
  const { data: deleted, error } = await supabase
    .from('tags')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) throw new ApiError(500, error.message);
  if (!deleted) throw new ApiError(404, 'Tag not found.');
}
