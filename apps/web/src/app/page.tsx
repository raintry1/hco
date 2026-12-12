import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Sparkles, Users, Zap, Newspaper, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HeroTerminal } from '@/components/home/hero-terminal';
import { BlogCard } from '@/components/cards/blog-card';
import { CoverImage } from '@/components/blog/cover-image';
import { CategoryIcon } from '@/components/cards/category-icon';
import { getPosts, getCategories } from '@/lib/api';
import { getLatestVideos } from '@/lib/youtube';
import { LatestVideos } from '@/components/videos/latest-videos';
import { NewVideoBanner } from '@/components/videos/new-video-banner';
import { HCO_TOOLS, HCO_TOOL_COUNT } from '@/lib/hco-tools';
import { pageMetadata, siteConfig } from '@/lib/site-config';

export const metadata: Metadata = pageMetadata({
  title: 'Learn. Hack. Build. Grow Together.',
  description:
    'Hackers Colony — a community-driven platform for developers and cybersecurity enthusiasts. AI guidance, video tutorials, and deep-dive security articles.',
  path: '/',
});

/** Site-wide structured data: the organization and the website itself. */
const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${siteConfig.url}/#website`,
      url: siteConfig.url,
      name: siteConfig.name,
      description: siteConfig.description,
      inLanguage: 'en',
      publisher: { '@id': `${siteConfig.url}/#organization` },
    },
    {
      '@type': 'Organization',
      '@id': `${siteConfig.url}/#organization`,
      name: siteConfig.name,
      url: siteConfig.url,
      logo: {
        '@type': 'ImageObject',
        url: `${siteConfig.url}${siteConfig.logo}`,
        width: 512,
        height: 512,
      },
      sameAs: [
        siteConfig.links.twitter,
        siteConfig.links.github,
        siteConfig.links.discord,
        siteConfig.links.facebook,
        siteConfig.links.youtube,
        siteConfig.links.youtubeLinux,
        siteConfig.links.youtubeTermux,
      ],
    },
  ],
};

const features = [
  {
    icon: Sparkles,
    title: 'HiveMind',
    description: 'Ask anything about cybersecurity, Termux, or tech — Hinglish, Hindi or English.',
    href: '/hivemind',
    cta: 'Chat with HiveMind',
  },
  {
    icon: Zap,
    title: 'Scout',
    description: 'Video tutorials and Termux commands. Type “menu” in the bot and learn.',
    href: '/scout',
    cta: 'Open Scout',
  },
  {
    icon: Newspaper,
    title: 'Hackers Colony Blog',
    description: 'Deep-dive articles on web security, crypto, reverse engineering and more.',
    href: '/blog',
    cta: 'Read articles',
  },
  {
    icon: Users,
    title: 'Community',
    description: 'Join researchers and enthusiasts. Contact the team, join Discord.',
    href: '/contact',
    cta: 'Get in touch',
  },
];

/** Most-starred HCO tools, shown as a teaser on the home page. */
const TOP_TOOLS = [...HCO_TOOLS]
  .sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name))
  .slice(0, 3);

