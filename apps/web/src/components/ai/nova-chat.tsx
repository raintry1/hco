'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  ArrowUpRight,
  RotateCcw,
  Loader2,
  Copy,
  Check,
  Trash2,
  Bot,
  ShieldCheck,
  Search,
  ChevronDown,
} from 'lucide-react';
import {
  NOVA,
  NOVA_HISTORY_KEY,
  NOVA_STARTERS,
  describeNovaError,
  extractNovaText,
} from '@/lib/nova-config';

/** One cited web source shown under an answer. */
interface SourceLink {
  title: string;
  url: string;
}

type ChatStatusKind = 'thinking' | 'searching' | 'writing';

interface Msg {
  id: number;
  role: 'user' | 'nova';
  text: string;
  /** Set on a HiveMind message that failed; it can be retried. */
  failed?: boolean;
  /** True while tokens are still arriving, so the caret keeps blinking. */
  streaming?: boolean;
  /** Web sources cited by this answer (persisted with the turn). */
  sources?: SourceLink[];
}

const GREETING = `Hey! I'm HiveMind — the ${NOVA.identity}. Ask me anything about cybersecurity, Termux or tech: type below, or pick one of the suggestions above.`;

let nextId = 1;

function messageId() {
  return nextId++;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Minimal, safe renderer: everything is HTML-escaped first, then a small set of
 * markdown-ish tokens (bold, inline code, links, line breaks) is wrapped in
 * tags we control. No raw HTML from the model ever reaches the DOM.
 */
function renderText(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong class="font-semibold text-foreground">$1</strong>')
    .replace(/`([^`\n]+)`/g, '<code class="rounded border border-border bg-muted/60 px-1 py-0.5 font-mono text-[0.85em]">$1</code>')
    .replace(/\\n/g, '<br>')
    .replace(/\n/g, '<br>')
    .replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+)/g, (url) => {
      const href = url.startsWith('http') ? url : `https://${url}`;
      return `<a href="${href}" target="_blank" rel="noopener noreferrer" class="text-primary underline underline-offset-2">${url}</a>`;
    });
}

/** Validates a sources array from storage or the API; drops malformed rows. */
function readSources(value: unknown): SourceLink[] {
  if (!Array.isArray(value)) return [];
  const sources: SourceLink[] = [];
  const seen = new Set<string>();
  for (const item of value.slice(0, 8)) {
    const row = item as { title?: unknown; url?: unknown };
    if (typeof row?.title !== 'string' || typeof row?.url !== 'string') continue;
    if (row.url.length > 2048 || seen.has(row.url)) continue;
    try {
      const url = new URL(row.url);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    } catch {
      continue;
    }
    seen.add(row.url);
    const title = row.title.replace(/\s+/g, ' ').trim().slice(0, 200);
    sources.push({
      title: /^https?:\/\//i.test(title) ? hostOf(row.url) : title,
      url: row.url,
    });
  }
  return sources;
}

