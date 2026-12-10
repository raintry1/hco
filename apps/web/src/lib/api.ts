import type {
  Category,
  Tag,
  PostWithRelations,
  PostContentFormat,
} from '@hco/shared';
import { slugify } from '@/lib/utils';

/**
 * Single content-fetching gateway for Hackers Colony pages.
 *
 * Every content page imports from here — never from Supabase directly. There
 * is exactly one real source: the Express content API (apps/api), which reads
 * published rows out of Supabase under RLS. There is intentionally no mock
 * data source — the site never invents posts, authors or counts; when the API
 * has nothing to return, pages render a clean empty state.
 *
 * All functions are async and never throw — a failure (or an unreachable API)
 * degrades to an empty result (or `null` for the taxonomy, so callers can tell
 * "couldn't load" apart from "nothing exists yet").
 */

// ---- Internal row shapes (mirror the API responses, snake_case) ----------

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  created_at: string;
}

interface TagRow {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

interface AuthorRow {
  id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
}

interface PostRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  content: string;
  content_format: string | null;
  cover_image_url: string | null;
  author_id: string;
  category_id: string;
  published_at: string | null;
  updated_at: string;
  reading_time: number;
  view_count: number;
  featured: boolean;
  trending: boolean;
  status: 'draft' | 'published';
  seo_title: string | null;
  seo_description: string | null;
  category: CategoryRow | null;
  tags: { tag: TagRow }[];
  author: AuthorRow | null;
}

// ---- Live transport ------------------------------------------------------

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const REQUEST_TIMEOUT_MS = 10_000;

async function fetchJson<T>(path: string): Promise<T[] | null> {
  if (!API_URL) {
    console.warn('[api] NEXT_PUBLIC_API_URL is not set; returning empty result.');
    return null;
  }

  try {
    // Content is read live, never from Next's data cache. A short revalidate
    // window made a category created seconds ago look "not found" (and hid a
    // freshly published post) until the cache expired, which is exactly the
    // wrong answer for a CMS-backed site. The upstream API is on loopback, so
    // an uncached read is cheap.
    const init: RequestInit = {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: 'no-store',
    };

    const res = await fetch(`${API_URL}${path}`, init);

    if (!res.ok) {
      console.warn(`[api] ${path} responded ${res.status}; returning empty result.`);
      return null;
    }

    const json: unknown = await res.json();
    return Array.isArray(json) ? (json as T[]) : null;
  } catch (err) {
    console.warn(`[api] request to ${path} failed; returning empty result.`, err);
    return null;
  }
}

// ---- Mappers: API snake_case rows -> shared camelCase types --------------

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? undefined,
    color: row.color ?? undefined,
    icon: row.icon ?? undefined,
    // postCount is display-only and not stored in the DB — left undefined so
    // the UI never shows an invented figure.
    createdAt: row.created_at,
  };
}

function mapTag(row: TagRow): Tag {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    createdAt: row.created_at,
  };
}

function mapAuthor(row: AuthorRow): PostWithRelations['author'] {
  return {
    id: row.id,
    name: row.display_name,
    // profiles_public has no author slug; fall back to the username, else a
    // slugified display name so /author/[slug] links keep working.
    slug: row.username ?? slugify(row.display_name),
    avatar: row.avatar_url ?? undefined,
    bio: row.bio ?? undefined,
    // role/twitter/github/website are not exposed by profiles_public.
    createdAt: row.created_at,
  };
}

function normalizeFormat(value: string | null | undefined): PostContentFormat {
  return value === 'html' || value === 'text' ? value : 'markdown';
}

function mapPost(row: PostRow): PostWithRelations {
  // The FK + RLS guarantee these embeds resolve for published posts, but the
  // API types them nullable — fall back defensively rather than crash.
  const author = row.author
    ? mapAuthor(row.author)
    : {
        id: row.author_id,
        name: 'Hackers Colony Contributor',
        slug: 'hco-contributor',
        createdAt: row.updated_at,
      };
  const category = row.category
    ? mapCategory(row.category)
    : {
        id: row.category_id,
        name: 'Uncategorized',
        slug: 'uncategorized',
        createdAt: row.updated_at,
      };

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    content: row.content,
    contentFormat: normalizeFormat(row.content_format),
    coverImage: row.cover_image_url ?? undefined,
    authorId: row.author_id,
    categoryId: row.category_id,
    tagIds: row.tags.map((t) => t.tag.id),
    publishedAt: row.published_at ?? row.updated_at,
    updatedAt: row.updated_at,
    readingTime: row.reading_time,
    viewCount: row.view_count,
    featured: row.featured,
    trending: row.trending,
    status: row.status,
    seoTitle: row.seo_title ?? undefined,
    seoDescription: row.seo_description ?? undefined,
    author,
    category,
    tags: row.tags.map((t) => mapTag(t.tag)),
  };
}

