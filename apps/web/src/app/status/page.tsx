import type { Metadata } from 'next';
import { CheckCircle2, AlertTriangle, MinusCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { pageMetadata } from '@/lib/site-config';

export const metadata: Metadata = pageMetadata({
  title: 'Status',
  description:
    'Live health of the Hackers Colony website, content service and database.',
  path: '/status',
  type: 'article',
});

// Always evaluated on request so the checks reflect the site right now.
export const dynamic = 'force-dynamic';

type State = 'operational' | 'down' | 'unknown';

interface Check {
  name: string;
  detail: string;
  state: State;
  latencyMs: number | null;
}

async function probe(path: string): Promise<{ ok: boolean; ms: number | null }> {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) return { ok: false, ms: null };
  const started = Date.now();
  try {
    const res = await fetch(`${base}${path}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    return { ok: res.ok, ms: Date.now() - started };
  } catch {
    return { ok: false, ms: null };
  }
}

export default async function StatusPage() {
  const [health, content] = await Promise.all([
    probe('/health'),
    probe('/posts'),
  ]);

  const checks: Check[] = [
    {
      name: 'Website',
      detail: 'Next.js application serving this page',
      state: 'operational',
      latencyMs: null,
    },
    {
      name: 'Content service',
      detail: 'Express content API health endpoint',
      state: health.ok ? 'operational' : 'down',
      latencyMs: health.ms,
    },
    {
      name: 'Database',
      detail: 'Supabase, reached through the content service',
      state: content.ok ? 'operational' : 'down',
      latencyMs: content.ms,
    },
  ];

  const allOperational = checks.every((c) => c.state === 'operational');
  const checkedAt = new Date().toUTCString();

  const stateMeta: Record<State, { label: string; icon: typeof CheckCircle2; className: string }> = {
    operational: {
      label: 'Operational',
      icon: CheckCircle2,
      className: 'text-emerald-500',
    },
    down: {
      label: 'Unavailable',
      icon: AlertTriangle,
      className: 'text-destructive',
    },
    unknown: {
      label: 'Unknown',
      icon: MinusCircle,
      className: 'text-muted-foreground',
    },
  };

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="container-narrow py-12 lg:py-16">
          <div className="max-w-3xl">
            <div className="flex items-center gap-3 mb-4">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                Status
              </h1>
              <Badge variant={allOperational ? 'success' : 'destructive'}>
                {allOperational ? 'All systems operational' : 'Degraded'}
              </Badge>
            </div>
            <p className="text-lg text-muted-foreground">
              Live checks run every time this page loads. Last checked:{' '}
              <span className="text-foreground">{checkedAt}</span>.
            </p>
          </div>
        </div>
      </header>

      <div className="container-narrow py-12 lg:py-16">
        <div className="max-w-3xl space-y-3">
          {checks.map((check) => {
            const meta = stateMeta[check.state];
            const Icon = meta.icon;
            return (
              <Card key={check.name}>
                <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`h-5 w-5 shrink-0 ${meta.className}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-medium">{check.name}</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {check.detail}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-sm font-medium ${meta.className}`}>
                      {meta.label}
                    </p>
                    {check.latencyMs !== null && (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {check.latencyMs} ms
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <p className="max-w-3xl text-xs text-muted-foreground mt-6">
          These checks report real reachability of the running services — nothing
          is simulated. If something looks wrong, email us from the{' '}
          <a href="/contact" className="underline hover:text-foreground">
            contact page
          </a>
          .
        </p>
      </div>
    </div>
  );
}