/** Favicon URL for one source host (DuckDuckGo's public icon service). */
function faviconUrl(host: string): string {
  return `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Reads the stored session, tolerating anything malformed in localStorage. */
function loadStoredMessages(): Msg[] | null {
  try {
    const raw = window.localStorage.getItem(NOVA_HISTORY_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const list = (parsed as { messages?: unknown }).messages;
    if (!Array.isArray(list)) return null;

    const messages = list
      .filter((item): item is { role: string; text: string } => {
        const candidate = item as { role?: unknown; text?: unknown };
        return (
          typeof candidate?.text === 'string' &&
          (candidate.role === 'user' || candidate.role === 'nova')
        );
      })
      .map((item) => {
        const sources = readSources((item as { sources?: unknown }).sources);
        return {
          id: messageId(),
          role: item.role === 'user' ? ('user' as const) : ('nova' as const),
          text: item.text,
          ...(sources.length > 0 ? { sources } : {}),
        };
      });

    return messages.length ? messages : null;
  } catch {
    return null;
  }
}

/** Pulls a server error string out of a non-streaming JSON payload. */
function errorFromPayload(data: unknown, status: number): string {
  if (data && typeof data === 'object') {
    const value = (data as { error?: unknown }).error;
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return `Request failed (${status}).`;
}

export function NovaChat() {
  const [messages, setMessages] = useState<Msg[]>([{ id: 0, role: 'nova', text: GREETING }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: ChatStatusKind; message: string }>({
    kind: 'thinking',
    message: '',
  });
  const [restored, setRestored] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const starters = useMemo(() => NOVA_STARTERS, []);

  // Restore the conversation: paint the local cache immediately, then replace
  // it with the server copy (per-account, survives a cleared browser). If the
  // history table has not been applied yet the server reports persisted=false
  // and the local cache stays visible.
  useEffect(() => {
    let cancelled = false;

    const stored = loadStoredMessages();
    if (stored) setMessages([{ id: 0, role: 'nova', text: GREETING }, ...stored]);
    setRestored(true);

    fetch('/api/nova/history', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (cancelled || !data || typeof data !== 'object') return;
        const payload = data as { messages?: unknown; persisted?: unknown };
        if (payload.persisted !== true || !Array.isArray(payload.messages)) return;

        const restoredFromServer = payload.messages
          .filter((item): item is { role: string; content: string; metadata?: unknown } => {
            const row = item as { role?: unknown; content?: unknown };
            return (
              typeof row?.content === 'string' &&
              (row.role === 'user' || row.role === 'assistant')
            );
          })
          .map((row) => {
            const sources = readSources((row.metadata as { sources?: unknown })?.sources);
            return {
              id: messageId(),
              role: row.role === 'user' ? ('user' as const) : ('nova' as const),
              text: row.content,
              ...(sources.length > 0 ? { sources } : {}),
            };
          });

        if (restoredFromServer.length === 0) return;
        // Never overwrite a conversation the visitor already started meanwhile.
        setMessages((prev) =>
          prev.some((m) => m.role === 'user')
            ? prev
            : [{ id: 0, role: 'nova', text: GREETING }, ...restoredFromServer]
        );
      })
      .catch(() => {
        // Offline or blocked — the local cache above is still usable.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist the session (excluding transient states) after every change.
  // Debounced: while an answer streams in, `messages` changes on every token
  // and rewriting localStorage that often is wasted work on phones.
  useEffect(() => {
    if (!restored) return;

    const handle = window.setTimeout(() => {
      try {
        const persistable = messages
          .filter((m) => m.id !== 0 && !m.failed && !m.streaming && m.text.trim())
          .map((m) => ({
            role: m.role,
            text: m.text,
            ...(m.sources?.length ? { sources: m.sources } : {}),
          }));
        if (persistable.length === 0) {
          window.localStorage.removeItem(NOVA_HISTORY_KEY);
          return;
        }
        window.localStorage.setItem(
          NOVA_HISTORY_KEY,
          JSON.stringify({ savedAt: new Date().toISOString(), messages: persistable })
        );
      } catch {
        // Storage full or blocked (private mode) — the chat still works.
      }
    }, 400);

    return () => window.clearTimeout(handle);
  }, [messages, restored]);

  // Follow the stream, but never yank the view away from a user who scrolled up.
  useEffect(() => {
    if (!stickToBottom.current) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const ask = useCallback(
    async (question: string) => {
      const query = question.trim();
      if (!query || busy) return;

      setBusy(true);
      setInput('');
      setStatus({ kind: 'thinking', message: 'Thinking…' });
      stickToBottom.current = true;

      const pendingId = messageId();
      setMessages((prev) => [
        ...prev,
        { id: messageId(), role: 'user', text: query },
        { id: pendingId, role: 'nova', text: '', streaming: true },
      ]);

      // The upstream keeps no session, so replay the recent turns (minus the
      // greeting, failures and the pending bubble) to keep the context.
      const history = messages
        .filter((m) => m.id !== 0 && !m.failed && m.text.trim().length > 0)
        .slice(-NOVA.maxHistory)
        .map((m) => ({
          role: m.role === 'nova' ? 'assistant' : 'user',
          content: m.text,
        }));

      try {
        const res = await fetch('/api/nova', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: query, history, stream: true }),
          cache: 'no-store',
        });

        const contentType = res.headers.get('content-type') ?? '';

        // Errors and older servers answer with plain JSON.
        if (!res.ok || !contentType.includes('text/event-stream')) {
          const data: unknown = await res.json().catch(() => null);
          if (!res.ok) throw new Error(errorFromPayload(data, res.status));

          const reply = extractNovaText(data);
          if (!reply) {
            throw new Error(`Unexpected response from the AI: ${describeNovaError(data)}`);
          }
          const sources = readSources((data as { sources?: unknown })?.sources);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === pendingId
                ? { ...m, text: reply, streaming: false, ...(sources.length ? { sources } : {}) }
                : m
            )
          );
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error('This browser cannot read a streamed answer.');

        const decoder = new TextDecoder();
        let buffer = '';
        let full = '';
        let streamError = '';

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n');

          let boundary = buffer.indexOf('\n\n');
          while (boundary !== -1) {
            const event = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);

            for (const line of event.split('\n')) {
              const trimmed = line.trim();
              if (!trimmed.startsWith('data:')) continue;
              const raw = trimmed.slice(5).trim();
              if (!raw) continue;

              let payload: unknown;
              try {
                payload = JSON.parse(raw);
              } catch {
                continue;
              }

              const record = payload as {
                delta?: unknown;
                error?: unknown;
                status?: unknown;
                sources?: unknown;
              };
              if (typeof record.delta === 'string' && record.delta) {
                full += record.delta;
                setMessages((prev) =>
                  prev.map((m) => (m.id === pendingId ? { ...m, text: full } : m))
                );
              }
              if (record.status && typeof record.status === 'object') {
                const next = record.status as { kind?: unknown; message?: unknown };
                const message = typeof next.message === 'string' ? next.message.trim() : '';
                if (message) {
                  const kind =
                    next.kind === 'searching' || next.kind === 'writing'
                      ? next.kind
                      : 'thinking';
                  setStatus({ kind, message });
                }
              }
              if (Array.isArray(record.sources)) {
                const sources = readSources(record.sources);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === pendingId ? { ...m, sources } : m
                  )
                );
              }
              if (typeof record.error === 'string' && record.error.trim()) {
                streamError = record.error.trim();
              }
            }

            boundary = buffer.indexOf('\n\n');
          }
        }

        if (!full.trim()) {
          throw new Error(streamError || 'The AI returned an empty response. Please try again.');
        }

        setMessages((prev) =>
          prev.map((m) => (m.id === pendingId ? { ...m, streaming: false } : m))
        );
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'unknown error';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === pendingId
              ? {
                  ...m,
                  text: m.text.trim()
                    ? `${m.text.trim()}\n\n(stream interrupted: ${detail})`
                    : `Could not reach HiveMind — ${detail}`,
                  failed: true,
                  streaming: false,
                }
              : m
          )
        );
      } finally {
        setBusy(false);
        setStatus({ kind: 'thinking', message: '' });
        stickToBottom.current = true;
        inputRef.current?.focus();
      }
    },
    [busy, messages]
  );

  const retryLast = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    setMessages((prev) => prev.filter((m) => !m.failed));
    void ask(lastUser.text);
  };

  const clearChat = () => {
    setMessages([{ id: 0, role: 'nova', text: GREETING }]);
    try {
      window.localStorage.removeItem(NOVA_HISTORY_KEY);
    } catch {
      // ignore
    }
    // Clear the server-side copy too; the local view is already reset.
    void fetch('/api/nova/history', { method: 'DELETE', cache: 'no-store' }).catch(() => {});
    inputRef.current?.focus();
  };

  const hasConversation = messages.some((m) => m.role === 'user');

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <section className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-[hsl(var(--background))]">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.07),transparent_70%)]"
          aria-hidden="true"
        />

        {/* Header */}
        <header className="relative z-10 flex h-14 shrink-0 items-center border-b border-border/60">
          <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 sm:px-6">
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/30">
            <Bot className="h-4 w-4 text-primary" aria-hidden="true" />
            <span
              className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[hsl(var(--background))] bg-primary"
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold leading-tight">HiveMind</h1>
            <p className="hc-chat-kicker mt-0.5 truncate text-muted-foreground">
              hackers colony ai
            </p>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-border/70 bg-muted/25 px-2.5 py-1 font-mono text-[10px] text-muted-foreground sm:flex">
              <ShieldCheck className="h-3 w-3 text-primary" aria-hidden="true" />
              saved to account
            </span>
            <Link
              href="/scout"
              className="hidden items-center gap-1 rounded-full border border-border/70 px-2.5 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground sm:inline-flex"
            >
              scout
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={clearChat}
              disabled={!hasConversation}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted/50 hover:text-foreground disabled:opacity-40"
              aria-label="Clear chat"
              title="Clear chat"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          </div>
        </header>

        {/* Conversation */}
        <div
          ref={scrollRef}
          onScroll={onScroll}
          role="log"
          aria-live="polite"
          aria-label="Chat with HiveMind"
          className="bolt-scroll relative min-h-0 flex-1 overflow-y-auto"
        >
          {hasConversation ? (
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-end space-y-7 px-4 py-6 sm:px-6">
              {messages
                .filter((m) => m.id !== 0)
                .map((m) => (
                  <MessageBubble
                    key={m.id}
                    message={m}
                    busy={busy}
                    status={m.streaming ? status : null}
                    onRetry={retryLast}
                  />
                ))}
              <div ref={bottomRef} />
            </div>
          ) : (
            <div className="flex min-h-full flex-col items-center justify-center px-5 py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 shadow-[0_0_50px_hsl(var(--primary)/0.10)]">
                <Bot className="h-8 w-8 text-primary" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
                How can I help today?
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                I&apos;m {NOVA.name}, the {NOVA.identity}. Ask about cybersecurity, Termux,
                Linux or code — English, Hindi or Hinglish.
              </p>

              <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
                {starters.map((starter, index) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => void ask(starter)}
                    disabled={busy}
                    className={`group items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/50 px-4 py-3 text-left text-[13px] text-foreground/90 transition-colors hover:border-primary/40 hover:bg-primary/[0.05] disabled:opacity-50 ${
                      index === starters.length - 1
                        ? 'hidden sm:col-span-2 sm:flex'
                        : 'flex'
                    }`}
                  >
                    <span>{starter}</span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>

              <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground/40">
                english · hindi · hinglish
              </p>
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          className="relative z-10 shrink-0 border-t border-border/60 bg-[hsl(var(--background))]/85 px-3 py-3 backdrop-blur sm:px-6 sm:py-4"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
        >
          <div className="mx-auto w-full max-w-3xl">
            <div className="flex items-end gap-2 rounded-[26px] border border-border bg-card/80 p-2 pl-4 shadow-lg shadow-black/20 transition focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
              <label htmlFor="nova-input" className="sr-only">
                Ask HiveMind
              </label>
              <input
                id="nova-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask HiveMind anything…"
                autoComplete="off"
                maxLength={2000}
                className="min-h-[42px] min-w-0 flex-1 bg-transparent py-2 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-30 disabled:hover:brightness-100"
                aria-label="Send message"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="mt-2 flex items-center justify-between px-2">
              <span className="font-mono text-[10px] text-muted-foreground/50">
                answers can be wrong — verify commands in a lab
              </span>
              {input.length > 1500 && (
                <span className="font-mono text-[10px] text-muted-foreground">
                  {input.length}/2000
                </span>
              )}
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}

function MessageBubble({
  message,
  busy,
  status,
  onRetry,
}: {
  message: Msg;
  busy: boolean;
  status: { kind: ChatStatusKind; message: string } | null;
  onRetry: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  const isThinking = !isUser && message.text === '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked (insecure context or permission denied).
      setCopied(false);
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end pl-10 sm:pl-16">
        <div className="max-w-[88%] break-words rounded-2xl rounded-tr-sm border border-hco-purple/25 bg-hco-purple/10 px-4 py-2.5 text-[15px] leading-7 text-foreground">
          {message.text}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10">
        <Bot className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
          {NOVA.name}
        </p>

        {isThinking ? (
          <span className="inline-flex items-center gap-2 py-1" aria-label="HiveMind is working">
            {status?.kind === 'searching' ? (
              <Search className="h-3.5 w-3.5 animate-pulse text-primary" aria-hidden="true" />
            ) : (
              <>
                <span className="bolt-dot" />
                <span className="bolt-dot" />
                <span className="bolt-dot" />
              </>
            )}
            <span className="font-mono text-[11px] text-muted-foreground">
              {status?.message || 'thinking…'}
            </span>
          </span>
        ) : message.failed ? (
          <div className="rounded-lg border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-[13px] leading-6 text-foreground">
            {message.text}
          </div>
        ) : (
          <>
            <div
              className="break-words text-[15px] leading-7 text-foreground/95"
              dangerouslySetInnerHTML={{ __html: renderText(message.text) }}
            />
            {message.streaming && (
              <span
                className="ml-0.5 inline-block h-4 w-[7px] animate-pulse rounded-[1px] bg-primary/80 align-text-bottom"
                aria-hidden="true"
              />
            )}
          </>
        )}

        {message.sources && message.sources.length > 0 && (
          <SourcePill sources={message.sources} />
        )}

        {!isThinking && !message.streaming && (
          <div className="mt-1.5 flex items-center gap-1">
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex items-center gap-1 rounded px-1.5 py-1 font-mono text-[10px] text-muted-foreground/70 transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Copy HiveMind's answer"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" aria-hidden="true" /> copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" /> copy
                </>
              )}
            </button>
            {message.failed && (
              <button
                type="button"
                onClick={onRetry}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded px-1.5 py-1 font-mono text-[10px] text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" /> retry
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** One host icon, with a letter fallback when the favicon cannot load. */
function HostIcon({ host }: { host: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="flex h-full w-full items-center justify-center bg-muted font-mono text-[10px] uppercase text-muted-foreground">
        {host.charAt(0)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={faviconUrl(host)}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-4 w-4"
      onError={() => setFailed(true)}
    />
  );
}

/**
 * Collapsed source pill: stacked favicons plus a count, matching the compact
 * source chips used by the other assistant. Tapping it expands the numbered
 * list; nothing loads until the answer is complete, and favicons are requested
 * without a referrer.
 */
function SourcePill({ sources }: { sources: SourceLink[] }) {
  const [open, setOpen] = useState(false);

  const hosts = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const source of sources) {
      const host = hostOf(source.url);
      if (seen.has(host)) continue;
      seen.add(host);
      list.push(host);
      if (list.length === 3) break;
    }
    return list;
  }, [sources]);

  return (
    <div className="mt-2.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/60 py-1 pl-1 pr-2.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
      >
        <span className="flex items-center">
          {hosts.map((host, index) => (
            <span
              key={host}
              className={`relative inline-flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border-2 border-[hsl(var(--background))] bg-card ${
                index > 0 ? '-ml-2' : ''
              }`}
              style={{ zIndex: hosts.length - index }}
            >
              <HostIcon host={host} />
            </span>
          ))}
        </span>
        <span>
          {sources.length} {sources.length === 1 ? 'source' : 'sources'}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul className="mt-1.5 space-y-0.5">
          {sources.map((source, index) => (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-1.5 rounded px-1 py-0.5 text-[12px] leading-5 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
              >
                <span className="mt-px font-mono text-[10px] text-primary/80">
                  [{index + 1}]
                </span>
                <span className="min-w-0 flex-1 truncate">{source.title}</span>
                <span className="hidden shrink-0 font-mono text-[10px] text-muted-foreground/50 sm:inline">
                  {hostOf(source.url)}
                </span>
                <ArrowUpRight
                  className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground/40 group-hover:text-primary"
                  aria-hidden="true"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
