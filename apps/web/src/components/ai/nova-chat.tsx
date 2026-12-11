'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Send,
  RotateCcw,
  Loader2,
  Copy,
  Check,
  Trash2,
  Bot,
  CornerDownLeft,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  NOVA,
  NOVA_HISTORY_KEY,
  NOVA_STARTERS,
  describeNovaError,
  extractNovaText,
} from '@/lib/nova-config';

interface Msg {
  id: number;
  role: 'user' | 'nova';
  text: string;
  /** Set on a HiveMind message that failed; it can be retried. */
  failed?: boolean;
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
      .map((item) => ({
        id: messageId(),
        role: item.role === 'user' ? ('user' as const) : ('nova' as const),
        text: item.text,
      }));

    return messages.length ? messages : null;
  } catch {
    return null;
  }
}

export function NovaChat() {
  const [messages, setMessages] = useState<Msg[]>([{ id: 0, role: 'nova', text: GREETING }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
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
          .filter((item): item is { role: string; content: string } => {
            const row = item as { role?: unknown; content?: unknown };
            return (
              typeof row?.content === 'string' &&
              (row.role === 'user' || row.role === 'assistant')
            );
          })
          .map((row) => ({
            id: messageId(),
            role: row.role === 'user' ? ('user' as const) : ('nova' as const),
            text: row.content,
          }));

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
  useEffect(() => {
    if (!restored) return;
    try {
      const persistable = messages
        .filter((m) => m.id !== 0 && !m.failed)
        .map((m) => ({ role: m.role, text: m.text }));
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
  }, [messages, restored]);

  // Auto-scroll, but never yank the view away from a user who scrolled up.
  useEffect(() => {
    if (!stickToBottom.current) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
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
      stickToBottom.current = true;

      const pendingId = messageId();
      setMessages((prev) => [
        ...prev,
        { id: messageId(), role: 'user', text: query },
        { id: pendingId, role: 'nova', text: '' },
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
          body: JSON.stringify({ message: query, history }),
          cache: 'no-store',
        });

        const data: unknown = await res.json().catch(() => null);

        if (!res.ok) {
          const detail =
            data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string'
              ? String((data as { error: string }).error)
              : `Request failed (${res.status}).`;
          throw new Error(detail);
        }

        const reply = extractNovaText(data);
        if (!reply) {
          throw new Error(`Unexpected response from the AI: ${describeNovaError(data)}`);
        }

        setMessages((prev) => prev.map((m) => (m.id === pendingId ? { ...m, text: reply } : m)));
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'unknown error';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === pendingId
              ? { ...m, text: `Could not reach HiveMind — ${detail}`, failed: true }
              : m
          )
        );
      } finally {
        setBusy(false);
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
    <div className="mx-auto flex w-full max-w-4xl flex-col">
      <Card className="relative flex h-[min(78vh,760px)] flex-col overflow-hidden rounded-xl border-border shadow-2xl shadow-primary/5">
        <div className="hc-chat-grid pointer-events-none absolute inset-0" aria-hidden="true" />

        {/* Header */}
        <div className="relative flex items-center gap-3 border-b border-border bg-card/85 p-4 backdrop-blur sm:px-5">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-primary/10">
            <Bot className="h-5 w-5 text-primary" aria-hidden="true" />
            <span
              className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary"
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-semibold">HiveMind</h1>
              <span className="rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {NOVA.identity}
              </span>
            </div>
            <p className="hc-chat-kicker mt-1 truncate text-primary">
              english · hindi support
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-1 font-mono text-[10px] text-muted-foreground sm:flex">
              <ShieldCheck className="h-3 w-3 text-primary" aria-hidden="true" />
              session · this device
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={clearChat}
              disabled={!hasConversation}
              className="gap-2"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Clear</span>
              <span className="sr-only sm:hidden">Clear chat</span>
            </Button>
          </div>
        </div>

        {/* Starter prompts */}
        <div className="relative flex items-center gap-2 overflow-x-auto border-b border-border bg-muted/20 px-4 py-2.5">
          <span className="hc-chat-kicker shrink-0 pr-1 text-muted-foreground/60">try</span>
          {starters.map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => void ask(starter)}
              disabled={busy}
              className="shrink-0 rounded-md border border-border bg-background/60 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
            >
              <span className="mr-1 text-primary/70" aria-hidden="true">
                ?
              </span>
              {starter}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          onScroll={onScroll}
          role="log"
          aria-live="polite"
          aria-label="Chat with HiveMind"
          className="relative flex-1 space-y-5 overflow-y-auto p-4 sm:p-5"
        >
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} busy={busy} onRetry={retryLast} />
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          className="relative border-t border-border bg-card/85 p-3 backdrop-blur sm:p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
        >
          <div className="flex items-center gap-2">
            <label htmlFor="nova-input" className="sr-only">
              Ask HiveMind
            </label>
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 transition focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20">
              <span className="hc-prompt" aria-hidden="true">
                &gt;
              </span>
              <input
                id="nova-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask HiveMind anything — SSRF, Termux, Linux, code…"
                autoComplete="off"
                maxLength={2000}
                className="min-w-0 flex-1 bg-transparent py-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
              />
              <span className="hidden items-center gap-1 font-mono text-[10px] text-muted-foreground/60 sm:flex">
                <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                enter
              </span>
            </div>
            <Button
              type="submit"
              size="icon"
              className="h-11 w-11 shrink-0 rounded-lg"
              disabled={busy || !input.trim()}
              aria-label="Send message"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>
          <div className="mt-1.5 flex items-center justify-between px-1">
            <span className="font-mono text-[10px] text-muted-foreground/50">
              answers can be wrong — verify commands in a lab
            </span>
            {input.length > 1500 && (
              <span className="font-mono text-[10px] text-muted-foreground">{input.length}/2000</span>
            )}
          </div>
        </form>
      </Card>

      <p className="mt-3 text-center text-xs text-muted-foreground">
        {NOVA.name} can make mistakes — verify important commands in a lab first. Chat
        history is saved to your account. ·{' '}
        <Link href="/scout" className="underline hover:text-foreground">
          Termux tutorials? Open Scout
        </Link>
      </p>
    </div>
  );
}

function MessageBubble({
  message,
  busy,
  onRetry,
}: {
  message: Msg;
  busy: boolean;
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

  return (
    <div className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}>
      <span className="hc-chat-kicker flex items-center gap-1.5 text-muted-foreground/70">
        {isUser ? (
          'you'
        ) : (
          <>
            <Bot className="h-3 w-3 text-primary" aria-hidden="true" />
            hivemind
          </>
        )}
      </span>

      <div className="max-w-[92%] sm:max-w-[85%]">
        <div
          className={`break-words rounded-lg border px-4 py-3 text-sm leading-relaxed ${
            isUser
              ? 'border-primary/35 bg-primary/10 text-foreground'
              : message.failed
                ? 'border-destructive/40 bg-destructive/10 text-foreground'
                : 'border-border border-l-2 border-l-primary/60 bg-card/95'
          }`}
        >
          {isThinking ? (
            <span className="inline-flex items-center gap-2" aria-label="HiveMind is typing">
              <span className="bolt-dot" />
              <span className="bolt-dot" />
              <span className="bolt-dot" />
              <span className="font-mono text-[11px] text-muted-foreground">thinking…</span>
            </span>
          ) : (
            <span dangerouslySetInnerHTML={{ __html: renderText(message.text) }} />
          )}
        </div>

        {!isUser && !isThinking && (
          <div className="mt-1.5 flex items-center gap-1">
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Copy HiveMind's answer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> copy
                </>
              )}
            </button>
            {message.failed && (
              <button
                type="button"
                onClick={onRetry}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[11px] text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> retry
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
