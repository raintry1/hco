import type { SupabaseClient } from '@supabase/supabase-js';
import { slugify } from '@/lib/utils';
import { ApiError } from '@/lib/admin-posts';

/**
 * Server-only category management over the caller's authenticated Supabase
 * client. RLS is the enforcement boundary (categories_admin_* policies), so a
 * non-admin is rejected by the database regardless of what this code does.
 *
 * Deletion policy (deliberate, and consistent everywhere): a category that
 * still has posts attached is NOT deleted. Instead the API answers with the
 * real number of posts using it and the admin moves them first. We never
 * silently reassign posts to an invented "Uncategorized" bucket, which would
 * change content the author chose.
 */

/** The icon keys the frontend renders (see components/cards/category-card). */
export const CATEGORY_ICON_KEYS = [
  'shield',
  'globe',
  'lock',
  'cpu',
  'bug',
  'server',
  'code',
  'briefcase',
] as const;

export const CATEGORY_DEFAULT_COLOR = '#10b981';
export const CATEGORY_DEFAULT_ICON = 'shield';

/**
 * Resolves the stored `categories.icon` value.
 *
 * Three shapes are allowed, all in the same text column:
 *   * a preset key     — shield, globe, lock …
 *   * an emoji / short glyph — 🛰️, 🧪, OS
 *   * an image URL     — https://…/icon.png or /icons/foo.png
 * Anything else falls back to the default preset so a category never renders
 * blank.
 */
export function normalizeCategoryIcon(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return CATEGORY_DEFAULT_ICON;
  if ((CATEGORY_ICON_KEYS as readonly string[]).includes(value)) return value;
  if (value.length > 500) return CATEGORY_DEFAULT_ICON;

  if (/^(https?:\/\/|\/)/i.test(value)) {
    try {
      const parsed = new URL(value, 'https://example.invalid');
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return value;
    } catch {
      return CATEGORY_DEFAULT_ICON;
    }
    return CATEGORY_DEFAULT_ICON;
  }

  // Emoji (including multi-codepoint sequences) or a very short text mark.
  const glyphs = Array.from(value);
  if (glyphs.length <= 8 && !/\s/.test(value)) return value;

  return CATEGORY_DEFAULT_ICON;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  createdAt: string;
  /** Real count of posts in this category (drafts included — admin scope). */
  postCount: number;
}

export interface CategoryInput {
  name: string;
  slug: string;
  description: string | null;
  color: string;
  icon: string;
}

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  created_at: string;
  posts: { count: number }[] | null;
}

const SELECT = 'id, name, slug, description, color, icon, created_at, posts(count)';

function mapCategory(row: unknown): AdminCategory {
  const c = row as CategoryRow;
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    color: c.color,
    icon: c.icon,
    createdAt: c.created_at,
    postCount: c.posts?.[0]?.count ?? 0,
  };
}

export async function listCategories(supabase: SupabaseClient): Promise<AdminCategory[]> {
  const { data, error } = await supabase
    .from('categories')
    .select(SELECT)
    .order('name');

  if (error) throw new ApiError(500, error.message);
  return (data ?? []).map((row) => mapCategory(row));
}

/**
 * Validates a create/update payload. `fallbackSlug` is used when the caller
 * leaves the slug empty (the UI auto-fills it from the name, but the API must
 * not depend on that).
 */
export function validateCategoryInput(
  body: unknown,
  mode: 'create' | 'update'
): CategoryInput | { errors: string[] } {
  const record = (
    typeof body === 'object' && body !== null ? body : {}
  ) as Record<string, unknown>;

  const errors: string[] = [];

  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (mode === 'create' || 'name' in record) {
    if (!name) errors.push('Name is required.');
    else if (name.length > 60) errors.push('Name must be 60 characters or fewer.');
  }

  const rawSlug = typeof record.slug === 'string' ? record.slug.trim() : '';
  const slug = rawSlug ? slugify(rawSlug) : slugify(name);
  if ((mode === 'create' || 'slug' in record || 'name' in record) && !slug) {
    errors.push('Slug is required (letters, numbers and dashes).');
  }

  const description =
    typeof record.description === 'string' && record.description.trim() !== ''
      ? record.description.trim().slice(0, 300)
      : null;

  const rawColor = typeof record.color === 'string' ? record.color.trim() : '';
  const color = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : CATEGORY_DEFAULT_COLOR;

  const icon = normalizeCategoryIcon(record.icon);

  if (errors.length > 0) return { errors };

  return { name, slug, description, color, icon };
}

async function assertSlugFree(
  supabase: SupabaseClient,
  slug: string,
  excludeId?: string
): Promise<void> {
  const { data } = await supabase
    .from('categories')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();
  if (data && data.id !== excludeId) {
    throw new ApiError(409, `The slug “${slug}” is already used by another category.`);
  }
}

export async function createCategory(
  supabase: SupabaseClient,
  input: CategoryInput
): Promise<AdminCategory> {
  await assertSlugFree(supabase, input.slug);

  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: input.name,
      slug: input.slug,
      description: input.description,
      color: input.color,
      icon: input.icon,
    })
    .select(SELECT)
    .single();

  if (error) {
    if (/duplicate key/i.test(error.message)) {
      throw new ApiError(409, 'A category with this slug already exists.');
    }
    throw new ApiError(500, error.message);
  }
  return mapCategory(data);
}

export async function updateCategory(
  supabase: SupabaseClient,
  id: string,
  input: CategoryInput
): Promise<AdminCategory> {
  const { data: existing } = await supabase
    .from('categories')
    .select('id')
    .eq('id', id)
    .maybeSingle();
  if (!existing) throw new ApiError(404, 'Category not found.');

  await assertSlugFree(supabase, input.slug, id);

  const { data, error } = await supabase
    .from('categories')
    .update({
      name: input.name,
      slug: input.slug,
      description: input.description,
      color: input.color,
      icon: input.icon,
    })
    .eq('id', id)
    .select(SELECT)
    .single();

  if (error) {
    if (/duplicate key/i.test(error.message)) {
      throw new ApiError(409, 'A category with this slug already exists.');
    }
    throw new ApiError(500, error.message);
  }
  return mapCategory(data);
}

/**
 * Deletes a category only when nothing uses it. The check is a real count of
 * rows in posts (the FK is ON DELETE RESTRICT, so the database enforces the
 * same rule even if this check were skipped).
 */
export async function deleteCategory(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { data: category } = await supabase
    .from('categories')
    .select('id, name')
    .eq('id', id)
    .maybeSingle();
  if (!category) throw new ApiError(404, 'Category not found.');

  const { count, error: countError } = await supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', id);

  if (countError) throw new ApiError(500, countError.message);

  if ((count ?? 0) > 0) {
    throw new ApiError(
      409,
      `${category.name} still has ${count} post${count === 1 ? '' : 's'}. Move ${
        count === 1 ? 'it' : 'them'
      } to another category before deleting this one.`
    );
  }

  const { data: deleted, error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) throw new ApiError(500, error.message);
  if (!deleted) throw new ApiError(404, 'Category not found.');
}
