'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import type { PluggableList } from 'unified';
import type { PostContentFormat } from '@hco/shared';
import { cn } from '@/lib/utils';
import { Heading, Prose, CodeInline } from '@/components/typography/prose';

/**
 * Renders a post body in any of the three authoring formats, with identical
 * typography and spacing for all of them:
 *
 *   text      — escaped and rendered as paragraphs; single newlines preserved
 *               as line breaks inside a paragraph. Never interpreted as markup.
 *   html      — a full HTML document, including its own <style> block, rendered
 *               in a sandboxed iframe with the article's typography injected. It
 *               can never touch the parent page: the frame has no allow-same-origin.
 *   markdown  — parsed by react-markdown with GFM (tables, strikethrough,
 *               task lists, autolinks); raw HTML in the source is dropped.
 *
 * Markdown is sanitized, so no author payload can inject a script or an on*
 * handler. HTML is isolated in the iframe instead of being sanitized, which is
 * what lets authors use a complete document and real CSS.
 */

// Allowed tags/attributes for author HTML. Built on the conservative
// GitHub-flavored default (which already drops <script>/<style>, on* handlers
// and unsafe URL protocols) and widened only for the tags a blog post needs.
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'p',
    'a',
    'img',
    'figure',
    'figcaption',
    'ul',
    'ol',
    'li',
    'code',
    'pre',
    'blockquote',
    'strong',
    'em',
    'br',
    'hr',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
  ],
  attributes: {
    ...defaultSchema.attributes,
    a: [...(defaultSchema.attributes?.a ?? []), 'target', 'rel', 'title'],
    img: [['src'], ['alt'], ['title'], ['width'], ['height']],
    code: [['className', /^language-./], 'className'],
    th: [...(defaultSchema.attributes?.th ?? []), 'align'],
    td: [...(defaultSchema.attributes?.td ?? []), 'align'],
  },
};

/** Plain text: escape by construction (React text nodes), preserve breaks. */
function TextBody({ content }: { content: string }) {
  const paragraphs = content.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <>
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="my-4 whitespace-pre-line">
          {paragraph}
        </p>
      ))}
    </>
  );
}

