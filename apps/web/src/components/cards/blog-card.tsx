'use client';

import Link from 'next/link';
import { ArrowRight, Clock, Flame, Star, User } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import type { PostWithRelations } from '@hco/shared';
import { CoverImage } from '@/components/blog/cover-image';
import { Badge } from '@/components/ui/badge';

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
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border bg-card shadow-sm transition-colors hover:border-primary/40">
      <Link
        href={`/blog/${post.slug}`}
        className="relative z-[1] block"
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
        />
        {(post.featured || post.trending) && (
          <div className="absolute top-3 left-3 flex gap-1">
            {post.featured && (
              <Badge variant="brand" className="gap-1">
                <Star className="h-3 w-3" aria-hidden="true" />
                Featured
              </Badge>
            )}
            {post.trending && (
              <Badge variant="default" className="gap-1">
                <Flame className="h-3 w-3" aria-hidden="true" />
                Trending
              </Badge>
            )}
          </div>
        )}
      </Link>

      <div className={cn('flex flex-1 flex-col', isFeatured ? 'p-6' : 'p-4')}>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {showCategory && (
            <Link
              href={`/categories/${post.category.slug}`}
              className="relative z-[1] rounded bg-primary/10 px-2 py-0.5 text-xs font-medium"
              style={{ color: post.category.color || 'hsl(var(--primary))' }}
            >
              {post.category.name}
            </Link>
          )}
          {showDate && (
            <time dateTime={post.publishedAt} className="text-xs text-muted-foreground">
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
              'font-semibold leading-snug transition-colors group-hover:text-primary',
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
          <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-xs text-muted-foreground">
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
  const categoryColor = post.category.color || 'hsl(var(--primary))';

  return (
    <article className="group grid overflow-hidden rounded-xl border bg-card shadow-sm transition-colors hover:border-primary/40 md:grid-cols-2">
      <Link
        href={`/blog/${post.slug}`}
        className="relative block h-full"
        aria-label={`Read "${post.title}"`}
      >
        <CoverImage
          src={post.coverImage}
          alt={post.title}
          priority
          sizes="(max-width: 768px) 100vw, 50vw"
          className="md:h-full md:min-h-[260px] md:aspect-auto"
        />
        {(post.featured || post.trending) && (
          <div className="absolute left-3 top-3 flex gap-1">
            {post.featured && (
              <Badge variant="brand" className="gap-1">
                <Star className="h-3 w-3" aria-hidden="true" />
                Featured
              </Badge>
            )}
            {post.trending && (
              <Badge variant="default" className="gap-1">
                <Flame className="h-3 w-3" aria-hidden="true" />
                Trending
              </Badge>
            )}
          </div>
        )}
      </Link>

      <div className="flex flex-col p-6 lg:p-8">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span
            className="rounded bg-primary/10 px-2 py-0.5 font-medium"
            style={{ color: categoryColor }}
          >
            {post.category.name}
          </span>
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {post.readingTime} min read
          </span>
        </div>

        <Link href={`/blog/${post.slug}`}>
          <h2 className="text-balance text-2xl font-bold leading-tight tracking-tight transition-colors group-hover:text-primary lg:text-3xl">
            {post.title}
          </h2>
        </Link>

        {post.description && (
          <p className="mt-3 line-clamp-3 text-muted-foreground">{post.description}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-4 border-t border-border/60 pt-5">
          <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <User className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{post.author.name}</span>
          </span>
          <Link
            href={`/blog/${post.slug}`}
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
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
