import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Users, Sparkles, Zap, Newspaper } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { HeroTerminal } from '@/components/home/hero-terminal';
import { BlogCard } from '@/components/cards/blog-card';
import { getLatestPosts } from '@/lib/api';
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
      ],
    },
  ],
};

const features = [
  {
    icon: Sparkles,
    title: 'Nova AI',
    description: 'Ask anything about cybersecurity, Termux, or tech — Hinglish, Hindi or English.',
    href: '/nova',
    cta: 'Chat with Nova AI',
  },
  {
    icon: Zap,
    title: 'Bolt Video Bot',
    description: 'Video tutorials and Termux commands. Type “menu” in the bot and learn.',
    href: '/bolt',
    cta: 'Open Bolt Bot',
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

export default async function HomePage() {
  // The newest published posts, straight from the content service. When the
  // archive is empty the section is omitted rather than padded.
  const recentPosts = await getLatestPosts(6);

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 lg:py-32" aria-labelledby="hero-heading">
        <div className="container-narrow">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
              Cybersecurity &amp; developer community
            </div>
            <h1
              id="hero-heading"
              className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-balance mb-6 text-foreground"
            >
              Learn. Hack. Build. Grow Together.
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto text-balance">
              A community-driven platform for developers and cybersecurity enthusiasts. Share knowledge, discover vulnerabilities, and level up your skills.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/blog">
                <Button size="lg" className="gap-2 w-full sm:w-auto">
                  Explore Blog
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg" className="gap-2 w-full sm:w-auto">
                  Join Community
                  <Users className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Animated terminal */}
          <div className="mt-16">
            <p className="sr-only">
              Animated terminal playing a demo session: whoami, cat
              /etc/hackerscolony/about, ls ~/colony, nova --ask &quot;What is
              SSRF?&quot;, bolt --tutorial menu, echo &quot;Learn. Hack. Build.
              Grow. Together.&quot; and exit.
            </p>
            <HeroTerminal />
            {/* The directories the terminal lists lead to their real pages. */}
            <p className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
              <Link href="/nova" className="transition-colors hover:text-foreground">
                <span className="text-cyan-300">nova-ai/</span> — ask Nova AI
              </Link>
              <Link href="/bolt" className="transition-colors hover:text-foreground">
                <span className="text-amber-300">bolt-bot/</span> — video tutorials bot
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 lg:py-24 bg-muted/30" aria-labelledby="features-heading">
        <div className="container-narrow">
          <div className="max-w-2xl mb-12">
            <h2 id="features-heading" className="text-3xl font-bold">Explore the Colony</h2>
            <p className="text-muted-foreground mt-2">AI guidance, video tutorials, articles and community — everything in one place.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <Card key={f.href} className="h-full hover:border-primary/50 transition-colors group">
                <CardContent className="p-6 flex flex-col h-full">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <f.icon className="h-6 w-6 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">{f.title}</h3>
                  <p className="text-muted-foreground flex-1">{f.description}</p>
                  <Link
                    href={f.href}
                    className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    {f.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Blogs — the last 6 published posts, real rows only */}
      {recentPosts.length > 0 && (
        <section className="py-16 lg:py-24" aria-labelledby="recent-blogs-heading">
          <div className="container-narrow">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="recent-blogs-heading" className="text-3xl font-bold">
                  Recent Blogs
                </h2>
                <p className="mt-2 text-muted-foreground">
                  The latest write-ups from the team.
                </p>
              </div>
              <Link
                href="/blog"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                View all posts
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {recentPosts.map((post) => (
                <BlogCard key={post.id} post={post} showAuthor showReadingTime />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* What this is for — deliberately no counters or invented figures. */}
      <section className="py-16 lg:py-24" aria-labelledby="purpose-heading">
        <div className="container-narrow">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
            <h2 id="purpose-heading" className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              Open security knowledge, written by practitioners.
            </h2>
            <div className="space-y-4 text-lg text-muted-foreground">
              <p>
                Hackers Colony is where people who break and defend systems write down
                what they learn — web security, cryptography, reverse engineering,
                malware analysis and DevSecOps.
              </p>
              <p>
                Every article is published by the team and reviewed before it goes live.
                No filler, no invented numbers — just practical write-ups you can follow
                along with.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contribute — points at the two real ways to take part: the
          submission guidelines and the contact channels. */}
      <section className="py-16 lg:py-24 bg-muted/30" aria-labelledby="contribute-heading">
        <div className="container-narrow">
          <Card className="border-primary/20">
            <CardContent className="p-8 text-center lg:p-12">
              <div className="mx-auto max-w-2xl">
                <h2 id="contribute-heading" className="mb-4 text-3xl font-bold lg:text-4xl">
                  Write with us
                </h2>
                <p className="mb-8 text-lg text-muted-foreground">
                  Practical write-ups from people who build and break things —
                  lab notes, post-mortems and walkthroughs on systems you own or
                  are allowed to test.
                </p>
                <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
                  <Button asChild className="w-full gap-2 sm:w-auto">
                    <Link href="/write-for-us">
                      Submission guidelines
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full gap-2 sm:w-auto">
                    <Link href="/contact">
                      Contact the team
                      <Users className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
    </div>
  );
}
