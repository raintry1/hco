import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Facebook,
  Github,
  Instagram,
  Mail,
  MessageCircle,
  ShieldAlert,
  Sparkles,
  Twitter,
  Youtube,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pageMetadata, siteConfig } from '@/lib/site-config';
import {
  HCO_GITHUB_URL,
  HCO_TOOL_CATEGORY_COUNTS,
  HCO_TOOL_COUNT,
  HCO_TOOLS,
  HCO_TOOLS_UPDATED,
} from '@/lib/hco-tools';
import { HCO_SOCIALS, type HcoSocial } from '@/lib/hco-socials';
import { ToolsExplorer } from './tools-explorer';

export const metadata: Metadata = pageMetadata({
  title: `Tools — ${HCO_TOOL_COUNT} open-source cybersecurity projects`,
  description:
    `Browse ${HCO_TOOL_COUNT} free, open-source cybersecurity tools by Hackers Colony: OSINT, web security, Termux, password auditing, forensics, AI assistants and more. Every project links to GitHub.`,
  path: '/tools',
});

const SOCIAL_ICONS: Record<HcoSocial['icon'], LucideIcon> = {
  youtube: Youtube,
  instagram: Instagram,
  facebook: Facebook,
  twitter: Twitter,
  discord: MessageCircle,
  github: Github,
  mail: Mail,
};

const updatedLabel = new Date(`${HCO_TOOLS_UPDATED}T00:00:00Z`).toLocaleDateString('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export default function ToolsPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Hackers Colony Tools',
    description: `${HCO_TOOL_COUNT} free, open-source cybersecurity tools published by Hackers Colony on GitHub.`,
    url: `${siteConfig.url}/tools`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: HCO_TOOL_COUNT,
      itemListElement: HCO_TOOLS.map((tool, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: tool.name,
        description: tool.description,
        url: tool.url,
      })),
    },
  };

  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        // Static, server-built data only (names/URLs from lib/hco-tools.ts).
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero */}
      <section className="pb-8 pt-14 lg:pt-20">
        <div className="container-narrow">
          <div className="max-w-3xl">
            <span className="hc-label">{'// Open source'}</span>
            <h1 className="hc-display mt-3 text-4xl text-balance sm:text-5xl lg:text-6xl">
              Hackers Colony Tools
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
              {HCO_TOOL_COUNT} free, open-source cybersecurity projects built by the Hackers
              Colony team. Recon, web security, Termux, password auditing, forensics, AI
              assistants and more — every card links straight to GitHub.
            </p>

            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              <span>{HCO_TOOL_COUNT} tools</span>
              <span>{HCO_TOOL_CATEGORY_COUNTS.length} categories</span>
              <span>100% open source</span>
              <span>Updated {updatedLabel}</span>
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="gap-2">
                <a href={HCO_GITHUB_URL} target="_blank" rel="noopener noreferrer">
                  <Github className="h-4 w-4" aria-hidden="true" />
                  View all on GitHub
                </a>
              </Button>
              <Button asChild variant="outline" size="lg" className="gap-2">
                <Link href="/hivemind">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Ask HiveMind
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="pb-9">
        <div className="container-narrow">
          <div className="flex gap-3 rounded-2xl border border-primary/25 bg-card/50 px-4 py-3.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-[13px] leading-6 text-muted-foreground">
              <span className="font-semibold text-foreground">Educational use only.</span>{' '}
              These tools are published for learning, security research and authorized
              testing. Never run them against systems or accounts you do not own or have
              written permission to test. Using them to harm people or break the law is not
              endorsed by Hackers Colony. See our{' '}
              <Link href="/security" className="text-primary underline underline-offset-2">
                security policy
              </Link>{' '}
              and{' '}
              <Link href="/terms" className="text-primary underline underline-offset-2">
                terms
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Catalog */}
      <section className="pb-16">
        <div className="container-narrow">
          <ToolsExplorer />
        </div>
      </section>

      {/* Official channels */}
      <section className="border-t border-primary/15 py-14">
        <div className="container-narrow">
          <div className="max-w-2xl">
            <span className="hc-label">{'// Community'}</span>
            <h2 className="hc-display mt-2 text-3xl sm:text-4xl">Follow Hackers Colony</h2>
            <p className="mt-3 text-muted-foreground">
              Tutorials, releases and community support live on these official channels.
            </p>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HCO_SOCIALS.map((social) => {
              const Icon = SOCIAL_ICONS[social.icon];
              return (
                <a
                  key={social.label}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3 rounded-xl border border-border bg-card/50 px-4 py-3.5 transition-colors hover:border-primary/50 hover:bg-card"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">
                      {social.label}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {social.handle}
                    </span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </a>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
