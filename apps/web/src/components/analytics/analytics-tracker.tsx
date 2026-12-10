'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * First-party, privacy-respecting page tracking.
 *
 * - One `view` event per navigation.
 * - One `duration` event per page, measuring only time the tab was visible.
 * - Honours Do Not Track. No personal data is collected client-side; the
 *   opaque session id lives in an httpOnly cookie the server owns.
 * - Failures are ignored: tracking must never affect the page.
 */

const ENDPOINT = '/api/track';

function dntEnabled(): boolean {
  const nav = navigator as Navigator & { msDoNotTrack?: string };
  const win = window as Window & { doNotTrack?: string };
  return (
    nav.doNotTrack === '1' ||
    win.doNotTrack === '1' ||
    (typeof nav.msDoNotTrack === 'string' && nav.msDoNotTrack === '1')
  );
}

function send(payload: Record<string, unknown>): void {
  try {
    const data = JSON.stringify(payload);
    if (typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(ENDPOINT, new Blob([data], { type: 'application/json' }));
      return;
    }
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: data,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // ignore
  }
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  const pathRef = useRef<string>(pathname);
  const visibleMs = useRef(0);
  const visibleSince = useRef<number | null>(null);

  // Record a page view whenever the route changes.
  useEffect(() => {
    if (dntEnabled()) return;
    pathRef.current = pathname;
    send({ path: pathname, type: 'view', referrer: document.referrer });
  }, [pathname]);

  // Measure active (visible) time and flush it when leaving the page.
  useEffect(() => {
    if (dntEnabled()) return;

    visibleSince.current = document.visibilityState === 'visible' ? Date.now() : null;

    const flush = () => {
      if (visibleSince.current !== null) {
        visibleMs.current += Date.now() - visibleSince.current;
        visibleSince.current = null;
      }
      const ms = visibleMs.current;
      visibleMs.current = 0;
      if (ms > 0) {
        send({ path: pathRef.current, type: 'duration', durationMs: ms });
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        visibleSince.current = Date.now();
      } else {
        flush();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  return null;
}
