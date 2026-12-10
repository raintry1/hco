import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { CategoryIcon } from '@/components/cards/category-icon';
import { getPostsByCategory, getCategories } from '@/lib/api';
import { CategorySortSelect } from './category-sort-select';
import { BlogCard } from '@/components/cards/blog-card';
import { CategoryCard } from '@/components/cards/category-card';
import { Badge } from '@/components/ui/badge';
import { pageMetadata } from '@/lib/site-config';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; page?: string }>;
}

// This route reads searchParams (sort/page), which is incompatible with static
// generation: an SSG/ISR category route throws DYNAMIC_SERVER_USAGE whenever it
// renders on demand (e.g. a slug absent from generateStaticParams, or a build
// made while the API was down), and pre-rendered HTML can't honor ?sort=.
// Force server-side rendering so the page always renders correctly and can
// degrade gracefully when the API is unavailable.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const categories = await getCategories();

  // Taxonomy unreachable — degrade with a neutral title (the page itself
  // renders a friendly state; it does not 404 valid categories).
  if (categories === null) {
    return { title: 'Categories' };
  }

  const category = categories.find(c => c.slug === slug);

  if (!category) {
    return {
      title: 'Category Not Found',
      robots: { index: false, follow: false },
    };
  }

  // A category with no published posts is a thin/soft-404 page: it stays
  // reachable (and linked from /categories) but must not be indexed.
  const posts = await getPostsByCategory(category.slug);

  return pageMetadata({
    title: category.name,
    description: category.description || `Browse all articles in ${category.name}`,
    path: `/categories/${category.slug}`,
    robots: posts.length === 0 ? { index: false, follow: true } : undefined,
  });
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const { slug } = await params;
  const { sort = 'latest', page = '1' } = await searchParams;
  const categories = await getCategories();

  // API unavailable (taxonomy could not be loaded) -> degrade with a friendly
  // state instead of 404-ing every valid category. This is the documented
  // gateway failure contract: an outage means empty/degraded content, never
  // "not found" for content that exists.
  if (categories === null) {
    return (
      <div className="min-h-screen">
        <div className="container-narrow py-24 text-center">
          <h1 className="text-2xl font-bold mb-3">Category unavailable</h1>
          <p className="text-muted-foreground max-w-md mx-auto">
            We couldn&apos;t load this category right now. Please try again in
            a moment.
          </p>
        </div>
      </div>
    );
  }

  // Taxonomy loaded: an unknown slug is genuinely not found. A valid category
  // renders even with zero published posts — the grid below simply stays empty.
  const category = categories.find(c => c.slug === slug);
  if (!category) {
    notFound();
  }

  const posts = await getPostsByCategory(slug);

  switch (sort) {
    case 'popular':
      posts.sort((a, b) => b.viewCount - a.viewCount);
      break;
    case 'oldest':
      posts.sort((a, b) => new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime());
      break;
    case 'latest':
    default:
      posts.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
      break;
  }

  // Clamp the page to a real page instead of rendering an empty grid for
  // ?page=abc / ?page=0 / ?page=999. A bad value falls back to page 1; a page
  // past the end renders the last real page (never a soft-404).
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(posts.length / pageSize));
  const requestedPage = Number.parseInt(page, 10);
  const pageNum = Number.isFinite(requestedPage)
    ? Math.min(Math.max(requestedPage, 1), totalPages)
    : 1;
  const paginatedPosts = posts.slice((pageNum - 1) * pageSize, pageNum * pageSize);

  return (
    <div className="min-h-screen">
      {/* Category Header */}
      <header className="pb-8 pt-10 lg:pt-14">
        <div className="container-narrow">
          <Link
            href="/categories"
            className="mb-6 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-primary"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            All Categories
          </Link>
          <div className="flex items-center gap-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2"
              style={{
                backgroundColor: `${category.color}20`,
                borderColor: `${category.color}55`,
              }}
            >
              <CategoryIcon icon={category.icon} className="h-7 w-7" style={{ color: category.color }} />
            </div>
            <div className="min-w-0">
              <span className="hc-label">// Category</span>
              <h1 className="hc-display mt-1 text-3xl sm:text-4xl">{category.name}</h1>
            </div>
          </div>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            {category.description || `${posts.length} articles in this category`}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge variant="brand" className="gap-1">
              {posts.length} {posts.length === 1 ? 'article' : 'articles'}
            </Badge>
          </div>
        </div>
      </header>

      {/* Posts Grid */}
      <div className="container-narrow py-12">        <div className="mb-8 flex items-center gap-2">
          <label htmlFor="sort" className="sr-only">
            Sort posts
          </label>
          <CategorySortSelect sort={sort} />
        </div>

        {paginatedPosts.length > 0 ? (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {paginatedPosts.map((post) => (
                <BlogCard key={post.id} post={post} />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
                {pageNum > 1 && (
                  <Link
                    href={`/categories/${slug}?sort=${sort}&page=${pageNum - 1}`}
                    className="rounded-lg border border-border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors hover:border-primary hover:text-primary"
                    aria-label="Previous page"
                  >
                    Previous
                  </Link>
                )}
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <Link
                      key={p}
                      href={`/categories/${slug}?sort=${sort}&page=${p}`}
                      className={`rounded-lg px-3 py-2 font-mono text-xs font-bold transition-colors ${
                        p === pageNum
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-transparent hover:border-primary/40 hover:text-primary'
                      }`}
                      aria-label={p === pageNum ? `Page ${p}, current` : `Page ${p}`}
                      aria-current={p === pageNum ? 'page' : undefined}
                    >
                      {p}
                    </Link>
                  ))}
                </div>
                {pageNum < totalPages && (
                  <Link
                    href={`/categories/${slug}?sort=${sort}&page=${pageNum + 1}`}
                    className="rounded-lg border border-border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors hover:border-primary hover:text-primary"
                    aria-label="Next page"
                  >
                    Next
                  </Link>
                )}
              </nav>
            )}
          </>
        ) : (
          <div className="text-center py-16">
            <svg className="h-16 w-16 mx-auto text-muted-foreground/50 mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M20 13c0 5.523-4.477 10-10 10S0 18.523 0 13 4.477 3 10 3s10 4.477 10 10z" />
              <path d="M10 13V9" />
              <path d="M10 17h.01" />
            </svg>
            <h2 className="hc-display mb-2 text-xl">No articles found</h2>
            <p className="text-muted-foreground">There are no articles in this category yet.</p>
          </div>
        )}

        {/* Other Categories */}
        <section className="mt-16" aria-labelledby="other-categories-heading">
          <h2 id="other-categories-heading" className="hc-display mb-6 text-2xl">Explore Other Categories</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories
              .filter(c => c.slug !== slug)
              .slice(0, 8)
              .map((cat) => (
                <CategoryCard key={cat.id} category={cat} />
              ))}
          </div>
          <div className="mt-6 text-center">
            <Link
              href="/categories"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              View all categories
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}