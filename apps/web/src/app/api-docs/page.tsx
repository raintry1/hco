import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { pageMetadata } from '@/lib/site-config';

export const metadata: Metadata = pageMetadata({
  title: 'API Docs',
  description:
    'The read-only HTTP endpoints behind Hackers Colony: published posts, categories, tags and service health.',
  path: '/api-docs',
  type: 'article',
});

interface Endpoint {
  method: 'GET' | 'POST';
  path: string;
  summary: string;
  response: string;
  note?: string;
}

const publicEndpoints: Endpoint[] = [
  {
    method: 'GET',
    path: '/api/content/posts',
    summary: 'All published posts with their author, category and tags.',
    response: `[
  {
    "id": "uuid",
    "slug": "example-post",
    "title": "Example Post",
    "description": "Short excerpt",
    "contentFormat": "markdown",
    "publishedAt": "2026-01-01T00:00:00Z",
    "category": { "name": "Web Security", "slug": "web-security" },
    "author": { "name": "Author", "slug": "author" },
    "tags": [{ "name": "XSS", "slug": "xss" }]
  }
]`,
    note: 'Served from this site so browsers never need the internal content service.',
  },
  {
    method: 'GET',
    path: '/api/me',
    summary: 'Whether the current session holds admin access.',
    response: `{ "isAdmin": false }`,
    note: 'Returns a single boolean; the admin allow-list is never exposed.',
  },
  {
    method: 'GET',
    path: '/status',
    summary: 'Live health of the website, content service and database.',
    response: 'HTML status page',
  },
];

const internalEndpoints: Endpoint[] = [
  {
    method: 'GET',
    path: '/health',
    summary: 'Content service liveness check.',
    response: `{ "status": "ok" }`,
  },
  {
    method: 'GET',
    path: '/posts',
    summary: 'Published posts, read from the database under row-level security.',
    response: 'Array of post rows',
  },
  {
    method: 'GET',
    path: '/categories',
    summary: 'All public categories.',
    response: 'Array of category rows',
  },
  {
    method: 'GET',
    path: '/tags',
    summary: 'All public tags.',
    response: 'Array of tag rows',
  },
  {
    method: 'POST',
    path: '/api/track',
    summary: 'First-party analytics ingest (called by the site itself).',
    response: '204 No Content',
  },
];

function EndpointCard({ endpoint }: { endpoint: Endpoint }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-base">
          <Badge variant="secondary" className="font-mono">
            {endpoint.method}
          </Badge>
          <code className="font-mono text-sm">{endpoint.path}</code>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{endpoint.summary}</p>
        <pre className="overflow-x-auto rounded-md border border-border bg-muted/40 p-3 text-xs">
          <code className="font-mono">{endpoint.response}</code>
        </pre>
        {endpoint.note && (
          <p className="text-xs text-muted-foreground">{endpoint.note}</p>
        )}
      </CardContent>
    </Card>
  );
}

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="container-narrow py-12 lg:py-16">
          <div className="max-w-3xl">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
              API Docs
            </h1>
            <p className="text-lg text-muted-foreground">
              Hackers Colony exposes a small set of read-only endpoints. All
              content is public and served over the same origin as the site.
            </p>
          </div>
        </div>
      </header>

      <div className="container-narrow py-12 lg:py-16">
        <div className="max-w-3xl space-y-10">
          <section aria-labelledby="public-heading" className="space-y-4">
            <h2 id="public-heading" className="text-2xl font-bold">
              Public endpoints
            </h2>
            {publicEndpoints.map((endpoint) => (
              <EndpointCard key={endpoint.path} endpoint={endpoint} />
            ))}
          </section>

          <section aria-labelledby="internal-heading" className="space-y-4">
            <h2 id="internal-heading" className="text-2xl font-bold">
              Internal service
            </h2>
            <p className="text-muted-foreground">
              These run behind the reverse proxy and are consumed server-side.
              They are documented for transparency; they are not part of a
              public API contract and may change.
            </p>
            {internalEndpoints.map((endpoint) => (
              <EndpointCard
                key={`${endpoint.method}-${endpoint.path}`}
                endpoint={endpoint}
              />
            ))}
          </section>

          <section aria-labelledby="notes-heading" className="space-y-3">
            <h2 id="notes-heading" className="text-2xl font-bold">
              Notes
            </h2>
            <ul className="space-y-2 text-muted-foreground list-disc pl-6" role="list">
              <li>
                All content reads are gated by row-level security: drafts are
                never returned publicly.
              </li>
              <li>
                Creating, editing and deleting posts happens through the{' '}
                <Link href="/admin" className="text-primary underline underline-offset-2 hover:no-underline">
                  admin area
                </Link>{' '}
                and requires admin access.
              </li>
              <li>
                Live availability of these services is shown on the{' '}
                <Link href="/status" className="text-primary underline underline-offset-2 hover:no-underline">
                  status page
                </Link>
                .
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
