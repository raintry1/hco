import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Search, X } from 'lucide-react';
import { getCategories, getPosts, getTags, searchInPosts } from '@/lib/api';
import { BlogCard, FeaturedPostCard } from '@/components/cards/blog-card';
import { BlogPagination } from '@/components/blog/blog-pagination';
import { EmptyState } from '@/components/blog/empty-state';
import { Button } from '@/components/ui/button';
import { pageMetadata } from '@/lib/site-config';
import type { PostWithRelations } from '@hco/shared';

export const metadata: Metadata = pageMetadata({
  title: 'Blog',
  description:
    'Deep-dive articles on web security, cryptography, reverse engineering, malware analysis and more.',
  path: '/blog',
});

/** Posts per page: three full rows on a desktop grid. */
const PAGE_SIZE = 9;

interface BlogPageProps {
  searchParams: Promise<{
    page?: string;
    q?: string;
    category?: string;
    tag?: string;
  }>;
}

/** Builds a /blog URL for the given filters, dropping empty values. */
function blogHref(params: {
  page?: number;
  q?: string;
  category?: string;
  tag?: string;
}): string {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.category) search.set('category', params.category);
  if (params.tag) search.set('tag', params.tag);
  if (params.page && params.page > 1) search.set('page', String(params.page));
  const qs = search.toString();
  return qs ? `/blog?${qs}` : '/blog';
}

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const sp = await searchParams;
  const query = (sp.q ?? '').trim();
  const categorySlug = (sp.category ?? '').trim();
  const tagSlug = (sp.tag ?? '').trim();
  const requestedPage = Number.parseInt(sp.page ?? '1', 10);
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const [categories, tags, allPosts] = await Promise.all([
    getCategories(),
    getTags(),
    getPosts(),
  ]);

  // Everything below runs on real rows: search first, then the taxonomy
  // filters, then a newest-first sort. Nothing is padded or invented.
  let posts: PostWithRelations[] = query ? searchInPosts(allPosts, query) : allPosts;
  if (categorySlug) {
    posts = posts.filter((p) => p.category.slug === categorySlug);
  }
  if (tagSlug) {
    posts = posts.filter((p) => p.tags.some((t) => t.slug === tagSlug));
  }
  posts = [...posts].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  const total = posts.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pagePosts = posts.slice(start, start + PAGE_SIZE);

  const hasFilters = Boolean(query || categorySlug || tagSlug);

  // The featured article only appears on the unfiltered first page, and only
  // when it is actually one of the posts on that page — otherwise it would be
  // printed twice (once as the hero, once in a later page's grid).
  const featured =
    !hasFilters && currentPage === 1 ? pagePosts.find((p) => p.featured) : undefined;
  const gridPosts = featured
    ? pagePosts.filter((p) => p.id !== featured.id)
    : pagePosts;

  const selectedCategory = categories?.find((c) => c.slug === categorySlug);
  const selectedTag = tags.find((t) => t.slug === tagSlug);

  return (
    <div className="flex flex-col">
      <section className="pb-8 pt-12 lg:pt-16">
        <div className="container-narrow">
          <span className="hc-label">// Archive</span>
          <h1 className="hc-display mt-2 text-4xl sm:text-5xl">
            Hackers Colony Blog
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Practical security research — web security, cryptography, reverse
            engineering, DevSecOps and careers.
          </p>
        </div>
      </section>

      {/* Search + taxonomy filters — a plain GET form, so filtering works
          without JavaScript and every filtered view is a real, shareable URL. */}
      <section className="pb-8" aria-labelledby="filters-heading">
        <div className="container-narrow">
          <h2 id="filters-heading" className="sr-only">
            Search and filter articles
          </h2>
          <form method="GET" action="/blog" className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="blog-q" className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Search
              </label>
              <input
                id="blog-q"
                name="q"
                type="search"
                defaultValue={query}
                placeholder="Search titles, topics, authors…"
                className="w-full rounded-xl border border-primary/20 bg-card px-4 py-2.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
            </div>

            <div className="sm:w-56">
              <label htmlFor="blog-category" className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Category
              </label>
              <select
                id="blog-category"
                name="category"
                defaultValue={categorySlug}
                className="w-full rounded-xl border border-primary/20 bg-card px-3 py-2.5 text-sm ring-offset-background focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="">All categories</option>
                {(categories ?? []).map((category) => (
                  <option key={category.id} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:w-48">
              <label htmlFor="blog-tag" className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Tag
              </label>
              <select
                id="blog-tag"
                name="tag"
                defaultValue={tagSlug}
                className="w-full rounded-xl border border-primary/20 bg-card px-3 py-2.5 text-sm ring-offset-background focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="">All tags</option>
                {tags.map((tag) => (
                  <option key={tag.id} value={tag.slug}>
                    {tag.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button type="submit" className="gap-2">
                <Search className="h-4 w-4" aria-hidden="true" />
                Search
              </Button>
              {hasFilters && (
                <Button variant="ghost" asChild className="gap-1">
                  <Link href="/blog">
                    <X className="h-4 w-4" aria-hidden="true" />
                    Clear
                  </Link>
                </Button>
              )}
            </div>
          </form>

          {hasFilters && (
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              Filtering by
              {selectedCategory && (
                <span className="rounded bg-muted px-2 py-0.5 text-xs">
                  category: {selectedCategory.name}
                </span>
              )}
              {selectedTag && (
                <span className="rounded bg-muted px-2 py-0.5 text-xs">
                  tag: {selectedTag.name}
                </span>
              )}
              {query && (
                <span className="rounded bg-muted px-2 py-0.5 text-xs">
                  search: “{query}”
                </span>
              )}
            </p>
          )}
        </div>
      </section>

      {/* Featured article (unfiltered first page only, only if one is flagged) */}
      {featured && (
        <section className="py-12 lg:py-16" aria-labelledby="featured-heading">
          <div className="container-narrow">
            <h2 id="featured-heading" className="hc-display mb-6 text-2xl">
              Featured Article
            </h2>
            <FeaturedPostCard post={featured} />
          </div>
        </section>
      )}

      {/* All published posts, paginated */}
      <section
        className={featured ? 'pb-16 lg:pb-24' : 'py-16 lg:py-24'}
        aria-labelledby="articles-heading"
      >
        <div className="container-narrow">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-2">
            <h2 id="articles-heading" className="hc-display text-2xl">
              {hasFilters ? 'Matching Articles' : 'All Articles'}
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground" aria-live="polite">
              {total === 0
                ? 'No articles'
                : `${start + 1}–${Math.min(start + PAGE_SIZE, total)} of ${total} article${
                    total === 1 ? '' : 's'
                  }`}
            </p>
          </div>

          {gridPosts.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {gridPosts.map((post) => (
                <BlogCard key={post.id} post={post} showAuthor showReadingTime />
              ))}
            </div>
          ) : !featured ? (
            hasFilters ? (
              <EmptyState
                icon={Search}
                title="No articles match your filters"
                description="Try a different keyword, or clear the filters to see every published article."
              />
            ) : (
              <EmptyState
                icon={BookOpen}
                title="No articles published yet"
                description="New write-ups will appear here as soon as the team publishes them."
              />
            )
          ) : null}

          <BlogPagination
            page={currentPage}
            totalPages={totalPages}
            hrefForPage={(p) => blogHref({ page: p, q: query, category: categorySlug, tag: tagSlug })}
          />
        </div>
      </section>

      {/* Taxonomy — the live category list, straight from the database */}
      {(categories ?? []).length > 0 && (
        <section className="border-t py-12 lg:py-16" aria-labelledby="browse-heading">
          <div className="container-narrow">
            <div className="mb-6 flex items-center justify-between">
              <h2 id="browse-heading" className="hc-display text-2xl">
                Browse by Category
              </h2>
              <Link href="/categories" className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-primary hover:underline">
                View all categories
              </Link>
            </div>
            <ul className="flex flex-wrap gap-2" role="list">
              {(categories ?? []).map((category) => (
                <li key={category.id}>
                  <Link
                    href={blogHref({ category: category.slug })}
                    className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: category.color || 'hsl(var(--primary))' }}
                    />
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
