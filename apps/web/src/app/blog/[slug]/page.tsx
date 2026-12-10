import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Calendar, Clock, Tag as TagIcon } from 'lucide-react';
import { getPostBySlug, getRelatedPosts, getPosts } from '@/lib/api';
import { ArticleContent } from '@/components/blog/article-content';
import { CoverImage, DEFAULT_COVER_IMAGE } from '@/components/blog/cover-image';
import { PostViewCounter } from '@/components/blog/post-view-counter';
import { ShareButtons } from '@/components/blog/share-buttons';
import { CommentsSection } from '@/components/blog/comments-section';
import { Badge } from '@/components/ui/badge';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Separator } from '@/components/ui/separator';
import { formatDate } from '@/lib/utils';
import { siteConfig } from '@/lib/site-config';

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    return { title: 'Post Not Found' };
  }

  // Same fallback as the on-page cover: a post without a custom image still
  // shares the branded default, so social cards never come up blank.
  const socialImage = post.coverImage || DEFAULT_COVER_IMAGE;
  const canonical = `${siteConfig.url}/blog/${post.slug}`;

  return {
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.description,
    alternates: { canonical },
    openGraph: {
      url: canonical,
      siteName: siteConfig.name,
      locale: 'en_US',
      title: post.seoTitle || post.title,
      description: post.seoDescription || post.description,
      type: 'article',
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt || post.publishedAt,
      authors: [post.author.name],
      images: [{ url: socialImage, width: 1200, height: 630, alt: post.title }],
      tags: post.tags.map((t) => t.name),
    },
    twitter: {
      card: 'summary_large_image',
      site: siteConfig.twitterHandle,
      title: post.seoTitle || post.title,
      description: post.seoDescription || post.description,
      images: [socialImage],
    },
    other: {
      'article:author': post.author.name,
      'article:published_time': post.publishedAt,
      'article:modified_time': post.updatedAt || post.publishedAt,
      'article:section': post.category.name,
      'article:tag': post.tags.map((t) => t.name).join(','),
    },
  };
}

export async function generateStaticParams() {
  const allPosts = await getPosts();
  return allPosts.map((post) => ({ slug: post.slug }));
}

/**
 * Article page, in magazine order:
 *   1. hero cover   2. title   3. meta row   4. body   5. footer
 * (tags, share, real author bio) and then related articles + comments.
 * Every block renders from stored data — nothing is invented: the author bio
 * only appears when the profile actually has one, and related articles are
 * computed from the post's own category and tags.
 */
