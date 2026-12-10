import type { AnalyticsTopPage } from '@/lib/analytics';

/** Simple horizontal-bar list of the most-viewed paths. Server-rendered. */
export function TopPages({ pages }: { pages: AnalyticsTopPage[] }) {
  if (pages.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No page views recorded yet.
      </p>
    );
  }

  const max = Math.max(...pages.map((p) => p.views), 1);

  return (
    <ul className="space-y-3" role="list">
      {pages.map((page) => (
        <li key={page.path}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-mono text-xs sm:text-sm">{page.path}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {page.views}
            </span>
          </div>
          <div
            className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted"
            role="presentation"
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.max(4, (page.views / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
