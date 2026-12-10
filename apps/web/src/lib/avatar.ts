/**
 * Deterministic generated avatars.
 *
 * The same seed (a user's email, or an author's name/slug when no email is
 * available) always produces the same colour, so a user sees exactly one
 * consistent avatar — never a half-rendered mix of a stale photo and initials.
 */

const PALETTE = [
  'bg-emerald-600/20 text-emerald-300',
  'bg-sky-600/20 text-sky-300',
  'bg-violet-600/20 text-violet-300',
  'bg-amber-600/20 text-amber-300',
  'bg-rose-600/20 text-rose-300',
  'bg-cyan-600/20 text-cyan-300',
  'bg-lime-600/20 text-lime-300',
  'bg-fuchsia-600/20 text-fuchsia-300',
];

/** Small stable string hash (djb2). */
function hash(value: string): number {
  let h = 5381;
  for (let i = 0; i < value.length; i += 1) {
    h = ((h << 5) + h + value.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/** Deterministic palette classes for a seed. Empty seed -> first colour. */
export function avatarPaletteClasses(seed: string): string {
  const key = seed.trim().toLowerCase();
  if (key === '') return PALETTE[0];
  return PALETTE[hash(key) % PALETTE.length];
}

/**
 * Label used for initials: the display name when present, otherwise the local
 * part of an email, otherwise the raw seed. Keeps the generated avatar tied to
 * the person's own identity.
 */
export function avatarLabel(name?: string | null, seed?: string | null): string {
  const trimmedName = (name ?? '').trim();
  if (trimmedName !== '') return trimmedName;

  const raw = (seed ?? '').trim();
  if (raw === '') return '?';
  if (raw.includes('@')) return raw.split('@')[0] || raw;
  return raw;
}
