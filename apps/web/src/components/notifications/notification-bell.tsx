'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { Bell, CheckCheck, Loader2, MessageSquare, ShieldCheck } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/user-avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { createClient } from '@/lib/supabase/client';
import { notificationHref, type NotificationRecord } from '@/lib/notifications';

/**
 * Notifications, as a bell in the top navigation.
 *
 * The list is whatever the server reports for the signed-in user (real events:
 * an admin replying to your comment, a user commenting on a post). The unread
 * badge is the real count; opening the bell does not invent anything, and an
 * empty list simply says there is nothing. `layout="panel"` renders the same
 * list inline for the mobile overlay, where a portalled popover would sit
 * underneath it.
 */
export function NotificationBell({ layout = 'dropdown' }: { layout?: 'dropdown' | 'panel' }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) {
        setItems([]);
        setUnread(0);
        return;
      }
      const json = (await res.json()) as {
        notifications?: NotificationRecord[];
        unread?: number;
      };
      setItems(Array.isArray(json.notifications) ? json.notifications : []);
      setUnread(typeof json.unread === 'number' ? json.unread : 0);
    } catch {
      setItems([]);
      setUnread(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let subscription: { unsubscribe: () => void } | undefined;
    try {
      const supabase = createClient();
      supabase.auth
        .getUser()
        .then(({ data }) => setUser(data.user))
        .catch(() => setUser(null));
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
      });
      subscription = data.subscription;
    } catch {
      setUser(null);
    }
    return () => subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnread(0);
      setLoading(false);
      return;
    }
    void load();
  }, [user, load]);

  // Refresh when the tab regains focus, so the count reflects what happened
  // elsewhere without polling.
  useEffect(() => {
    if (!user) return;
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [user, load]);

  /** Marks one notification (or all of them) as read on the server. */
  const markRead = useCallback(
    async (id?: string) => {
      setItems((prev) =>
        prev.map((item) =>
          !id || item.id === id
            ? { ...item, read_at: item.read_at ?? new Date().toISOString() }
            : item
        )
      );
      setUnread((prev) => (id ? Math.max(0, prev - 1) : 0));
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : {}),
      }).catch(() => undefined);
    },
    []
  );

  const openItem = async (item: NotificationRecord) => {
    if (!item.read_at) await markRead(item.id);
    setOpen(false);
    router.push(notificationHref(item));
  };

  if (!user) return null;

  const list = (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <span className="text-sm font-semibold">Notifications</span>
        {unread > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-muted-foreground"
            disabled={markingAll}
            onClick={() => {
              setMarkingAll(true);
              void markRead().finally(() => setMarkingAll(false));
            }}
          >
            {markingAll ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <p className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading…
        </p>
      ) : items.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          No notifications
        </p>
      ) : (
        <ul className="max-h-96 divide-y overflow-y-auto" role="list">
          {items.map((item) => {
            const isReply = item.type === 'admin_reply';
            const Icon = isReply ? ShieldCheck : MessageSquare;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => void openItem(item)}
                  className={cn(
                    'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent',
                    !item.read_at && 'bg-primary/5'
                  )}
                >
                  <UserAvatar
                    src={item.actor_avatar}
                    name={item.actor_name}
                    seed={item.actor_name}
                    className="h-8 w-8 shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-2">
                      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="text-sm leading-snug">
                        <span className="font-medium">
                          {item.actor_name || 'Hackers Colony member'}
                        </span>{' '}
                        {isReply ? 'replied to your comment on' : 'commented on'}{' '}
                        <span className="text-foreground">“{item.post_title || item.post_slug}”</span>
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                    </span>
                  </span>
                  {!item.read_at && (
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                      aria-label="Unread"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  if (layout === 'panel') {
    return <div className="rounded-md border">{list}</div>;
  }

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={
            unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'
          }
          className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-primary-foreground">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        {list}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
