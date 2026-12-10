/**
 * In-app notification shape (public.notifications), shared by the API route,
 * the bell UI and the header.
 *
 * Types map to real events only:
 *   post_comment — an admin is told that a user commented on a post
 *   admin_reply  — a user is told that an admin replied to their comment
 */
export type NotificationType = 'post_comment' | 'admin_reply';

export interface NotificationRecord {
  id: string;
  type: NotificationType;
  /** Display snapshot of whoever caused the event. */
  actor_name: string;
  actor_avatar: string | null;
  post_slug: string;
  post_title: string;
  comment_id: string | null;
  read_at: string | null;
  created_at: string;
}

/** Anchor used to jump straight to the comments on the post. */
export function notificationHref(notification: NotificationRecord): string {
  return `/blog/${notification.post_slug}#comments`;
}
