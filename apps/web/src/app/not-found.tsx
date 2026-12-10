import Link from 'next/link';
import { ArrowLeft, BookOpen, Search, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Custom 404.
 *
 * Deliberately loud (glitching headline, scanline card) but built from the same
 * tokens as the rest of the site — emerald primary, border/muted surfaces and
 * the JetBrains Mono face already used by the hero terminal. No client JS:
 * every motion is a CSS keyframe, and prefers-reduced-motion turns it off.
 */
export default function NotFound() {
  return (
    <section className="relative isolate min-h-[calc(100dvh-4rem)] overflow-hidden">
      <div className="hc-404-grid absolute inset-0" aria-hidden="true" />
      <div className="hc-404-glow absolute inset-0" aria-hidden="true" />

      <div className="container-narrow relative flex min-h-[calc(100dvh-4rem)] flex-col items-center justify-center py-16 text-center">
        <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.45em] text-emerald-400/80">
          err // route_not_found
        </p>

        <span className="hc-glitch font-mono text-[clamp(5rem,22vw,11rem)] font-black leading-[0.85] tracking-tighter" data-text="404">
          404
        </span>

        <h1 className="mt-8 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
          Signal lost in the colony.
        </h1>
        <p className="mt-3 max-w-xl text-balance text-muted-foreground">
          This page is not in the colony&apos;s records — the URL may be wrong, or
          the page was moved or deleted.
        </p>

        {/* Fake-but-honest terminal transcript: it reports a miss, it does not
            claim to have searched anything real. */}
        <div className="mt-9 w-full max-w-xl overflow-hidden rounded-xl border bg-card/80 text-left shadow-2xl shadow-emerald-500/5 backdrop-blur">
          <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" aria-hidden="true" />
            <span className="ml-2 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              <Terminal className="h-3 w-3" aria-hidden="true" />
              hacker@hackerscolony: ~/colony
            </span>
            <span className="ml-auto rounded border border-destructive/30 bg-destructive/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-destructive">
              404
            </span>
          </div>

          <div className="space-y-1.5 p-4 font-mono text-[12px] leading-relaxed sm:text-[13px]">
            <p className="text-foreground">
              <span className="text-emerald-400">$</span> find ./colony -name
              &quot;requested-page&quot;
            </p>
            <p className="text-muted-foreground">→ 0 matches</p>
            <p className="text-foreground">
              <span className="text-emerald-400">$</span> cat ./status
            </p>
            <p className="text-muted-foreground">
              → route: <span className="text-red-400">not found</span> · reason:
              moved, renamed, or never existed
            </p>
            <p className="text-foreground">
              <span className="text-emerald-400">$</span> cd ~
              <span className="hc-caret text-emerald-400" aria-hidden="true" />
            </p>
          </div>
        </div>

        <div className="mt-8 flex w-full max-w-md flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild className="w-full gap-2 sm:w-auto">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to home
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full gap-2 sm:w-auto">
            <Link href="/blog">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Read the blog
            </Link>
          </Button>
          <Button asChild variant="ghost" className="w-full gap-2 sm:w-auto">
            <Link href="/search">
              <Search className="h-4 w-4" aria-hidden="true" />
              Search
            </Link>
          </Button>
        </div>

        <p className="mt-10 font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground/60">
          error 0x194 · hackerscolony.com
        </p>
      </div>
    </section>
  );
}
