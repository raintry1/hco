import type { MetadataRoute } from 'next';
import { siteConfig } from '@/lib/site-config';
import { getPosts, getCategories } from '@/lib/api';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPosts();
  const published = posts.filter((post) => post.status === 'published');
  const categories = (await getCategories()) ?? [];

  // Only categories that actually contain a published post are advertised.
  // Empty categories still render (and stay linked from /categories) but are
  // noindex, so listing them here would only point crawlers at thin pages.
  const categoriesWithPosts = new Set(
    published.map((post) => post.category.slug)
  );

  // /hivemind and /scout are intentionally absent: they still sit behind the login
  // wall, and a sitemap must not advertise URLs that only redirect to /login.
  // Re-add them here if those pages are ever opened to anonymous readers.
  const staticRoutes = [
    '',
    '/blog',
    '/categories',
    '/tools',
    '/search',
    '/about',
    '/privacy',
    '/terms',
    '/cookies',
    '/security',
    '/contact',
    '/write-for-us',
    '/api-docs',
    '/status',
  ].map((route) => ({
    url: `${siteConfig.url}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  const blogRoutes = published.map((post) => ({
    url: `${siteConfig.url}/blog/${post.slug}`,
    lastModified: new Date(post.updatedAt || post.publishedAt),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const categoryRoutes = categories
    .filter((category) => categoriesWithPosts.has(category.slug))
    .map((category) => ({
      url: `${siteConfig.url}/categories/${category.slug}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.6,
    }));

  const authorSlugs = Array.from(
    new Set(published.map((post) => post.author.slug))
  );
  const authorRoutes = authorSlugs.map((slug) => ({
    url: `${siteConfig.url}/author/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.5,
  }));

  return [...staticRoutes, ...blogRoutes, ...categoryRoutes, ...authorRoutes];
}
