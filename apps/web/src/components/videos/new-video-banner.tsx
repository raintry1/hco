'use client';

import { useEffect, useState } from 'react';
import { Play, X } from 'lucide-react';

/** Where the visitor's "already saw this upload" marker lives. */
const SEEN_KEY = 'hco:seen-video';

export interface NewVideoTeaser {
  id: string;
  title: string;
  watchUrl: string;
  publishedLabel?: string;
  /** "Tech" / "Linux" / "Termux" — which channel uploaded it. */
  channelShort?: string;
}

/**
 * The "new video is live" banner.
 *
 * It appears at the top of the home page for a fresh upload and disappears for
 * good once the visitor watches or dismisses it — the marker is the video id in
 * localStorage, so a *newer* upload brings the banner back. Nothing renders
 * until the browser has been asked (the server cannot know), which keeps the
 * markup honest instead of flashing a banner at people who already saw it.
 */
export function NewVideoBanner({ video }: { video: NewVideoTeaser | null }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!video) return;
    try {
      setVisible(window.localStorage.getItem(SEEN_KEY) !== video.id);
    } catch {
      // Private mode / storage disabled: showing the banner once is fine.
      setVisible(true);
    }
  }, [video]);

  if (!video || !visible) return null;

  const remember = () => {
    try {
      window.localStorage.setItem(SEEN_KEY, video.id);
    } catch {
      // Ignore — the banner simply shows again next time.
    }
  };

  return (
    <div className="container-narrow pt-5">
      <div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/[0.07] px-2.5 py-2 sm:px-3">
        <span
          className="grid h-9 w-9 flex-none place-items-center rounded-full bg-primary text-primary-foreground"
          aria-hidden="true"
        >
          <Play className="h-4 w-4 translate-x-[1px]" fill="currentColor" />
        </span>

        <a
          href={video.watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={remember}
          className="min-w-0 flex-1"
        >
          <span className="flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-primary">
            New video live
            {video.channelShort && (
              <span className="text-muted-foreground">· {video.channelShort}</span>
            )}
            {video.publishedLabel && (
              <span className="text-muted-foreground">· {video.publishedLabel}</span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-[13px] font-bold leading-snug tracking-tight text-foreground">
            {video.title}
          </span>
        </a>

        <a
          href={video.watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={remember}
          className="hidden shrink-0 rounded-lg bg-primary px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-primary-foreground sm:block"
        >
          Watch
        </a>

        <button
          type="button"
          onClick={() => {
            remember();
            setVisible(false);
          }}
          aria-label="Dismiss the new video notification"
          className="grid h-8 w-8 flex-none place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
