import Image from 'next/image';
import { cn } from '@/lib/utils';

/** Branded fallback used whenever a post has no custom cover image set. */
export const DEFAULT_COVER_IMAGE = '/default-cover.png';

interface CoverImageProps {
  /** Custom cover URL. When missing/blank, the branded default is used. */
  src?: string | null;
  /** Alt text — defaults to the post title at each call site. */
  alt: string;
  className?: string;
  /** Above-the-fold covers (the article hero) should not be lazy. */
  priority?: boolean;
  sizes?: string;
}

/**
 * Renders a cover inside a fixed 16:9 frame with `object-fit: cover`, so every
 * image fills the frame uniformly — no distortion, no overflow, no layout
 * shift. Falls back to the branded default cover when no custom image is set.
 */
export function CoverImage({
  src,
  alt,
  className,
  priority = false,
  sizes = '(max-width: 768px) 100vw, 33vw',
}: CoverImageProps) {
  const source = src && src.trim() !== '' ? src : DEFAULT_COVER_IMAGE;
  return (
    // One frame for both custom covers and the branded fallback: full width,
    // fixed 16:9, object-fit: cover, centered. The fallback therefore renders
    // exactly like a custom cover — same width, same alignment, no offsets.
    <span
      className={cn(
        'relative block w-full aspect-video overflow-hidden bg-muted',
        className
      )}
    >
      <Image
        src={source}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        className="h-full w-full object-cover object-center"
      />
    </span>
  );
}
