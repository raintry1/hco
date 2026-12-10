'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, CornerDownLeft, Send, Trash2, User, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
    if (box) box.scrollTop = box.scrollHeight;
  }, []);

  useEffect(() => {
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
    <section className="flex h-[calc(100dvh-11rem)] min-h-[26rem] w-full flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-emerald-500/5">
      {/* Toolbar */}
      <header className="relative z-10 flex shrink-0 items-center gap-3 border-b border-border bg-card/90 px-4 py-3 backdrop-blur sm:px-5">
        <div className="relative shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/40 bg-primary/10">
            <Zap className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          </div>
          <span
            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-400"
            aria-hidden="true"
          />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-semibold text-foreground">Bolt</h1>
            <span className="rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              v2 · rules
            </span>
          </div>
          <p className="hc-chat-kicker truncate text-emerald-400/80">
            tutorial bot · instant replies
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden rounded-md border border-border bg-muted/40 px-2 py-1 font-mono text-[10px] text-muted-foreground sm:inline">
            {BOLT_RULES.length} commands indexed
          </span>
          <button
            type="button"
            onClick={clear}
            title="Clear chat"
            aria-label="Clear chat"
            className="shrink-0 rounded-lg border border-border p-2 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted hover:text-foreground"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Transcript */}
      <div className="relative flex-1 overflow-hidden">
        <div className="hc-chat-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div
          ref={scrollRef}
          className="bolt-scroll relative h-full space-y-5 overflow-y-auto px-3 py-4 sm:px-5"
          aria-live="polite"
          aria-label="Bolt chat"
        >
          {msgs.map((msg) => (
            <div
              key={msg.id}
              className={`bolt-msg flex flex-col gap-1.5 ${
                msg.who === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <span className="hc-chat-kicker flex items-center gap-1.5 text-muted-foreground/70">
                {msg.who === 'bot' ? (
                  <>
                    <Bot className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    bolt
                  </>
                ) : (
                  <>
                    <User className="h-3 w-3" aria-hidden="true" />
                    you
                  </>
                )}
              </span>

              <div
                className={`max-w-[88%] rounded-lg border px-3.5 py-3 text-[13px] leading-relaxed sm:max-w-[80%] sm:px-4 sm:text-sm ${
                  msg.who === 'bot'
                    ? 'bolt-bubble border-border border-l-2 border-l-primary/60 bg-card/95 text-foreground'
                    : 'border-primary/35 bg-primary/10 text-foreground'
                }`}
              >
                {msg.suggestion ? (
                  <span
                    className="bolt-didyou"
                    dangerouslySetInnerHTML={{ __html: boltSuggestionStrip(msg.suggestion) }}
                  />
                ) : null}
                <span
                  dangerouslySetInnerHTML={{
                    __html:
                      msg.who === 'bot' ? formatBoltHtml(msg.text) : escapeBoltText(msg.text),
                  }}
                />
              </div>
            </div>
          ))}

          {typing ? (
            <div className="bolt-msg flex flex-col items-start gap-1.5">
              <span className="hc-chat-kicker flex items-center gap-1.5 text-muted-foreground/70">
                <Bot className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                bolt
              </span>
              <span className="flex items-center gap-2 rounded-lg border border-border border-l-2 border-l-primary/60 bg-card/95 px-4 py-3">
                <span className="bolt-dot" />
                <span className="bolt-dot" />
                <span className="bolt-dot" />
                <span className="font-mono text-[11px] text-muted-foreground">typing…</span>
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Quick commands */}
      <div className="bolt-chips flex shrink-0 gap-2 overflow-x-auto whitespace-nowrap border-t border-border bg-muted/30 px-3 pb-2 pt-3 sm:px-5">
        {BOLT_CHIPS.map((cmd, index) => (
          <button
            key={cmd}
            type="button"
            onClick={() => send(cmd)}
            className={`bolt-chip shrink-0 rounded-md border px-2.5 py-1.5 font-mono text-[11px] ${
              index === 0
                ? 'border-primary/50 bg-primary/10 text-emerald-300'
                : 'border-border text-muted-foreground'
            }`}
          >
            <span className="mr-1 text-emerald-400/70" aria-hidden="true">
              /
            </span>
            {cmd}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        className="flex shrink-0 items-center gap-2 border-t border-border bg-muted/30 px-3 py-3 sm:px-5"
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
      >
        <label htmlFor="bolt-input" className="sr-only">
          Type a command for Bolt
        </label>
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-background/80 px-3 transition focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20">
          <span className="hc-prompt" aria-hidden="true">
            &gt;
          </span>
          <input
            id="bolt-input"
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            autoComplete="off"
            placeholder='type "menu" to see available commands'
            className="min-w-0 flex-1 bg-transparent py-3 font-mono text-sm text-foreground placeholder:font-sans placeholder:text-muted-foreground focus:outline-none"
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
          disabled={!input.trim()}
          aria-label="Send"
        >
          <Send className="h-5 w-5" aria-hidden="true" />
        </Button>
      </form>
    </section>
  );
}