const components: Components = {
  // Body headings sit under the page's own <h1> (the post title), so a
  // markdown `#` is demoted to an <h2> to keep one h1 per page.
  h1: ({ children }) => <Heading level={2}>{children}</Heading>,
  h2: ({ children }) => <Heading level={2}>{children}</Heading>,
  h3: ({ children }) => <Heading level={3}>{children}</Heading>,
  h4: ({ children }) => <Heading level={4}>{children}</Heading>,
  h5: ({ children }) => <Heading level={4}>{children}</Heading>,
  h6: ({ children }) => <Heading level={4}>{children}</Heading>,
  p: ({ children }) => <p>{children}</p>,
  strong: ({ children }) => <strong>{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  ul: ({ children }) => <ul className="list-disc pl-6 space-y-2">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-6 space-y-2">{children}</ol>,
  li: ({ children }) => <li>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-primary pl-4 italic text-muted-foreground my-4">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-border my-8" />,
  a: ({ href, children }) => {
    const external = typeof href === 'string' && /^https?:\/\//i.test(href);
    return (
      <a
        href={href}
        className="text-primary underline underline-offset-2 hover:no-underline"
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
      >
        {children}
      </a>
    );
  },
  // `code` is used for both inline spans and fenced blocks; a `language-*`
  // class marks the block case, which is styled by its <pre> wrapper instead.
  code: ({ className, children }) => {
    const isBlock = /language-/.test(className ?? '');
    if (isBlock) {
      return <code className={cn('font-mono text-sm', className)}>{children}</code>;
    }
    return <CodeInline>{children}</CodeInline>;
  },
  pre: ({ children }) => (
    <pre className="bg-muted p-4 rounded-lg overflow-x-auto my-4 border border-border">
      {children}
    </pre>
  ),
  // Content images: fixed 16:9 frame, object-fit cover, lazy loading, and a
  // caption/alt so a wide or tall source can never distort or overflow.
  img: ({ src, alt }) => {
    if (typeof src !== 'string' || src.trim() === '') return null;
    return (
      <figure className="my-6">
        <span className="block relative aspect-video overflow-hidden rounded-lg border border-border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt ?? ''}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </span>
        {alt ? (
          <figcaption className="text-center text-sm text-muted-foreground mt-2">
            {alt}
          </figcaption>
        ) : null}
      </figure>
    );
  },
  table: ({ children }) => (
    <div className="my-6 overflow-x-auto">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-border bg-muted/50 px-3 py-2 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="border border-border px-3 py-2">{children}</td>,
};

interface ArticleContentProps {
  content: string;
  /** How the body was authored. Defaults to markdown (the DB default). */
  format?: PostContentFormat;
  className?: string;
}

export function ArticleContent({
  content,
  format = 'markdown',
  className,
}: ArticleContentProps) {
  const proseClass = cn('prose-emerald', className);

  if (format === 'text') {
    return (
      <Prose className={proseClass}>
        <TextBody content={content} />
      </Prose>
    );
  }

  if (format === 'html') {
    return <HtmlArticle content={content} />;
  }

  // Markdown never runs rehype-raw, so any HTML embedded in it is dropped; the
  // sanitize pass is kept for defence in depth.
  const rehypePlugins: PluggableList = [[rehypeSanitize, sanitizeSchema]];

  return (
    <Prose className={proseClass}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={rehypePlugins}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </Prose>
  );
}

/**
 * Typography injected into every HTML article frame. Hardcoded colours (the
 * site's CSS custom properties do not exist inside the iframe) chosen to match
 * the Markdown/plain-text prose: near-white body copy, emerald links, muted
 * borders and the same mono stack for code.
 */
const ARTICLE_STYLES = `
:root { color-scheme: dark; }
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: transparent; }
body {
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: #f5f5f5;
  font-size: 16px;
  line-height: 1.75;
  overflow-wrap: break-word;
}
h1, h2, h3, h4, h5, h6 {
  margin: 2rem 0 1rem;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.01em;
  color: #fafafa;
}
h1 { font-size: 1.875rem; }
h2 { font-size: 1.5rem; }
h3 { font-size: 1.25rem; }
h4, h5, h6 { font-size: 1.125rem; }
h1:first-child, h2:first-child, h3:first-child, h4:first-child { margin-top: 0; }
p { margin: 1.25rem 0; }
a { color: #34d399; text-decoration: underline; text-underline-offset: 2px; }
a:hover { color: #6ee7b7; }
strong { font-weight: 600; color: #fafafa; }
ul, ol { margin: 1.25rem 0; padding-left: 1.5rem; }
ul { list-style: disc; }
ol { list-style: decimal; }
li { margin: 0.5rem 0; }
blockquote {
  margin: 1.5rem 0;
  padding: 0.25rem 0 0.25rem 1rem;
  border-left: 3px solid #34d399;
  color: #a3a3a3;
  font-style: italic;
}
code {
  font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.875em;
  padding: 0.1rem 0.3rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
}
pre {
  margin: 1.5rem 0;
  padding: 1rem;
  overflow-x: auto;
  border: 1px solid #2a2a2a;
  border-radius: 8px;
  background: #0f0f0f;
}
pre code { padding: 0; border: 0; background: none; font-size: 0.875rem; }
img, video, iframe { max-width: 100%; }
img { height: auto; border-radius: 8px; }
table { width: 100%; margin: 1.5rem 0; border-collapse: collapse; font-size: 0.9375rem; }
th, td { padding: 0.5rem 0.75rem; border: 1px solid #2a2a2a; text-align: left; }
th { background: rgba(255, 255, 255, 0.05); font-weight: 600; }
hr { margin: 2rem 0; border: 0; border-top: 1px solid #2a2a2a; }
figure { margin: 1.5rem 0; }
figcaption { margin-top: 0.5rem; color: #a3a3a3; font-size: 0.875rem; text-align: center; }
::selection { background: rgba(52, 211, 153, 0.3); }
`;

/** Reports the document height to the parent so the frame can grow. */
const RESIZE_SCRIPT = `<script>
(function () {
  function send() {
    var body = document.body;
    var root = document.documentElement;
    var height = Math.max(
      body ? body.scrollHeight : 0,
      root ? root.scrollHeight : 0
    );
    parent.postMessage({ type: 'hco:article-height', height: height }, '*');
  }
  window.addEventListener('load', send);
  window.addEventListener('resize', send);
  if (window.ResizeObserver && document.body) {
    new ResizeObserver(send).observe(document.body);
  }
  send();
})();
</script>`;

/**
 * Wraps author HTML into a complete document, keeping a full document intact
 * when one was written (doctype/html/head/body) and injecting the shared
 * styles plus the height reporter into it.
 */
function buildHtmlDocument(content: string): string {
  const trimmed = content.trim();
  const looksLikeDocument = /^\s*(<!doctype|<html[\s>])/i.test(trimmed);
  const headInjection = `<style>${ARTICLE_STYLES}</style>`;

  if (!looksLikeDocument) {
    return `<!doctype html><html><head><meta charset="utf-8">${headInjection}</head><body>${trimmed}${RESIZE_SCRIPT}</body></html>`;
  }

  let doc = trimmed;
  if (/<\/head>/i.test(doc)) {
    doc = doc.replace(/<\/head>/i, `${headInjection}</head>`);
  } else if (/<html[^>]*>/i.test(doc)) {
    doc = doc.replace(/<html[^>]*>/i, (tag) => `${tag}<head>${headInjection}</head>`);
  } else {
    doc = `${headInjection}${doc}`;
  }

  return /<\/body>/i.test(doc)
    ? doc.replace(/<\/body>/i, `${RESIZE_SCRIPT}</body>`)
    : `${doc}${RESIZE_SCRIPT}`;
}

/**
 * Full HTML/CSS article, rendered like an HTML runner but isolated: the frame's
 * sandbox has scripts and popups only — never allow-same-origin — so author
 * markup cannot read cookies, local storage or the parent DOM. Scripts are only
 * there so the frame can report its height back for a seamless, unscrolled fit.
 */
function HtmlArticle({ content }: { content: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(480);
  const srcDoc = useMemo(() => buildHtmlDocument(content), [content]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { type?: unknown; height?: unknown } | null;
      if (data?.type !== 'hco:article-height' || typeof data.height !== 'number') return;
      const next = Math.max(240, Math.min(20000, Math.round(data.height)));
      setHeight((prev) => (Math.abs(prev - next) > 1 ? next : prev));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <iframe
      ref={iframeRef}
      title="Article content"
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      loading="lazy"
      className="block w-full border-0 bg-transparent"
      style={{ height }}
    />
  );
}
