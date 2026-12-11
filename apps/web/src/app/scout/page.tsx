import type { Metadata } from 'next';
import { BoltChat } from '@/components/ai/bolt-chat';
import { requireUser } from '@/lib/require-user';
import { defaultOgImage, siteConfig } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Scout Video Bot',
  description: 'Ask Scout — ethical hacking video tutorials and Termux commands.',
  alternates: { canonical: '/scout' },
  openGraph: {
    title: 'Scout · Hackers Colony',
    description: 'Ethical hacking video tutorials and Termux commands, one tap away.',
    url: `${siteConfig.url}/scout`,
    type: 'website',
    images: [defaultOgImage],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Scout · Hackers Colony',
    description: 'Ethical hacking video tutorials and Termux commands, one tap away.',
    images: [defaultOgImage.url],
  },
};

/**
 * Scout — the keyword-driven tutorial bot (type "menu" for the full list).
 * The original page, served at /bolt; /bolt and /chat permanently redirect here so the
 * old URL keeps working. The chat card fills the viewport under the site
 * header, like the standalone bolt-bot page it replaces.
 */
export default async function ScoutPage() {
  await requireUser('/scout');
  return (
    <div data-fullscreen="" className="h-[calc(100dvh-3.5rem)] w-full pt-3">
      <BoltChat />
    </div>
  );
}
