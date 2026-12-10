/**
 * Comment rules shared by the server routes, the API types and the UI.
 *
 * Comments are stored and rendered as PLAIN TEXT — no HTML is ever kept or
 * interpreted. The browser renders a comment with `renderCommentHtml`, which
 * escapes everything first and then turns bare URLs into links; the server
 * stores whatever `sanitizeCommentBody` returns, so no markup can survive a
 * round trip.
 */

export const COMMENT_MAX_LENGTH = 2000;
export const COMMENT_MIN_LENGTH = 1;

/** A signed-in user may post at most this many comments per minute. */
export const COMMENT_RATE_LIMIT = 5;
/** Window for the rate limit above, in milliseconds. */
export const COMMENT_RATE_WINDOW_MS = 60_000;

/** Columns every comment response carries (mirrors the comments_public view). */
export const COMMENT_FIELDS =
  'id, post_slug, user_id, parent_id, body, created_at, updated_at, author_name, author_avatar, author_role';

/** The shape every comment read/write returns (matches comments_public). */
export interface CommentRecord {
  id: string;
  post_slug: string;
  user_id: string;
  /** Set on an admin reply: the comment it answers. */
  parent_id: string | null;
  body: string;
  created_at: string;
  updated_at: string;
  author_name: string;
  author_avatar: string | null;
  /** Real role from the author's profile row — drives the Admin badge. */
  author_role: 'user' | 'admin';
}

/**
 * Normalizes a submitted comment into the plain text that is stored:
 * markup removed, control characters dropped, whitespace tidied, length
 * capped. Returns null when nothing usable is left.
 */
export function sanitizeCommentBody(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;

  const text = raw
    .replace(/\r\n?/g, '\n')
    // Remove anything tag-like, then any leftover angle brackets, so no markup
    // (or fragment of one) can ever be stored.
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    // Control characters, keeping tab and newline.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (text.length < COMMENT_MIN_LENGTH) return null;
  return text.slice(0, COMMENT_MAX_LENGTH);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders a stored comment body for display: escaped first, then line breaks
 * and bare URLs are turned into safe markup. Since the input is fully escaped,
 * the only tags in the output are the ones created here.
 */
export function renderCommentHtml(body: string): string {
  return escapeHtml(body)
    .replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer nofollow" class="text-primary underline underline-offset-2 hover:no-underline break-all">$1</a>'
    )
    .replace(/\n/g, '<br>');
}

/** True when a comment was edited after it was posted. */
export function isEdited(comment: Pick<CommentRecord, 'created_at' | 'updated_at'>): boolean {
  return (
    new Date(comment.updated_at).getTime() - new Date(comment.created_at).getTime() > 1000
  );
}

/** A comment plus its replies, in display order. */
export interface CommentThread extends CommentRecord {
  replies: CommentRecord[];
}

/** Groups a flat, oldest-first comment list into threads under their parents. */
export function buildThreads(comments: CommentRecord[]): CommentThread[] {
  const roots: CommentThread[] = [];
  const byId = new Map<string, CommentThread>();

  for (const comment of comments) {
    if (comment.parent_id) continue;
    const thread: CommentThread = { ...comment, replies: [] };
    byId.set(comment.id, thread);
    roots.push(thread);
  }

  for (const comment of comments) {
    if (!comment.parent_id) continue;
    const parent = byId.get(comment.parent_id);
    if (parent) {
      parent.replies.push(comment);
    } else {
      // Parent deleted while the reply survived (or filtered out) — keep the
      // reply visible at the top level rather than silently dropping it.
      roots.push({ ...comment, replies: [] });
    }
  }

  return roots;
}
