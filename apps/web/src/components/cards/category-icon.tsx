import type { CSSProperties } from 'react';
import { Shield, Globe, Lock, Cpu, Bug, Server, Code, Briefcase } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The preset icons a category may use (the `categories.icon` key in the
 * database). Shared by every surface that renders a category — the cards, the
 * about page and the category pages — so a category always looks the same.
 */
const ICONS: Record<string, React.ElementType> = {
  shield: Shield,
  globe: Globe,
  lock: Lock,
  cpu: Cpu,
  bug: Bug,
  server: Server,
  code: Code,
  briefcase: Briefcase,
};

export const CATEGORY_ICON_KEYS = Object.keys(ICONS);

export const CATEGORY_ICON_FALLBACK = 'shield';

/** True when the stored icon value is an image source rather than a glyph. */
function isImageIcon(value: string): boolean {
  return /^(https?:\/\/|\/)/i.test(value);
}

/**
 * Renders `categories.icon`, which can be:
 *   * a preset key (`shield`, `globe`, …)
 *   * an emoji or very short glyph (`🛰️`, `OS`)
 *   * an image URL (`https://…/icon.png` or `/icons/foo.png`)
 *
 * Unknown values fall back to the preset shield, so a category never renders
 * an empty box. The stored value is always validated server-side; text is
 * rendered as text (React escapes it) and images use a plain <img>.
 */
export function CategoryIcon({
  icon,
  className,
  style,
}: {
  icon?: string | null;
  className?: string;
  style?: CSSProperties;
}) {
  const value = (icon ?? '').trim();

  const Preset = ICONS[value];
  if (Preset) {
    return <Preset className={className} style={style} aria-hidden="true" />;
  }

  if (isImageIcon(value)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={value}
        alt=""
        loading="lazy"
        decoding="async"
        className={cn('object-contain', className)}
        style={style}
        aria-hidden="true"
      />
    );
  }

  if (value) {
    return (
      <span
        className={cn('inline-flex items-center justify-center leading-none', className)}
        style={{ ...style, fontSize: '1.25em' }}
        aria-hidden="true"
      >
        {value}
      </span>
    );
  }

  const Fallback = ICONS[CATEGORY_ICON_FALLBACK];
  return <Fallback className={className} style={style} aria-hidden="true" />;
}