export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  // Ensure all relations are properly populated
  if (!post.category || !post.author) {
    notFound();
  }

  const relatedPosts = await getRelatedPosts(post.id, 3);
  const canonicalUrl = `${siteConfig.url}/blog/${post.slug}`;

  const categoryColor = post.category.color || 'hsl(var(--primary))';

  return (
    <article className="min-h-screen">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb">
        <div className="container-narrow pb-2 pt-6">
          <ol className="flex list-none items-center gap-2 overflow-x-auto whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
            <li>
              <Link href="/" className="transition-colors hover:text-primary">Home</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/blog" className="transition-colors hover:text-primary">Blog</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link
                href={`/categories/${post.category.slug}`}
                className="transition-colors hover:text-primary"
              >
                {post.category.name}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="max-w-[200px] truncate text-foreground">
              {post.title}
            </li>
          </ol>
        </div>
      </nav>

      {/* 1. Hero cover — same max-width as the title and body below it, so the
          whole article reads as one column instead of a wide image over a
          narrow text block. */}
      <div className="container-narrow pt-8 lg:pt-10">
        <div className="mx-auto max-w-3xl overflow-hidden rounded-xl border">
          <CoverImage
            src={post.coverImage}
            alt={post.title}
            priority
            sizes="(max-width: 768px) 100vw, 768px"
          />
        </div>
      </div>

      {/* 2. Title + 3. meta row */}
      <header className="container-narrow pt-10 lg:pt-12">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-balance text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-4xl lg:text-5xl">
            {post.title}
          </h1>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted-foreground">
            <Link
              href={`/author/${post.author.slug}`}
              className="group flex items-center gap-2.5 text-foreground"
            >
              <UserAvatar
                src={post.author.avatar}
                name={post.author.name}
                seed={post.author.slug}
                className="h-9 w-9"
              />
              <span className="font-medium group-hover:text-primary transition-colors">
                {post.author.name}
              </span>
            </Link>

            <time dateTime={post.publishedAt} className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" aria-hidden="true" />
              {formatDate(post.publishedAt)}
            </time>

            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" aria-hidden="true" />
              {post.readingTime} min read
            </span>

            <Link
              href={`/categories/${post.category.slug}`}
              className="rounded-full border border-primary/30 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.1em]"
              style={{ backgroundColor: `${categoryColor}18`, color: categoryColor }}
            >
              {post.category.name}
            </Link>

            {post.featured && <Badge variant="brand">Featured</Badge>}
            {post.trending && <Badge variant="default">Trending</Badge>}

            <PostViewCounter postId={post.id} initialCount={post.viewCount} />
          </div>
        </div>
      </header>

      {/* 4. Article body */}
      <div className="container-narrow py-10 lg:py-14">
        <div className="mx-auto max-w-3xl">
          {post.description && (
            <p className="mb-8 border-l-2 border-primary pl-4 text-lg leading-relaxed text-muted-foreground">
              {post.description}
            </p>
          )}

          <ArticleContent content={post.content} format={post.contentFormat} />
        </div>
      </div>

      {/* 5. Article footer — tags, share, and a real author bio only */}
      <div className="container-narrow">
        <div className="mx-auto max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-6 border-t border-border pt-8">
            {post.tags.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <TagIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                {post.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/blog?tag=${tag.slug}`}
                    className="rounded-full border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>
            ) : (
              <span />
            )}
            <ShareButtons title={post.title} url={canonicalUrl} />
          </div>

          {post.author.bio && (
            <>
              <Separator className="my-10" />
              <div className="flex gap-4 rounded-2xl border border-border bg-card p-5">
                <UserAvatar
                  src={post.author.avatar}
                  name={post.author.name}
                  seed={post.author.slug}
                  className="h-14 w-14"
                  textClassName="text-lg"
                />
                <div className="flex-1">
                  <Link
                    href={`/author/${post.author.slug}`}
                    className="font-semibold transition-colors hover:text-primary"
                  >
                    {post.author.name}
                  </Link>
                  <p className="mt-2 text-muted-foreground">{post.author.bio}</p>
                </div>
              </div>
            </>
          )}

          {/* Related articles — computed from this post's real category/tags */}
          {relatedPosts.length > 0 && (
            <section className="mt-14" aria-labelledby="related-heading">
              <h2 id="related-heading" className="hc-display mb-6 text-2xl">
                Related Articles
              </h2>
              <div className="grid gap-6 sm:grid-cols-2">
                {relatedPosts.map((relatedPost) => (
                  <article
                    key={relatedPost.id}
                    className="flex h-full flex-col rounded-2xl border-2 border-primary/20 bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-brutal-sm"
                  >
                    <Link href={`/blog/${relatedPost.slug}`} className="block">
                      <h3 className="mb-2 line-clamp-2 font-bold leading-snug tracking-tight">
                        {relatedPost.title}
                      </h3>
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {relatedPost.description}
                      </p>
                    </Link>
                    <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                      <span>{formatDate(relatedPost.publishedAt)}</span>
                      <span>{relatedPost.readingTime} min read</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Comments */}
          <CommentsSection postSlug={post.slug} />
        </div>
      </div>

      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: post.title,
            description: post.description,
            image: [post.coverImage || DEFAULT_COVER_IMAGE],
            datePublished: post.publishedAt,
            dateModified: post.updatedAt || post.publishedAt,
            author: {
              '@type': 'Person',
              name: post.author.name,
              url: `${siteConfig.url}/author/${post.author.slug}`,
            },
            publisher: {
              '@type': 'Organization',
              name: siteConfig.name,
              logo: {
                '@type': 'ImageObject',
                url: `${siteConfig.url}${siteConfig.logo}`,
                width: 512,
                height: 512,
              },
            },
            mainEntityOfPage: {
              '@type': 'WebPage',
              '@id': canonicalUrl,
            },
          }),
        }}
      />
    </article>
  );
}
