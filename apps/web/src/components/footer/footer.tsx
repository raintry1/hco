import Link from 'next/link';
import { siteConfig } from '@/lib/site-config';
import {
  Twitter,
  Github,
  MessageCircle,
  Mail,
  Facebook,
  Instagram,
  Youtube,
} from 'lucide-react';

/**
 * Every entry here points at a real, working destination. There is no
 * href-optional/placeholder path: a link without a target cannot be added by
 * accident (that was how the old dead "Style Guide"/"API Docs" rows existed).
 */
type FooterLink = { label: string; href: string; external?: boolean };

export function Footer() {
  const currentYear = new Date().getFullYear();

  const footerLinks: Record<string, FooterLink[]> = {
    Platform: [
      { label: 'Home', href: '/' },
      { label: 'Blog', href: '/blog' },
      { label: 'Tools', href: '/tools' },
      { label: 'HiveMind', href: '/hivemind' },
      { label: 'Scout', href: '/scout' },
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
    Community: [
      { label: 'Discord', href: siteConfig.links.discord, external: true },
      { label: 'YouTube · Tech', href: siteConfig.links.youtube, external: true },
      { label: 'YouTube · Linux', href: siteConfig.links.youtubeLinux, external: true },
      { label: 'YouTube · Termux', href: siteConfig.links.youtubeTermux, external: true },
      { label: 'Instagram', href: siteConfig.links.instagram, external: true },
      { label: 'X (Twitter)', href: siteConfig.links.twitter, external: true },
      { label: 'GitHub', href: siteConfig.links.github, external: true },
      { label: 'Facebook', href: siteConfig.links.facebook, external: true },
    ],
    Resources: [
      { label: 'Write for Us', href: '/write-for-us' },
      { label: 'API Docs', href: '/api-docs' },
      { label: 'Status', href: '/status' },
    ],
    Legal: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Cookie Policy', href: '/cookies' },
      { label: 'Security', href: '/security' },
    ],
  };

  const socialLinks = [
    { icon: Youtube, href: siteConfig.links.youtube, label: 'YouTube', external: true },
    { icon: Instagram, href: siteConfig.links.instagram, label: 'Instagram', external: true },
    { icon: Twitter, href: siteConfig.links.twitter, label: 'X (Twitter)', external: true },
    { icon: Github, href: siteConfig.links.github, label: 'GitHub', external: true },
    { icon: MessageCircle, href: siteConfig.links.discord, label: 'Discord', external: true },
    { icon: Facebook, href: siteConfig.links.facebook, label: 'Facebook', external: true },
    { icon: Mail, href: siteConfig.links.email, label: 'Email', external: true },
  ];

  return (
    <footer className="mt-16 border-t border-primary/15" role="contentinfo">
      <div className="container-narrow py-12 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-2">
            <Link href="/" className="flex items-center gap-2" aria-label="Hackers Colony — Home">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary font-mono text-xs font-black text-primary-foreground">
                H
              </span>
              <span className="text-lg font-extrabold tracking-tight text-foreground">
                Hackers Colony
              </span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Learn. Hack. Build. Grow Together. A community-driven platform for
              developers and cybersecurity enthusiasts.
            </p>
            <div className="flex gap-2">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  className="grid h-9 w-9 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  aria-label={social.label}
                  target={social.external ? '_blank' : undefined}
                  rel={social.external ? 'noopener noreferrer' : undefined}
                >
                  <social.icon className="h-4 w-4" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {Object.entries(footerLinks).map(([category, links]) => (
            <nav key={category} aria-label={category}>
              <h3 className="hc-label mb-4">{category}</h3>
              <ul className="space-y-2.5" role="list">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-primary"
                      target={link.external ? '_blank' : undefined}
                      rel={link.external ? 'noopener noreferrer' : undefined}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border/70 pt-7 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground md:flex-row">
          <p className="text-center md:text-left">
            © {currentYear} {siteConfig.name}. All rights reserved.
          </p>
          <p className="text-center md:text-right">
            Built by the Hackers Colony community.
          </p>
        </div>
      </div>
    </footer>
  );
}
