import type { Metadata } from 'next';
import { Mail, FileText, Shield, PenLine, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { siteConfig, pageMetadata } from '@/lib/site-config';

export const metadata: Metadata = pageMetadata({
  title: 'Write for Us',
  description:
    'Submit a security article to Hackers Colony — what we publish, how to format it, and how to send it.',
  path: '/write-for-us',
  type: 'article',
});

const email = siteConfig.links.email.replace('mailto:', '');

const topics = [
  'Web and application security',
  'Network security and infrastructure',
  'Cryptography',
  'Reverse engineering and binary analysis',
  'Malware analysis',
  'DevOps and cloud security',
  'Secure programming',
  'Security careers and learning paths',
];

const guidelines = [
  {
    icon: PenLine,
    title: 'Write from experience',
    body: 'Tell us what you actually did. Walkthroughs, lab notes and post-mortems are more useful than general overviews.',
  },
  {
    icon: Shield,
    title: 'Keep it lawful and safe',
    body: 'Only publish techniques that were run on your own systems or with explicit permission. No real victim data, credentials or live malware links.',
  },
  {
    icon: FileText,
    title: 'Format it for the blog',
    body: 'Use headings, short paragraphs, code blocks and images. You can write in Markdown, HTML or plain text — we publish all three with the same styling.',
  },
];

export default function WriteForUsPage() {
  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="container-narrow py-12 lg:py-16">
          <div className="max-w-3xl">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
              Write for Us
            </h1>
            <p className="text-lg text-muted-foreground">
              Hackers Colony is built on write-ups from people who build and
              break things. If you have something practical to share, we would
              like to read it.
            </p>
          </div>
        </div>
      </header>

      <div className="container-narrow py-12 lg:py-16">
        <div className="max-w-3xl space-y-12">
          <section aria-labelledby="topics-heading">
            <h2 id="topics-heading" className="text-2xl font-bold mb-4">
              What we publish
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2" role="list">
              {topics.map((topic) => (
                <li key={topic} className="text-muted-foreground">
                  {topic}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="guidelines-heading">
            <h2 id="guidelines-heading" className="text-2xl font-bold mb-4">
              Submission guidelines
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {guidelines.map(({ icon: Icon, title, body }) => (
                <Card key={title}>
                  <CardContent className="p-5">
                    <Icon className="h-5 w-5 text-primary mb-3" aria-hidden="true" />
                    <h3 className="font-semibold mb-2">{title}</h3>
                    <p className="text-sm text-muted-foreground">{body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section aria-labelledby="how-heading">
            <h2 id="how-heading" className="text-2xl font-bold mb-4">
              How to submit
            </h2>
            <ol className="space-y-3 text-muted-foreground list-decimal pl-6" role="list">
              <li>
                Send your draft to{' '}
                <a
                  href={siteConfig.links.email}
                  className="text-primary underline underline-offset-2 hover:no-underline"
                >
                  {email}
                </a>
                , or open a pull request if you would rather write directly in
                the repository.
              </li>
              <li>
                Include a short title, a one-line summary and the format you
                wrote in (Markdown, HTML or plain text).
              </li>
              <li>
                We review every submission. If it needs changes we will reply
                with notes; if it is ready we will schedule it and credit you as
                the author.
              </li>
            </ol>
            <p className="text-sm text-muted-foreground mt-4">
              We do not publish paid placements or sponsored content, and we do
              not accept articles that have already been published elsewhere.
            </p>
          </section>

          <div className="rounded-lg border bg-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="font-semibold">Ready to send something?</h2>
              <p className="text-sm text-muted-foreground">
                Email your draft and we will take it from there.
              </p>
            </div>
            <Button asChild className="gap-2">
              <a href={siteConfig.links.email}>
                <Mail className="h-4 w-4" aria-hidden="true" />
                Email your draft
                <Send className="h-4 w-4" aria-hidden="true" />
              </a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
