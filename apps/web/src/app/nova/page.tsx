import type { Metadata } from 'next';
import { NovaChat } from '@/components/ai/nova-chat';
import { requireUser } from '@/lib/require-user';
import { defaultOgImage, siteConfig } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Nova AI',
  description:
    'Chat with Nova AI — the Hackers Colony assistant. Ask about cybersecurity, Termux, Linux or programming in English or Hindi.',
  alternates: { canonical: '/nova' },
  openGraph: {
    title: 'Nova AI · Hackers Colony',
    description:
      'Real answers on cybersecurity, Termux and programming — in English or Hindi.',
    url: `${siteConfig.url}/nova`,
    type: 'website',
    images: [defaultOgImage, { url: siteConfig.logo, width: 512, height: 512, alt: 'Nova AI' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nova AI · Hackers Colony',
    description:
      'Real answers on cybersecurity, Termux and programming — in English or Hindi.',
    images: [defaultOgImage.url],
  },
};

export default async function NovaPage() {
  // Same login wall as before: chat is for signed-in members.
  await requireUser('/nova');

  return (
    <div className="min-h-screen py-10 lg:py-14">
      <div className="container-narrow">
        <NovaChat />
      </div>
    </div>
  );
}
