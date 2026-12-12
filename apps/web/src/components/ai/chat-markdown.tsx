'use client';

import { memo } from 'react';
import Link from 'next/link';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { cn } from '@/lib/utils';

/**
 * Markdown renderer for assistant answers in the chat UI.
 *
 * Uses the same battle-tested stack as blog articles (react-markdown + GFM +
 * sanitize) so headings, lists, tables, links and fenced code all render
 * properly while raw HTML and unsafe URLs are dropped. Styling is compact
 * because answers live inside a chat bubble, not a full-width article.
 */

// GitHub-flavoured default already blocks <script>, on* handlers and unsafe
// protocols; we only widen link attributes so external links can open in a new
// tab. Raw HTML is additionally skipped by `skipHtml`.
const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    a: [...(defaultSchema.attributes?.a ?? []), 'target', 'rel', 'title'],
    code: [['className', /^language-./], 'className'],
  },
};

function safeHref(href: string | undefined): string | null {
  if (!href) return null;
  if (href.startsWith('#')) return href;
  // Internal paths only: "//evil.com" is protocol-relative and must not be
  // treated as a same-site link.
  if (href.startsWith('/') && !href.startsWith('//') && !href.includes('\\')) {
    return href;
  }
  if (/^(https?:|mailto:)/i.test(href)) return href;
  return null;
}

const components: Components = {
  h1: ({ children }) => (
    <p className="mb-1.5 mt-3 text-[15px] font-bold text-foreground first:mt-0">{children}</p>
  ),
  h2: ({ children }) => (
    <p className="mb-1.5 mt-3 text-[15px] font-bold text-foreground first:mt-0">{children}</p>
  ),
  h3: ({ children }) => (
    <p className="mb-1 mt-2.5 text-[14px] font-semibold text-foreground first:mt-0">{children}</p>
  ),
  h4: ({ children }) => (
    <p className="mb-1 mt-2.5 text-[13.5px] font-semibold text-foreground first:mt-0">{children}</p>
  ),
  p: ({ children }) => <p className="my-1.5 first:mt-0 last:mb-0">{children}</p>,
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => <del className="opacity-70">{children}</del>,
  ul: ({ children }) => (
    <ul className="my-1.5 list-disc space-y-0.5 pl-5 marker:text-primary/70">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-1.5 list-decimal space-y-0.5 pl-5 marker:text-primary/70">{children}</ol>
  ),
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-primary/40 pl-3 italic text-muted-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-3 border-border" />,
  a: ({ href, children }) => {
    const safe = safeHref(href);
    const className =
      'text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary';
    if (!safe) return <span className="text-foreground">{children}</span>;
    if (safe.startsWith('/') || safe.startsWith('#')) {
      return (
        <Link href={safe} className={className}>
          {children}
        </Link>
      );
    }
    return (
      <a
        href={safe}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className={className}
      >
        {children}
      </a>
    );
  },
  // Inline code gets its own chip; fenced blocks are styled by <pre> and the
  // scoped `.chat-markdown pre code` rule (globals.css) resets the chip.
  code: ({ className, children }) => (
    <code
      className={cn(
        'rounded border border-border bg-muted/60 px-1 py-0.5 font-mono text-[0.85em]',
        className
      )}
    >
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-lg border border-border bg-muted/50 p-3 font-mono text-[12.5px] leading-6">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-left text-[12.5px]">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted/60">{children}</thead>,
  th: ({ children }) => (
    <th className="border-b border-border px-2.5 py-1.5 font-semibold text-foreground">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-border/60 px-2.5 py-1.5 align-top">{children}</td>
  ),
  // Model-supplied remote images are never loaded inside a chat answer.
  img: () => null,
};

export const ChatMarkdown = memo(function ChatMarkdown({ text }: { text: string }) {
  return (
    <div className="chat-markdown break-words text-[15px] leading-7 text-foreground/95">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}
        components={components}
        skipHtml
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