// ---- Sources -------------------------------------------------------------

async function getCategoriesSource(): Promise<Category[] | null> {
  const rows = await fetchJson<CategoryRow>('/categories');
  // Preserve null (API unavailable / errored) so callers can distinguish
  // "couldn't load the taxonomy" from "there are no categories" — the
  // category page must degrade instead of treating an API outage as an
  // empty dataset (which would make every valid category look "not found").
  return rows ? rows.map(mapCategory) : null;
}

async function getTagsSource(): Promise<Tag[]> {
  const rows = await fetchJson<TagRow>('/tags');
  return (rows ?? []).map(mapTag);
}

/** Published posts with relations. Empty when the API is unreachable. */
async function getPostsSource(): Promise<PostWithRelations[]> {
  const rows = await fetchJson<PostRow>('/posts');
  return (rows ?? []).map(mapPost);
}

// ---- Pure filters --------------------------------------------------------

function publishedOnly(posts: PostWithRelations[]): PostWithRelations[] {
  return posts.filter((p) => p.status === 'published');
}

/** Full-text search across title, description, content, tags, category, author. */
export function searchInPosts(
  posts: PostWithRelations[],
  query: string
): PostWithRelations[] {
  const lowerQuery = query.toLowerCase();
  return publishedOnly(posts).filter(
    (p) =>
      p.title.toLowerCase().includes(lowerQuery) ||
      p.description.toLowerCase().includes(lowerQuery) ||
      p.content.toLowerCase().includes(lowerQuery) ||
      p.tags.some((t) => t.name.toLowerCase().includes(lowerQuery)) ||
      p.category.name.toLowerCase().includes(lowerQuery) ||
      p.author.name.toLowerCase().includes(lowerQuery)
  );
}

// ---- Public gateway API --------------------------------------------------

/**
 * All categories. Never throws. Returns null only when the API is unreachable
 * or errored, so callers can tell "couldn't load" apart from "no categories
 * exist". Use `?? []` where an empty dataset is the correct degradation; use
 * the null check where a missing taxonomy must NOT look like an empty one.
 */
export async function getCategories(): Promise<Category[] | null> {
  return getCategoriesSource();
}

/** All tags. Never throws. */
export async function getTags(): Promise<Tag[]> {
  return getTagsSource();
}

/** All published posts with relations. Never throws. */
export async function getPosts(): Promise<PostWithRelations[]> {
  return getPostsSource();
}

/** Posts flagged featured. Never throws. */
export async function getFeaturedPosts(): Promise<PostWithRelations[]> {
  return (await getPostsSource()).filter((p) => p.featured);
}

/** Most recent published posts, newest first. Never throws. */
export async function getLatestPosts(limit = 10): Promise<PostWithRelations[]> {
  return publishedOnly(await getPostsSource())
    .sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    )
    .slice(0, limit);
}

/** Posts flagged trending. Never throws. */
export async function getTrendingPosts(): Promise<PostWithRelations[]> {
  return (await getPostsSource()).filter((p) => p.trending);
}

/** Published posts in a category (matched by slug). Never throws. */
export async function getPostsByCategory(
  categorySlug: string
): Promise<PostWithRelations[]> {
  return publishedOnly(await getPostsSource()).filter(
    (p) => p.category.slug === categorySlug
  );
}

/** A single post by slug, or null. Never throws. */
export async function getPostBySlug(
  slug: string
): Promise<PostWithRelations | null> {
  const post = (await getPostsSource()).find((p) => p.slug === slug);
  return post ?? null;
}

/** Related posts sharing the category or any tag. Never throws. */
export async function getRelatedPosts(
  postId: string,
  limit = 3
): Promise<PostWithRelations[]> {
  const all = await getPostsSource();
  const post = all.find((p) => p.id === postId);
  if (!post) return [];

  return all
    .filter(
      (p) =>
        p.id !== postId &&
        (p.categoryId === post.categoryId ||
          p.tagIds.some((t) => post.tagIds.includes(t)))
    )
    .slice(0, limit);
}
