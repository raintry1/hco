import type { Metadata } from 'next';

// The site's public base URL, used for metadataBase, canonical URLs, Open
// Graph, sitemap, and JSON-LD. Override per environment with
// NEXT_PUBLIC_SITE_URL (http://localhost:3000 locally, the live domain in
// production). The fallback is the canonical production domain, so a missing
// variable can never publish a stale hosting-provider URL.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || 'https://hackerscolony.com';

export const siteConfig = {
  name: 'Hackers Colony',
  shortName: 'Hackers Colony',
  description: 'Learn. Hack. Build. Grow Together. A community-driven platform for developers and cybersecurity enthusiasts.',
  url: siteUrl,
  ogImage: '/og-image.png',
  /** Square brand icon (512x512) — favicon source, social icon, Organization logo. */
  logo: '/og-icon.png',
  twitterHandle: '@Hackers_Colony',
  links: {
    twitter: 'https://x.com/Hackers_Colony',
    github: 'https://github.com/Hackerscolonyofficial',
    discord: 'https://discord.gg/UrtsdYRP2',
    facebook: 'https://www.facebook.com/share/1YUtNK5PX2/',
    instagram: 'https://instagram.com/hackers_colony_official',
    youtube: 'https://youtube.com/@hackers_colony_tech',
    youtubeLinux: 'https://youtube.com/@hackers_colony_linux',
    youtubeTermux: 'https://youtube.com/@hackers_colony_termux',
    email: 'mailto:hackerscolonynew@gmail.com',
  },
  navItems: [
    { label: 'Home', href: '/' },
    { label: 'Blog', href: '/blog' },
    { label: 'Tools', href: '/tools' },
    { label: 'HiveMind', href: '/hivemind' },
    { label: 'Scout', href: '/scout' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ],
};

/**
 * Shared Open Graph image descriptor.
 *
 * Next.js replaces the whole `openGraph` object when a page defines its own,
 * so any page-level og block must repeat the image or social cards come up
 * blank. Importing this keeps every page on the same branded 1200x630 card.
 */
export const defaultOgImage = {
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt: 'Hackers Colony — Learn. Hack. Build. Grow Together.',
};

type SocialImage = {
  url: string;
  width: number;
  height: number;
  alt: string;
};

/**
 * Builds the metadata for a public page.
 *
 * Why this exists: Next replaces a page's whole `openGraph` object when the
 * page defines one, which silently dropped `og:url` / `og:site_name` on every
 * page that set custom OG tags. It also meant most pages never emitted a
 * canonical URL. One helper keeps title, description, canonical, Open Graph and
 * Twitter cards in sync, so `/categories` can never advertise the homepage as
 * its own canonical URL again.
 *
 * `path` is the site-relative route (e.g. `/about`); the canonical and
 * `og:url` are made absolute from `siteConfig.url`.
 */
export function pageMetadata(options: {
  title: string;
  description: string;
  path: string;
  type?: 'website' | 'article' | 'profile' | 'book';
  images?: SocialImage[];
  robots?: Metadata['robots'];
}): Metadata {
  const images = options.images ?? [{ ...defaultOgImage }];

  return {
    title: options.title,
    description: options.description,
    alternates: { canonical: options.path },
    ...(options.robots ? { robots: options.robots } : {}),
    openGraph: {
      title: options.title,
      description: options.description,
      url: `${siteConfig.url}${options.path}`,
      siteName: siteConfig.name,
      locale: 'en_US',
      type: options.type ?? 'website',
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title: options.title,
      description: options.description,
      site: siteConfig.twitterHandle,
      images: images.map((image) => image.url),
    },
  };
}
// NOTE: there is deliberately no hardcoded category list here. Categories live
// in the database (public.categories) and every surface — the blog filters, the
// post editor, the about page — reads them through lib/api or the admin API.
