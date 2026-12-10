'use client';

import { useState } from 'react';
import { cn, getInitials } from '@/lib/utils';
import { avatarLabel, avatarPaletteClasses } from '@/lib/avatar';

interface UserAvatarProps {
  /** A real account photo. Shown only if it loads successfully. */
  src?: string | null;
  /** Display name, used for the initials fallback. */
  name?: string | null;
  /** Stable per-user seed (email preferred) for the deterministic fallback. */
  seed?: string | null;
  /** Sizing classes, e.g. "h-10 w-10". */
  className?: string;
  /** Optional override for the initials text size. */
  textClassName?: string;
}

/**
 * Renders exactly ONE avatar:
 *
 *   - the real photo as a single complete image when `src` is present and
 *     loads, OR
 *   - a deterministic initials avatar generated from the user's own seed.
 *
 * The two are mutually exclusive (never layered or composed side by side),
 * which is what previously produced the "half old photo / half initials" look.
 */
export function UserAvatar({
  src,
  name,
  seed,
  className,
  textClassName,
}: UserAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const hasImage = typeof src === 'string' && src.trim() !== '' && !imageFailed;

  const label = avatarLabel(name, seed);
  const initials = getInitials(label);
  const palette = avatarPaletteClasses(seed ?? name ?? '');

  return (
    <span
      className={cn(
        'relative flex h-10 w-10 shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-muted',
        className
      )}
    >
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name ? `${name}` : 'User avatar'}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span
          className={cn(
            'flex h-full w-full items-center justify-center font-semibold text-xs',
            palette,
            textClassName
          )}
          aria-hidden="true"
        >
          {initials}
        </span>
      )}
    </span>
  );
}
