import type { Metadata } from 'next';
import { BoltChat } from '@/components/ai/bolt-chat';
import { requireUser } from '@/lib/require-user';

export const metadata: Metadata = {
  title: 'Bolt Video Bot',
  description: 'Ask Bolt — ethical hacking video tutorials and Termux commands.',
};

/**
 * Bolt Bot — the keyword-driven tutorial bot (type "menu" for the full list).
 * The original page, served at /bolt; /chat permanently redirects here so the
 * old URL keeps working. The chat card fills the viewport under the site
 * header, like the standalone bolt-bot page it replaces.
 */
export default async function BoltPage() {
  await requireUser('/bolt');
  return (
    <div className="container-narrow py-6 lg:py-8">
      <BoltChat />
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Tutorials are for education on your own systems. ·{' '}
        <a href="/nova" className="underline hover:text-foreground">
          Smart answers? Ask Nova AI
        </a>
      </p>
    </div>
  );
}
