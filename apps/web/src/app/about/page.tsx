import type { Metadata } from 'next';
import Link from 'next/link';
import { Shield, Code, Users, BookOpen, ArrowRight, Globe } from 'lucide-react';
import { getCategories } from '@/lib/api';
import { CategoryIcon } from '@/components/cards/category-icon';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { pageMetadata } from '@/lib/site-config';

export const metadata: Metadata = pageMetadata({
  title: 'About',
  description:
    'Learn about Hackers Colony - our mission, values, and the community behind the platform.',
  path: '/about',
});

const values = [
  { icon: Shield, title: 'Security First', description: 'We prioritize security in everything we do, from code to community.' },
  { icon: Code, title: 'Open Knowledge', description: 'Knowledge should be accessible. We share openly and learn together.' },
  { icon: Users, title: 'Community Driven', description: 'Built by practitioners, for practitioners. No gatekeeping.' },
  { icon: BookOpen, title: 'Continuous Learning', description: 'The threat landscape evolves. So do we. Always learning, always growing.' },
];

const team = [
  {
    name: 'Azhar',
    role: 'Certified Ethical Hacker (CEH)',
    bio: 'Focused on web and application security, vulnerability research, penetration testing, and practical security analysis.',
  },
];

export default async function AboutPage() {
  // The topics grid is the live taxonomy — the same rows the blog uses, so a
  // category added in the admin can never be missing (or invented) here.
  const categories = (await getCategories()) ?? [];

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="pb-10 pt-14 lg:pt-20">
        <div className="container-narrow">
          <div className="mx-auto max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-white/[0.03] px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              Cybersecurity &amp; developer community
            </span>
            <h1 className="hc-display mt-6 text-4xl text-balance sm:text-5xl lg:text-6xl">
              About Hackers Colony
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
              We&apos;re a global community of developers, security researchers, and cybersecurity enthusiasts 
              dedicated to sharing knowledge, discovering vulnerabilities, and building a more secure digital world.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/login">
                <Button size="lg" className="w-full gap-2 sm:w-auto">
                  Join the Community
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/blog">
                <Button variant="outline" size="lg" className="gap-2 w-full sm:w-auto">
                  Read Articles
                  <BookOpen className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Mission */}
      <section className="py-20 lg:py-28">
        <div className="container-narrow">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div>
              <span className="hc-label">// Mission</span>
              <h2 className="hc-display mb-6 mt-2 text-3xl sm:text-4xl">Our Mission</h2>
              <div className="space-y-4 text-lg text-muted-foreground">
                <p>
                  The cybersecurity landscape is vast and constantly evolving. New vulnerabilities emerge daily, 
                  attack techniques become more sophisticated, and the demand for skilled practitioners continues to grow.
                </p>
                <p>
                  Yet, quality educational content is often scattered, behind paywalls, or outdated. 
                  Hackers Colony exists to change that.
                </p>
                <p className="font-semibold text-foreground">
                  We believe that security knowledge should be accessible, practical, and community-driven.
                </p>
              </div>
            </div>
            <div className="relative">
              <div className="aspect-square overflow-hidden rounded-2xl border-2 border-primary/30 bg-card shadow-brutal">
                <div className="flex h-full items-center justify-center">
                  <Globe className="h-32 w-32 text-primary/30" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 lg:py-28" style={{ backgroundColor: 'hsl(var(--muted) / 0.3)' }}>
        <div className="container-narrow">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="hc-label">// Values</span>
            <h2 className="hc-display mb-4 mt-2 text-3xl sm:text-4xl">Our Values</h2>
            <p className="text-muted-foreground text-lg">
              These principles guide everything we do, from the articles we publish to the community we build.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((value) => (
              <Card key={value.title} className="h-full">
                <CardContent className="p-6">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <value.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="mb-2 text-xl font-extrabold tracking-tight">{value.title}</h3>
                  <p className="text-muted-foreground">{value.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Topics */}
      <section className="py-20 lg:py-28">
        <div className="container-narrow">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="hc-label">// Topics</span>
            <h2 className="hc-display mb-4 mt-2 text-3xl sm:text-4xl">What We Cover</h2>
            <p className="text-muted-foreground text-lg">
              From web application security to cryptography, reverse engineering to DevSecOps.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="group rounded-2xl border-2 border-primary/20 bg-card p-6 text-center transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-brutal-sm"
              >
                <div
                  className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${category.color ?? '#10b981'}20` }}
                >
                  <CategoryIcon
                    icon={category.icon}
                    className="h-7 w-7"
                    style={{ color: category.color ?? '#10b981' }}
                  />
                </div>
                <h3 className="font-bold transition-colors group-hover:text-primary">
                  {category.name}
                </h3>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="py-20 lg:py-28" style={{ backgroundColor: 'hsl(var(--muted) / 0.3)' }}>
        <div className="container-narrow">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="hc-label">// Team</span>
            <h2 className="hc-display mb-4 mt-2 text-3xl sm:text-4xl">Core Team</h2>
            <p className="text-muted-foreground text-lg">
              Meet the people behind Hackers Colony.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {team.map((member) => (
              <Card key={member.name} className="text-center max-w-sm mx-auto w-full">
                <CardContent className="p-6">
                  <div
                    className="w-20 h-20 rounded-full mx-auto mb-4 border-2 border-primary/20 bg-primary/10 text-primary flex items-center justify-center text-xl font-semibold"
                    aria-hidden="true"
                  >
                    {member.name.slice(0, 2).toUpperCase()}
                  </div>
                  <h3 className="font-semibold">{member.name}</h3>
                  <p className="text-sm text-primary mb-2">{member.role}</p>
                  <p className="text-sm text-muted-foreground">{member.bio}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 lg:py-28">
        <div className="container-narrow">
          <Card className="border-primary/20">
            <CardContent className="p-8 lg:p-12 text-center">
              <h2 className="hc-display mb-4 text-3xl lg:text-4xl">Ready to Join?</h2>
              <p className="text-muted-foreground text-lg mb-8 max-w-2xl mx-auto">
                Whether you&apos;re a seasoned researcher or just starting your security journey, 
                there&apos;s a place for you in our community.
              </p>
              <Link href="/login">
                <Button size="lg" className="gap-2">
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}