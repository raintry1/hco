'use client';

import { useEffect, useRef, useState } from 'react';

interface TerminalStep {
  cmd: string;
  out: string[];
}

/**
 * The demo session the terminal plays, on a loop. The prompt is always
 * `hacker@hackerscolony:~$` and every command/output line below is rendered
 * verbatim — the strings are the product of the animation, and the lines state
 * only what the site really does (no invented counts or figures).
 */
const SCRIPT: TerminalStep[] = [
  {
    cmd: 'whoami',
    out: ['user@HackersColony'],
  },
  {
    cmd: 'cat /etc/hackerscolony/about',
    out: [
      '→ Community-driven security blog & toolkit.',
      '→ Web security · Crypto · RE · Malware · DevOps.',
    ],
  },
  {
    cmd: 'ls ~/colony',
    out: ['hivemind/  scout/  blog/  tools/  community/'],
  },
  {
    cmd: 'hivemind --ask "What is SSRF?"',
    out: ['HiveMind: SSRF is when the server fetches an internal URL on your behalf.'],
  },
  {
    cmd: 'scout --tutorial menu',
    out: ['Scout: Termux tutorials ready. Type "menu" to explore.'],
  },
  {
    cmd: 'echo "Learn. Hack. Build. Grow. Together."',
    out: ['Learn. Hack. Build. Grow. Together.'],
  },
  {
    cmd: 'exit',
    out: ['connection closed.'],
  },
];

// Calm, readable pacing: a human-ish typing speed, a beat before output, and a
// generous pause between blocks so each result can be read.
const TYPE_MIN_MS = 40;
const TYPE_MAX_MS = 70;
const PRE_OUTPUT_MS = 400;
const OUT_LINE_MS = 260;
// The pause between command blocks — also the beat before `exit`, which is the
// step right after the motto line.
const BETWEEN_BLOCKS_MS = 1700;
// After "connection closed.": let it sit, then clear the screen and loop.
const AFTER_EXIT_MS = 2000;

const PROMPT = 'hacker@hackerscolony:~$';
const MOTTO = 'Learn. Hack. Build. Grow. Together.';

// Theme-aligned palette: the prompt, the typed command and the output are three
// clearly different colors, with a few tasteful accents on top.
const PROMPT_COLOR = 'text-cyan-300 hc-glow-cyan';
const COMMAND_COLOR = 'text-primary hc-glow-green';
const OUTPUT_COLOR = 'text-zinc-300';
const MUTED_COLOR = 'text-zinc-500';
const HIVE_COLOR = 'text-violet-300';
const SCOUT_COLOR = 'text-amber-300';
const CLOSED_COLOR = 'text-zinc-400';

type Phase = 'typing' | 'output' | 'holding';

/**
 * Hero terminal.
 *
 * One chained setTimeout drives the whole animation (no intervals and no
 * requestAnimationFrame loop), so the component is idle between keystrokes.
 * Every step is always present in the DOM — hidden ones render with
 * `invisible` — which reserves the full session's height up front and keeps
 * the hero from shifting as lines appear, as the screen clears and as the loop
 * restarts.
 *
 * `prefers-reduced-motion: reduce` skips the timers entirely and shows the
 * finished terminal instead.
 */
