import type { Metadata } from 'next';
import { NovaChat } from '@/components/ai/nova-chat';
import { requireUser } from '@/lib/require-user';
import { defaultOgImage, siteConfig } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'HiveMind',
  description:
    'Chat with HiveMind — the Hackers Colony AI assistant. Ask about cybersecurity, Termux, Linux or programming in English or Hindi.',
  alternates: { canonical: '/hivemind' },
  openGraph: {
    title: 'HiveMind · Hackers Colony',
    description:
      'Real answers on cybersecurity, Termux and programming — in English or Hindi.',
    url: `${siteConfig.url}/hivemind`,
    type: 'website',
    images: [defaultOgImage, { url: siteConfig.logo, width: 512, height: 512, alt: 'HiveMind' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'HiveMind · Hackers Colony',
    description:
      'Real answers on cybersecurity, Termux and programming — in English or Hindi.',
    images: [defaultOgImage.url],
  },
};

export default async function NovaPage() {
  // Same login wall as before: chat is for signed-in members.
  await requireUser('/hivemind');

  return (
    <div className="min-h-screen py-10 lg:py-14">
      <div className="container-narrow">
        <NovaChat />
      </div>
    </div>
  );
}
