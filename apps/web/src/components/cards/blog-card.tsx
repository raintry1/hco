import Link from 'next/link';
import { ArrowRight, Clock, Flame, Star, User } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import type { PostWithRelations } from '@hco/shared';
import { CoverImage } from '@/components/blog/cover-image';

interface BlogCardProps {
  post: PostWithRelations;
  variant?: 'default' | 'featured' | 'compact' | 'trending';
  showCategory?: boolean;
  showAuthor?: boolean;
  showDate?: boolean;
  showReadingTime?: boolean;
}

/**
 * Post list card. Shows only what a reader needs to choose an article — cover
 * image, category, title, short excerpt, date, and (where asked for) the real
 * author and the stored reading time. Never the post body or invented
 * engagement figures.
 *
 * Server component: no state, no effects — so none of this runs in the browser.
 */
export function BlogCard({
  post,
  variant = 'default',
  showCategory = true,
  showDate = true,
  showAuthor = false,
  showReadingTime = false,
}: BlogCardProps) {
  const isFeatured = variant === 'featured';
  const isCompact = variant === 'compact';

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border-2 border-primary/35 bg-card shadow-brutal-sm transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-primary hover:shadow-brutal">
      <Link
        href={`/blog/${post.slug}`}
        className="relative z-[1] block overflow-hidden border-b-2 border-primary/20 bg-[#050706]"
        aria-label={`Read "${post.title}"`}
      >
        <CoverImage
          src={post.coverImage}
          alt={post.title}
          sizes={
            isFeatured
              ? '(max-width: 768px) 100vw, 50vw'
              : '(max-width: 768px) 100vw, 33vw'
          }
          priority={isFeatured}
          className="transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {(post.featured || post.trending) && (
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {post.featured && (
              <span className="hc-sticker">
                <Star className="h-3 w-3" aria-hidden="true" />
                Featured
              </span>
            )}
            {post.trending && (
              <span className="hc-sticker">
                <Flame className="h-3 w-3" aria-hidden="true" />
                Trending
              </span>
            )}
          </div>
        )}
      </Link>

      <div className={cn('flex flex-1 flex-col', isFeatured ? 'p-6' : 'p-5')}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {showCategory && (
            <Link
              href={`/categories/${post.category.slug}`}
              className="relative z-[1] rounded-full border border-primary/30 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              {post.category.name}
            </Link>
          )}
          {showDate && (
            <time dateTime={post.publishedAt} className="hc-label text-muted-foreground">
              {formatDate(post.publishedAt)}
            </time>
          )}
        </div>

        {/* The title link's stretched ::after makes the entire card body a
            single hit target for /blog/{slug} without nesting anchors. The
            category link above it is raised so it stays clickable. */}
        <Link
          href={`/blog/${post.slug}`}
          className="after:absolute after:inset-0 after:content-[''] after:cursor-pointer"
        >
          <h2
            className={cn(
              'font-extrabold leading-snug tracking-tight transition-colors group-hover:text-primary',
              isFeatured ? 'mb-3 text-2xl' : 'mb-2 line-clamp-2 text-lg',
              isCompact ? 'text-base' : ''
            )}
          >
            {post.title}
          </h2>
        </Link>

        {!isCompact && post.description && (
          <p
            className={cn(
              'text-muted-foreground',
              isFeatured ? 'line-clamp-3 text-base' : 'line-clamp-2 text-sm'
            )}
          >
            {post.description}
          </p>
        )}

        {/* Real author and reading time — only rendered when a section asks
            for them, so the listing stays as compact as before. */}
        {(showAuthor || showReadingTime) && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/70 pt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
            {showAuthor && post.author && (
              <span className="flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                {post.author.name}
              </span>
            )}
            {showReadingTime && post.readingTime > 0 && (
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {post.readingTime} min read
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function BlogCardGrid({ posts }: { posts: PostWithRelations[] }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <BlogCard key={post.id} post={post} />
      ))}
    </div>
  );
}

/**
 * Hero card for the featured post: cover beside the copy on desktop, stacked on
 * mobile. Kept separate from BlogCard so the grid card stays compact.
 */
export function FeaturedPostCard({ post }: { post: PostWithRelations }) {
  return (
    <article className="group grid overflow-hidden rounded-2xl border-2 border-primary/40 bg-card shadow-brutal transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-primary md:grid-cols-2">
      <Link
        href={`/blog/${post.slug}`}
        className="relative block h-full overflow-hidden border-b-2 border-primary/25 bg-[#050706] md:border-b-0 md:border-r-2"
        aria-label={`Read "${post.title}"`}
      >
        <CoverImage
          src={post.coverImage}
          alt={post.title}
          priority
          sizes="(max-width: 768px) 100vw, 50vw"
          className="transition-transform duration-300 group-hover:scale-[1.02] md:aspect-auto md:h-full md:min-h-[260px]"
        />
        {(post.featured || post.trending) && (
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {post.featured && (
              <span className="hc-sticker">
                <Star className="h-3 w-3" aria-hidden="true" />
                Featured
              </span>
            )}
            {post.trending && (
              <span className="hc-sticker">
                <Flame className="h-3 w-3" aria-hidden="true" />
                Trending
              </span>
            )}
          </div>
        )}
      </Link>

      <div className="flex flex-col p-6 lg:p-8">
        <div className="mb-3 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
          <span className="rounded-full border border-primary/30 px-2.5 py-1 text-primary">
            {post.category.name}
          </span>
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {post.readingTime} min read
          </span>
        </div>

        <Link href={`/blog/${post.slug}`}>
          <h2 className="text-balance text-2xl font-extrabold leading-tight tracking-tight transition-colors group-hover:text-primary lg:text-3xl">
            {post.title}
          </h2>
        </Link>

        {post.description && (
          <p className="mt-3 line-clamp-3 text-muted-foreground">{post.description}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-4 border-t border-border/70 pt-5">
          <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <User className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{post.author.name}</span>
          </span>
          <Link
            href={`/blog/${post.slug}`}
            className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-primary hover:underline"
          >
            Read article
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function CompactPostCard({ post }: { post: PostWithRelations }) {
  return (
    <BlogCard
      post={post}
      variant="compact"
      showCategory={false}
      showDate={false}
    />
  );
}