export function HeroTerminal() {
  // Reduced-motion / SSR-safe fallback: the finished session.
  const [complete, setComplete] = useState(false);
  const [started, setStarted] = useState(false);
  const [cmdIndex, setCmdIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [revealed, setRevealed] = useState(0);
  const [phase, setPhase] = useState<Phase>('typing');
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setComplete(true);
      return;
    }
    setStarted(true);
  }, []);

  const isLastStep = cmdIndex === SCRIPT.length - 1;

  useEffect(() => {
    if (!started || complete) return;
    const step = SCRIPT[cmdIndex];

    const schedule = (fn: () => void, ms: number) => {
      timer.current = window.setTimeout(fn, ms);
    };

    if (phase === 'typing') {
      if (typed.length < step.cmd.length) {
        const variance = TYPE_MIN_MS + Math.random() * (TYPE_MAX_MS - TYPE_MIN_MS);
        schedule(() => setTyped(step.cmd.slice(0, typed.length + 1)), variance);
      } else {
        // A short beat once the command is fully typed, before its output.
        schedule(() => setPhase('output'), PRE_OUTPUT_MS);
      }
    } else if (phase === 'output') {
      if (revealed < step.out.length) {
        schedule(() => setRevealed(revealed + 1), OUT_LINE_MS);
      } else {
        // Let the viewer read this block before moving on.
        schedule(() => setPhase('holding'), isLastStep ? AFTER_EXIT_MS : BETWEEN_BLOCKS_MS);
      }
    } else {
      schedule(() => {
        // `exit` ends the session: clear the screen and start over from the top.
        setCmdIndex(isLastStep ? 0 : cmdIndex + 1);
        setTyped('');
        setRevealed(0);
        setPhase('typing');
      }, 0);
    }

    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [started, complete, cmdIndex, typed, revealed, phase, isLastStep]);

  return (
    <div
      className="hc-terminal relative mx-auto max-w-3xl overflow-hidden rounded-xl border border-border bg-black/85 shadow-2xl shadow-primary/15"
      aria-hidden="true"
    >
      {/* Window chrome */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border/60 bg-card/60">
        <span className="h-3 w-3 rounded-full bg-red-500/80" />
        <span className="h-3 w-3 rounded-full bg-yellow-500/80" />
        <span className="h-3 w-3 rounded-full bg-green-500/80" />
        <span className="ml-2 text-xs text-muted-foreground font-mono">
          hacker@hackerscolony: ~
        </span>
      </div>

      {/* Screen */}
      <div className="hc-screen relative p-6 sm:p-8 font-mono text-left text-xs sm:text-sm leading-7">
        {SCRIPT.map((step, index) => {
          const isPast = complete || index < cmdIndex;
          const isCurrent = !complete && index === cmdIndex;
          const visible = isPast || isCurrent;

          if (!visible) {
            // Reserve the exact space this step will occupy, so revealing it
            // never grows the terminal and clearing never collapses it.
            return (
              <div key={`spacer-${index}`} className="invisible">
                <CommandLine text={step.cmd} caret={false} />
                {step.out.map((line, outIndex) => (
                  <OutputLine key={outIndex} text={line} />
                ))}
              </div>
            );
          }

          const commandText = isPast ? step.cmd : typed;
          const outCount = isPast ? step.out.length : revealed;
          const showCaret = isCurrent && phase !== 'holding';

          return (
            <div key={`step-${index}`}>
              <CommandLine text={commandText} caret={showCaret} />
              {step.out.slice(0, outCount).map((line, outIndex) => (
                <OutputLine key={outIndex} text={line} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CommandLine({ text, caret }: { text: string; caret: boolean }) {
  return (
    <p className="whitespace-pre-wrap break-words">
      <span className={PROMPT_COLOR}>{PROMPT}</span>
      <span> </span>
      <span className={COMMAND_COLOR}>{text}</span>
      {caret && <span className={`hc-caret ${COMMAND_COLOR}`} />}
    </p>
  );
}

/**
 * One output line, with the few special tokens highlighted:
 * `→` muted, `HiveMind:` / `Scout:` in their accent color, and the motto line
 * gently highlighted.
 */
function OutputLine({ text }: { text: string }) {
  if (text.startsWith('→ ')) {
    return (
      <p className="whitespace-pre-wrap break-words">
        <span className={MUTED_COLOR}>→</span>
        <span className={OUTPUT_COLOR}> {text.slice(2)}</span>
      </p>
    );
  }

  if (text.startsWith('HiveMind: ')) {
    return (
      <p className="whitespace-pre-wrap break-words">
        <span className={HIVE_COLOR}>HiveMind:</span>
        <span className={OUTPUT_COLOR}> {text.slice('HiveMind: '.length)}</span>
      </p>
    );
  }

  if (text.startsWith('Scout: ')) {
    return (
      <p className="whitespace-pre-wrap break-words">
        <span className={SCOUT_COLOR}>Scout:</span>
        <span className={OUTPUT_COLOR}> {text.slice('Scout: '.length)}</span>
      </p>
    );
  }

  if (text === MOTTO) {
    return (
      <p className="whitespace-pre-wrap break-words text-amber-300 hc-glow-amber">
        {text}
      </p>
    );
  }

  if (text === 'connection closed.') {
    return <p className={`whitespace-pre-wrap break-words ${CLOSED_COLOR}`}>{text}</p>;
  }

  return <p className={`whitespace-pre-wrap break-words ${OUTPUT_COLOR}`}>{text}</p>;
}
