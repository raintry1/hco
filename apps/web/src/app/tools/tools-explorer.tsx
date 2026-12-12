'use client';

import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Github,
  Search,
  Star,
  X,
  Youtube,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { HCO_TOOLS, HCO_TOOL_CATEGORIES } from '@/lib/hco-tools';
import { cn } from '@/lib/utils';

/** Colour dot per primary language, so cards are scannable at a glance. */
const LANGUAGE_COLORS: Record<string, string> = {
  Python: '#3572A5',
  Shell: '#89e051',
  PHP: '#4F5D95',
  HTML: '#e34c26',
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Go: '#00ADD8',
  Rust: '#dea584',
  C: '#555555',
  'C++': '#f34b7d',
  Java: '#b07219',
};

const ALL = 'All';

export function ToolsExplorer() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(ALL);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tool of HCO_TOOLS) {
      map.set(tool.category, (map.get(tool.category) ?? 0) + 1);
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return HCO_TOOLS.filter((tool) => {
      if (category !== ALL && tool.category !== category) return false;
      if (!needle) return true;
      const haystack =
        `${tool.name} ${tool.description} ${tool.category} ${tool.language ?? ''}`.toLowerCase();
      return needle.split(/\s+/).every((token) => haystack.includes(token));
    }).sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name));
  }, [query, category]);

  const reset = () => {
    setQuery('');
    setCategory(ALL);
  };

  return (
    <div>
      <div className="flex flex-col gap-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${HCO_TOOLS.length} tools — osint, termux, phishing, forensics…`}
            aria-label="Search Hackers Colony tools"
            className="h-11 border-border bg-card/60 pl-9 pr-10"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <button
            type="button"
            onClick={() => setCategory(ALL)}
            aria-pressed={category === ALL}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
              category === ALL
                ? 'border-primary bg-primary/15 text-primary'
                : 'border-border bg-card/40 text-muted-foreground hover:border-primary/40 hover:text-foreground'
            )}
          >
            All ({HCO_TOOLS.length})
          </button>
          {HCO_TOOL_CATEGORIES.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setCategory(name)}
              aria-pressed={category === name}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                category === name
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border bg-card/40 text-muted-foreground hover:border-primary/40 hover:text-foreground'
              )}
            >
              {name} ({counts.get(name) ?? 0})
            </button>
          ))}
        </div>

        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          {filtered.length} of {HCO_TOOLS.length} tools
          {category !== ALL ? ` · ${category}` : ''}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-card/40 px-6 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            No tool matches “{query}”. Try a broader word like <code className="font-mono text-foreground">osint</code> or{' '}
            <code className="font-mono text-foreground">termux</code>.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-full border border-primary/40 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((tool) => (
            <Card
              key={tool.name}
              className="flex h-full flex-col p-4 transition-colors hover:border-primary/60"
            >
              <div className="flex items-start justify-between gap-3">
                <a
                  href={tool.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 break-all font-mono text-[13px] font-bold leading-5 text-foreground transition-colors hover:text-primary"
                >
                  {tool.name}
                </a>
                {tool.stars > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    <Star className="h-3 w-3 text-primary/70" aria-hidden="true" />
                    {tool.stars}
                  </span>
                )}
              </div>

              <p className="mt-2 flex-1 text-[13px] leading-5 text-muted-foreground">
                {tool.description}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary" className="text-[10px]">
                  {tool.category}
                </Badge>
                {tool.language && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: LANGUAGE_COLORS[tool.language] ?? 'hsl(var(--muted-foreground))' }}
                      aria-hidden="true"
                    />
                    {tool.language}
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-center gap-3 border-t border-border/70 pt-2.5">
                <a
                  href={tool.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground transition-colors hover:text-primary"
                >
                  <Github className="h-3.5 w-3.5" aria-hidden="true" />
                  GitHub
                  <ArrowUpRight className="h-3 w-3 opacity-60" aria-hidden="true" />
                </a>
                {tool.guide && (
                  <a
                    href={tool.guide.replace(/\?.*$/, '')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-primary"
                  >
                    <Youtube className="h-3.5 w-3.5" aria-hidden="true" />
                    Video guide
                  </a>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
