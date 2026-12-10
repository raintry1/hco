import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface BlogPaginationProps {
  page: number;
  totalPages: number;
  /** Builds the href for a page number, preserving the active filters. */
  hrefForPage: (page: number) => string;
}

/**
 * Server-rendered pagination for the blog listing. The page numbers are plain
 * links, so paging works without JavaScript and every page has a real URL.
 * Windowed to the current page plus its neighbours so a long archive never
 * renders dozens of buttons.
 */
export function BlogPagination({ page, totalPages, hrefForPage }: BlogPaginationProps) {
  if (totalPages <= 1) return null;

  const windowSize = 2;
  const first = Math.max(1, page - windowSize);
  const last = Math.min(totalPages, page + windowSize);
  const pages: number[] = [];
  for (let p = first; p <= last; p++) pages.push(p);

  return (
    <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
      {page > 1 ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={hrefForPage(page - 1)} rel="prev" className="gap-1">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled className="gap-1">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>
      )}

      <ol className="flex items-center gap-1" role="list">
        {first > 1 && (
          <li>
            <Link
              href={hrefForPage(1)}
              className="inline-flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            >
              1
            </Link>
          </li>
        )}
        {first > 2 && <li className="px-1 text-muted-foreground">…</li>}
        {pages.map((p) => (
          <li key={p}>
            <Link
              href={hrefForPage(p)}
              aria-current={p === page ? 'page' : undefined}
              className={cn(
                'inline-flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm tabular-nums transition-colors',
                p === page
                  ? 'bg-primary font-medium text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              {p}
            </Link>
          </li>
        ))}
        {last < totalPages - 1 && <li className="px-1 text-muted-foreground">…</li>}
        {last < totalPages && (
          <li>
            <Link
              href={hrefForPage(totalPages)}
              className="inline-flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            >
              {totalPages}
            </Link>
          </li>
        )}
      </ol>

      {page < totalPages ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={hrefForPage(page + 1)} rel="next" className="gap-1">
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled className="gap-1">
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </nav>
  );
}
