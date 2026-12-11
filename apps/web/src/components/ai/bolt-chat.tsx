'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, CornerDownLeft, Send, Terminal, Trash2 } from 'lucide-react';
import {
  BOLT_CHIPS,
  BOLT_RULES,
  BOLT_WELCOME,
  boltSuggestionStrip,
  escapeBoltText,
  formatBoltHtml,
  resolveBoltReply,
} from '@/lib/bolt-bot';

interface Msg {
  id: number;
  who: 'bot' | 'user';
  /** Raw reply text — rendered through formatBoltHtml, never trusted as HTML. */
  text: string;
  /** Set when the answer came from a fuzzy match; renders the "Do you mean" strip. */
  suggestion?: string;
}

let nextId = 1;

function welcomeMessage(): Msg[] {
  return [{ id: 0, who: 'bot', text: BOLT_WELCOME }];
}

/**
 * Bolt Video Bot — the keyword chatbot that answers with the tutorial link for
 * a typed command.
 *
 * Looks like a small local tool, not a hosted AI product: mono labels, a
 * visible command index size, one accent colour and terminal-style prompts.
 * A human can see immediately that it is driven by the rule list in
 * lib/bolt-bot.ts, which is exactly what it is.
 */
export function BoltChat() {
  const [msgs, setMsgs] = useState<Msg[]>(welcomeMessage);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToBottom = useCallback(() => {
    const box = scrollRef.current;
    if (!box) return;
    // The welcome screen is taller than the panel on phones; start at the top
    // so "Scout is online" is not hidden under the title bar.
    box.scrollTop = box.scrollHeight;
  }, []);

  useEffect(() => {
    const box = scrollRef.current;
    if (box && msgs.length <= 1) {
      box.scrollTop = 0;
      return;
    }
    scrollToBottom();
  }, [msgs, typing, scrollToBottom]);

  // Keep the newest bubble visible when the on-screen keyboard resizes the
  // viewport (the old page only grew the layout).
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const onResize = () => scrollToBottom();
    viewport.addEventListener('resize', onResize);
    return () => viewport.removeEventListener('resize', onResize);
  }, [scrollToBottom]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const send = useCallback((raw: string) => {
    const text = raw.trim();
    if (!text) return;

    setMsgs((prev) => [...prev, { id: nextId++, who: 'user' as const, text }]);
    setInput('');
    setTyping(true);

    if (timerRef.current) clearTimeout(timerRef.current);
    // Short, human-feeling delay so the typing dots read as "thinking".
    timerRef.current = setTimeout(() => {
      const { reply, suggestion } = resolveBoltReply(text);
      setTyping(false);
      setMsgs((prev) => [
        ...prev,
        { id: nextId++, who: 'bot' as const, text: reply, suggestion },
      ]);
    }, 500 + Math.random() * 500);
  }, []);

  const clear = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setTyping(false);
    setMsgs(welcomeMessage());
    inputRef.current?.focus();
  }, []);

  return (
    <section className="flex h-full min-h-0 w-full flex-col overflow-hidden border-y border-border bg-card">
      {/* Title bar */}
      <header className="relative z-10 flex shrink-0 items-center gap-3 border-b border-border bg-black/30 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-primary/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-hco-purple/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
        </div>
        <div className="min-w-0 font-mono text-xs">
          <span className="text-primary">scout</span>
          <span className="text-muted-foreground/50">@</span>
          <span className="text-hco-purple">colony</span>
          <span className="text-muted-foreground/50">:~$</span>
        </div>
        <h1 className="sr-only">Scout — HCO tutorial bot</h1>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden rounded border border-border/70 bg-muted/20 px-2 py-1 font-mono text-[10px] text-muted-foreground sm:inline">
            {BOLT_RULES.length} rules
          </span>
          <Link
            href="/hivemind"
            className="hidden rounded border border-border/70 px-2 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:border-hco-purple/40 hover:text-foreground sm:inline-flex"
          >
            hivemind
          </Link>
          <button
            type="button"
            onClick={clear}
            title="Clear chat"
            aria-label="Clear chat"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-border/70 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted/50 hover:text-foreground"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Command rail (desktop) */}
        <aside className="hidden w-56 shrink-0 flex-col border-r border-border/70 bg-black/20 lg:flex">
          <p className="px-4 pb-2 pt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
            quick commands
          </p>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2.5 pb-3">
            {BOLT_CHIPS.map((cmd, index) => (
              <button
                key={cmd}
                type="button"
                onClick={() => send(cmd)}
                className={`flex w-full items-center gap-1.5 rounded-md px-2.5 py-2 text-left font-mono text-[12px] transition-colors ${
                  index === 0
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                }`}
              >
                <ChevronRight className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                <span className="truncate">{cmd}</span>
              </button>
            ))}
          </div>
          <div className="border-t border-border/70 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
              tip
            </p>
            <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
              Type{' '}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-primary">menu</code>{' '}
              for all {BOLT_RULES.length} commands.
            </p>
            <p className="mt-3 border-t border-border/60 pt-3 text-[10px] leading-4 text-muted-foreground/60">
              Tutorials are for education on your own systems only.
            </p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Transcript */}
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <div className="hc-chat-grid pointer-events-none absolute inset-0" aria-hidden="true" />
            <div
              ref={scrollRef}
              className="bolt-scroll relative h-full overflow-y-auto"
              aria-live="polite"
              aria-label="Scout chat"
            >
              <div className="mx-auto w-full max-w-3xl space-y-6 px-3 py-4 sm:px-6 sm:py-5">
                {msgs.map((msg) => (
                  <div key={msg.id} className="bolt-msg">
                    {msg.who === 'bot' ? (
                      <div className="flex gap-2.5">
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-primary/30 bg-primary/10">
                          <Terminal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
                            scout
                            <span className="h-px flex-1 bg-border/60" aria-hidden="true" />
                          </div>
                          <div className="bolt-bubble mt-2 rounded-md border border-border/80 bg-black/35 px-3.5 py-3 text-[13px] leading-relaxed text-foreground sm:px-4 sm:text-sm">
                            {msg.suggestion ? (
                              <span
                                className="bolt-didyou"
                                dangerouslySetInnerHTML={{
                                  __html: boltSuggestionStrip(msg.suggestion),
                                }}
                              />
                            ) : null}
                            <span
                              dangerouslySetInnerHTML={{
                                __html: formatBoltHtml(msg.text),
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-end">
                        <div className="max-w-[85%] break-words rounded-md border border-hco-purple/25 bg-hco-purple/[0.07] px-3 py-2 font-mono text-[12.5px] leading-6 text-foreground">
                          <span className="mr-1.5 text-hco-purple" aria-hidden="true">
                            $
                          </span>
                          {msg.text}
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {msgs.length === 1 && (
                  <div className="pt-1">
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
                      popular commands
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {BOLT_CHIPS.slice(0, 4).map((cmd) => (
                        <button
                          key={cmd}
                          type="button"
                          onClick={() => send(cmd)}
                          className="group flex items-center justify-between gap-2 rounded-md border border-border/70 bg-black/25 px-3 py-2.5 text-left font-mono text-[12px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          <span className="truncate">{cmd}</span>
                          <ChevronRight
                            className="h-3.5 w-3.5 shrink-0 opacity-50 group-hover:opacity-100"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {typing && (
                  <div className="bolt-msg flex gap-2.5">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-primary/30 bg-primary/10">
                      <Terminal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
                        scout
                        <span className="h-px flex-1 bg-border/60" aria-hidden="true" />
                      </div>
                      <span className="mt-2 inline-flex items-center gap-2 rounded-md border border-border/80 bg-black/35 px-3.5 py-3">
                        <span className="bolt-dot" />
                        <span className="bolt-dot" />
                        <span className="bolt-dot" />
                        <span className="font-mono text-[11px] text-muted-foreground">
                          typing…
                        </span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick commands (mobile, once the conversation has started) */}
          <div
            className={`bolt-chips shrink-0 gap-2 overflow-x-auto whitespace-nowrap border-t border-border/70 bg-black/20 px-3 py-2.5 lg:hidden ${
              msgs.length <= 1 ? 'hidden' : 'flex'
            }`}
          >
            {BOLT_CHIPS.map((cmd, index) => (
              <button
                key={cmd}
                type="button"
                onClick={() => send(cmd)}
                className={`bolt-chip shrink-0 rounded-md border px-2.5 py-1.5 font-mono text-[11px] ${
                  index === 0
                    ? 'border-primary/50 bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground'
                }`}
              >
                <span className="mr-1 text-primary/70" aria-hidden="true">
                  /
                </span>
                {cmd}
              </button>
            ))}
          </div>

          {/* Composer */}
          <form
            className="shrink-0 border-t border-border/70 bg-black/30 px-3 py-3 sm:px-5"
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <div className="mx-auto flex w-full max-w-3xl items-center gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-black/40 px-3 transition focus-within:border-hco-purple/50 focus-within:ring-2 focus-within:ring-hco-purple/15">
                <span
                  className="shrink-0 font-mono text-xs text-hco-purple"
                  aria-hidden="true"
                >
                  scout:~$
                </span>
                <label htmlFor="bolt-input" className="sr-only">
                  Type a command for Scout
                </label>
                <input
                  id="bolt-input"
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  autoComplete="off"
                  placeholder='type "menu" for commands'
                  className="min-w-0 flex-1 bg-transparent py-3 font-mono text-sm text-foreground placeholder:font-sans placeholder:text-muted-foreground focus:outline-none"
                />
                <span className="hidden items-center gap-1 font-mono text-[10px] text-muted-foreground/60 sm:flex">
                  <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                  enter
                </span>
              </div>
              <button
                type="submit"
                disabled={!input.trim()}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-hco-purple text-black transition hover:brightness-110 disabled:opacity-30 disabled:hover:brightness-100"
                aria-label="Send"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
