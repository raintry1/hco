'use client';

import Image from 'next/image';
import { useState } from 'react';

/**
 * A YouTube thumbnail with a graceful downgrade.
 *
 * YouTube keeps a 1280×720 frame (`maxresdefault.jpg`) for most uploads but
 * not all of them, and a missing frame would leave a broken image inside a
 * finished-looking card. If the big one fails, this swaps to `hqdefault.jpg`,
 * which every video has.
 */
export function VideoThumb({
  videoId,
  alt,
  sizes,
  priority = false,
}: {
  videoId: string;
  alt: string;
  sizes: string;
  priority?: boolean;
}) {
  const [src, setSrc] = useState(
    `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`
  );

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className="object-cover"
      onError={() => setSrc(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`)}
    />
  );
}