/** Small mono number pad used to keep the layout stable: "01", "02", … */
function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export default async function HomePage() {
  // One content fetch: the newest published posts, straight from the content
  // service, plus the live category list. Nothing here is padded or invented —
  // when the archive is short the sections shrink instead of showing blanks.
  const [allPosts, categories] = await Promise.all([getPosts(), getCategories()]);

  // Newest uploads from the YouTube channel. The list is cached in-process, so
  // this costs nothing when the section below asks for it again. An empty list
  // hides both the banner and the section.
  const videos = await getLatestVideos(4);
  const newVideo = videos[0]?.isNew ? videos[0] : null;

  const latest = [...allPosts].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  const featured = latest.find((p) => p.featured) ?? latest[0];
  const rest = latest.filter((p) => p.id !== featured?.id);
  const sidePosts = rest.slice(0, 3);
  const rowPosts = rest.slice(0, 6);
  const cats = categories ?? [];

  // Real per-category counts from the posts we just loaded (the taxonomy row's
  // own `postCount` is not maintained, so it would show 0 for everything).
  const postCounts = new Map<string, number>();
  for (const post of latest) {
    const slug = post.category.slug;
    postCounts.set(slug, (postCounts.get(slug) ?? 0) + 1);
  }
  // Only categories with at least one published post are shown on the home
  // page; the full taxonomy (including empty ones) stays on /categories.
  const catsByCount = [...cats]
    .filter((c) => (postCounts.get(c.slug) ?? 0) > 0)
    .sort((a, b) => (postCounts.get(b.slug) ?? 0) - (postCounts.get(a.slug) ?? 0));

  const avgRead =
    latest.length > 0
      ? Math.round(
          latest.reduce((sum, p) => sum + (p.readingTime || 0), 0) / latest.length
        )
      : 0;

  const stats = [
    { value: String(latest.length), label: 'articles live' },
    { value: String(cats.length), label: 'categories' },
    { value: `${avgRead} min`, label: 'avg read' },
    { value: '100%', label: 'free to read' },
  ];

  return (
    <div className="flex flex-col">
      {/* ── New video alert ──────────────────────────────────────────── */}
      <NewVideoBanner video={newVideo} />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section
        className="pb-8 pt-12 text-center lg:pt-16"
        aria-labelledby="hero-heading"
      >
        <div className="container-narrow">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/25 bg-white/[0.03] px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            <span
              className="h-1.5 w-1.5 flex-none rounded-full bg-primary shadow-[0_0_10px_rgba(198,255,59,1)]"
              aria-hidden="true"
            />
            {latest.length} articles · {cats.length} categories
            <span className="hidden sm:inline"> · updated weekly</span>
          </span>

          <h1
            id="hero-heading"
            className="hc-display mx-auto mt-6 max-w-[17ch] text-[clamp(2.5rem,7.2vw,5.5rem)] leading-[1.08] sm:leading-[1.04]"
          >
            Learn. <span className="hc-hl">Hack.</span>{' '}
            <br className="hidden sm:block" />
            Build. <span className="hc-ul">Grow.</span> Together.
          </h1>

          <p className="mx-auto mt-5 max-w-[54ch] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            <strong className="font-bold text-foreground">Field-tested security writing.</strong>{' '}
            Web, networks, crypto, malware and the career path into them. Read it,
            run it in a lab, break it, fix it.
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/blog">
                Start reading
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/categories">Browse categories</Link>
            </Button>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {['No paywall', 'No fluff', 'Lab-tested'].map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-border px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats ────────────────────────────────────────────────────── */}
      <section className="container-narrow" aria-label="Site statistics">
        <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/[0.06] to-transparent sm:grid-cols-4">
          {stats.map((stat, i) => (
            <div
              key={stat.label}
              className={
                'px-4 py-5 text-center ' +
                (i % 2 === 0 ? 'border-r border-border/70 ' : '') +
                (i < 2 ? 'border-b border-border/70 sm:border-b-0 ' : '') +
                (i === 1 ? 'sm:border-r sm:border-border/70 ' : '') +
                (i === 3 ? '' : 'sm:border-r sm:border-border/70')
              }
            >
              <dt className="sr-only">{stat.label}</dt>
              <dd>
                <span className="block font-extrabold tracking-tight text-primary text-[clamp(1.35rem,2.6vw,1.9rem)]">
                  {stat.value}
                </span>
                <span className="mt-1.5 block font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  {stat.label}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── Latest videos ────────────────────────────────────────────── */}
      <LatestVideos />

      {/* ── Featured ─────────────────────────────────────────────────── */}
      {featured && (
        <section className="pt-12 lg:pt-16" aria-labelledby="featured-heading">
          <div className="container-narrow">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <span className="hc-label">{'// Featured'}</span>
                <h2
                  id="featured-heading"
                  className="hc-display mt-2 text-2xl sm:text-3xl"
                >
                  Read this first
                </h2>
              </div>
              <Link
                href="/blog"
                className="shrink-0 border-b border-primary/40 pb-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-primary transition-colors hover:border-foreground hover:text-foreground"
              >
                All articles
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_0.6fr]">
              <BlogCard post={featured} variant="featured" showAuthor showReadingTime />

              {sidePosts.length > 0 && (
                <div className="flex flex-col gap-3.5">
                  {sidePosts.map((post) => (
                    <Link
                      key={post.id}
                      href={`/blog/${post.slug}`}
                      className="group flex flex-1 overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary hover:bg-primary/[0.04]"
                    >
                      <span className="w-[92px] flex-none overflow-hidden border-r border-border bg-[#050706] sm:w-[104px]">
                        <CoverImage
                          src={post.coverImage}
                          alt={post.title}
                          sizes="104px"
                          className="h-full w-full opacity-90 [&_img]:h-full"
                        />
                      </span>
                      <span className="flex min-w-0 flex-col p-3.5">
                        <span className="line-clamp-3 text-[13.5px] font-bold leading-snug tracking-tight group-hover:text-primary">
                          {post.title}
                        </span>
                        <span className="mt-1.5 flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                          <span className="truncate">{post.category.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">{post.readingTime} min</span>
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── Latest rows ──────────────────────────────────────────────── */}
      {rowPosts.length > 0 && (
        <section className="pt-12 lg:pt-16" aria-labelledby="latest-heading">
          <div className="container-narrow">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <span className="hc-label">{'// Latest'}</span>
                <h2
                  id="latest-heading"
                  className="hc-display mt-2 text-2xl sm:text-3xl"
                >
                  Fresh off the lab
                </h2>
              </div>
              <Link
                href="/blog"
                className="shrink-0 border-b border-primary/40 pb-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-primary transition-colors hover:border-foreground hover:text-foreground"
              >
                Archive
              </Link>
            </div>

            <div className="border-t border-border/70">
              {rowPosts.map((post, i) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="group grid grid-cols-[32px_1fr] items-center gap-3 border-b border-border/70 px-2 py-4 transition-colors hover:bg-primary sm:grid-cols-[50px_1fr_auto] sm:gap-4 sm:px-4"
                >
                  <span className="font-mono text-xs font-extrabold tracking-[0.06em] text-primary/70 group-hover:text-primary-foreground">
                    {pad(i + 1)}
                  </span>
                  <span className="text-[15px] font-bold leading-snug tracking-tight group-hover:text-primary-foreground sm:text-lg">
                    {post.title}
                  </span>
                  <span className="hidden rounded-full border border-primary/35 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-primary group-hover:border-primary-foreground group-hover:text-primary-foreground sm:block">
                    {post.category.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Categories ───────────────────────────────────────────────── */}
      {catsByCount.length > 0 && (
        <section className="pt-12 lg:pt-16" aria-labelledby="categories-heading">
          <div className="container-narrow">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <span className="hc-label">{'// Index'}</span>
                <h2
                  id="categories-heading"
                  className="hc-display mt-2 text-2xl sm:text-3xl"
                >
                  Browse by category
                </h2>
              </div>
              <Link
                href="/categories"
                className="shrink-0 border-b border-primary/40 pb-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-primary transition-colors hover:border-foreground hover:text-foreground"
              >
                All {cats.length}
              </Link>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {catsByCount.map((category) => {
                const count = postCounts.get(category.slug) ?? 0;
                return (
                  <Link
                    key={category.id}
                    href={`/categories/${category.slug}`}
                    className="group inline-flex items-center gap-2 rounded-full border border-primary/25 bg-white/[0.02] px-3.5 py-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    <CategoryIcon
                      icon={category.icon}
                      className="h-3.5 w-3.5 text-primary group-hover:text-primary-foreground"
                      aria-hidden="true"
                    />
                    {category.name}
                    {count > 0 && (
                      <span className="text-primary group-hover:text-primary-foreground">
                        {count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── Open-source tools ────────────────────────────────────────── */}
      <section className="pt-12 lg:pt-16" aria-labelledby="tools-heading">
        <div className="container-narrow">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="hc-label">{'// Open source'}</span>
              <h2 id="tools-heading" className="hc-display mt-2 text-2xl sm:text-3xl">
                {HCO_TOOL_COUNT} tools on GitHub
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                OSINT, web security, Termux, password auditing and forensics —
                free to read, fork and learn from. For authorized testing only.
              </p>
            </div>
            <Link
              href="/tools"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-primary transition-opacity hover:opacity-80"
            >
              Browse all tools
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOP_TOOLS.map((tool) => (
              <a
                key={tool.name}
                href={tool.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col rounded-xl border border-border bg-card/60 p-4 transition-colors hover:border-primary/50 hover:bg-card"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0 break-all font-mono text-[13px] font-bold text-foreground group-hover:text-primary">
                    {tool.name}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-muted-foreground">
                    <Star className="h-3 w-3 text-primary/70" aria-hidden="true" />
                    {tool.stars}
                  </span>
                </span>
                <span className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-muted-foreground">
                  {tool.description}
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── Explore ──────────────────────────────────────────────────── */}
      <section className="pt-12 lg:pt-16" aria-labelledby="explore-heading">
        <div className="container-narrow">
          <span className="hc-label">{'// Tools'}</span>
          <h2 id="explore-heading" className="hc-display mt-2 text-2xl sm:text-3xl">
            Explore the colony
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <Link
                key={f.href}
                href={f.href}
                className="group flex h-full flex-col rounded-2xl border-2 border-primary/20 bg-card p-5 transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-primary hover:shadow-brutal-sm"
              >
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <f.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-lg font-extrabold tracking-tight group-hover:text-primary">
                  {f.title}
                </span>
                <span className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {f.description}
                </span>
                <span className="mt-4 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-primary">
                  {f.cta}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Contribute CTA ───────────────────────────────────────────── */}
      <section className="container-narrow pt-12 lg:pt-16" aria-labelledby="contribute-heading">
        <div className="relative overflow-hidden rounded-2xl bg-primary px-6 py-8 text-primary-foreground shadow-brutal-purple sm:px-10 sm:py-10">
          <div
            className="pointer-events-none absolute inset-0 opacity-10"
            aria-hidden="true"
            style={{
              backgroundImage:
                'linear-gradient(#07090B 1px, transparent 1px), linear-gradient(90deg, #07090B 1px, transparent 1px)',
              backgroundSize: '34px 34px',
            }}
          />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div>
              <span className="font-mono text-[10px] font-extrabold uppercase tracking-[0.2em] opacity-70">
                {'// Contribute'}
              </span>
              <h2
                id="contribute-heading"
                className="hc-display mt-2 max-w-[17ch] text-2xl sm:text-3xl lg:text-4xl"
              >
                Write with us
              </h2>
              <p className="mt-2 max-w-[46ch] text-sm font-medium leading-relaxed opacity-80">
                Practical write-ups from people who build and break things — lab
                notes, post-mortems and walkthroughs on systems you own.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/write-for-us"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-foreground px-5 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-primary transition-opacity hover:opacity-85"
              >
                Submission guidelines
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 rounded-lg border-2 border-primary-foreground/40 px-5 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors hover:border-primary-foreground"
              >
                Contact the team
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Terminal demo ────────────────────────────────────────────── */}
      <section className="container-narrow pt-12 lg:pt-16" aria-labelledby="terminal-heading">
        <span className="hc-label">{'// Live demo'}</span>
        <h2 id="terminal-heading" className="hc-display mt-2 text-2xl sm:text-3xl">
          Ask the colony
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Try HiveMind for answers and Scout for video tutorials — both open in a
          single tap.
        </p>
        <div className="mt-5">
          <p className="sr-only">
            Animated terminal playing a demo session: whoami, cat
            /etc/hackerscolony/about, ls ~/colony, hivemind --ask &quot;What is
            SSRF?&quot;, scout --tutorial menu, echo &quot;Learn. Hack. Build.
            Grow. Together.&quot; and exit.
          </p>
          <HeroTerminal />
          <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
            <Link href="/hivemind" className="transition-colors hover:text-primary">
              <span className="text-primary">hivemind/</span> — ask HiveMind
            </Link>
            <Link href="/scout" className="transition-colors hover:text-primary">
              <span className="text-hco-purple">scout/</span> — video tutorials
            </Link>
          </p>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
    </div>
  );
}
