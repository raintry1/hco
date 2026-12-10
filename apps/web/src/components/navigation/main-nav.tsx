'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { siteConfig } from '@/lib/site-config';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/user-avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { createClient } from '@/lib/supabase/client';

export function MainNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1" role="navigation" aria-label="Main navigation">
      {siteConfig.navItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            'rounded-full px-3 py-2 text-[12.5px] font-medium transition-colors',
            'hover:bg-white/[0.06] hover:text-foreground',
            pathname === item.href
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground'
          )}
          aria-current={pathname === item.href ? 'page' : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1" role="navigation" aria-label="Mobile navigation">
      {siteConfig.navItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={cn(
            'block w-full rounded-xl border px-4 py-3 text-base font-semibold transition-colors',
            pathname === item.href
              ? 'border-primary/40 bg-primary/10 text-primary'
              : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
          aria-current={pathname === item.href ? 'page' : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * Account controls.
 *
 * `layout="dropdown"` is the desktop popover; `layout="panel"` renders the
 * same links inline and is what the mobile overlay uses. The inline panel is
 * deliberate: inside the full-screen mobile overlay a portalled popover is
 * painted below the overlay (z-50 vs the overlay's z-100), which made every
 * entry — including the Admin Dashboard link — invisible and untappable on
 * phones while working perfectly on desktop.
 */
export function AuthButtons({
  onNavigate,
  layout = 'dropdown',
}: {
  onNavigate?: () => void;
  layout?: 'dropdown' | 'panel';
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Server-resolved admin flag. The check runs behind /api/me, so the admin
  // allowlist never exists in this bundle — a non-admin simply never sees the
  // link, and faking this state in devtools only renders a link that /admin
  // then rejects server-side.
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let subscription: { unsubscribe: () => void } | undefined;

    try {
      const supabase = createClient();

      supabase.auth
        .getUser()
        .then(({ data }) => {
          setUser(data.user);
          setIsLoading(false);
        })
        .catch(() => setIsLoading(false));

      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
        setIsLoading(false);
      });
      subscription = data.subscription;
    } catch {
      // Missing Supabase env vars — fall back to the unauthenticated state.
      setIsLoading(false);
    }

    return () => subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }

    let cancelled = false;
    fetch('/api/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        const isAdminResult = Boolean(
          (data as { isAdmin?: boolean } | null)?.isAdmin
        );
        if (!cancelled) setIsAdmin(isAdminResult);
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      onNavigate?.();
      router.refresh();
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" disabled>Sign In</Button>
        <Button size="sm" disabled>Join</Button>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login" onClick={onNavigate}>
          <Button variant="ghost" size="sm">Sign In</Button>
        </Link>
        <Link href="/login" onClick={onNavigate}>
          <Button size="sm">Join</Button>
        </Link>
      </div>
    );
  }

  const name =
    (user.user_metadata?.full_name as string | undefined) ??
    user.email?.split('@')[0] ??
    'Hackers Colony Member';
  const avatarUrl = user.user_metadata?.avatar_url as string | undefined;

  if (layout === 'panel') {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <UserAvatar src={avatarUrl} name={name} seed={user.email} className="h-10 w-10" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="truncate text-xs text-muted-foreground">{user.email}</span>
          </div>
        </div>

        <nav className="flex flex-col" aria-label="Account">
          <Link
            href="/profile"
            onClick={onNavigate}
            className="block w-full rounded-md px-4 py-3 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Profile
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              onClick={onNavigate}
              className="flex w-full items-center gap-2 rounded-md px-4 py-3 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Admin Panel
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              void handleSignOut();
            }}
            className="w-full rounded-md px-4 py-3 text-left text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Sign Out
          </button>
        </nav>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center rounded-full focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background"
          aria-label="Open user menu"
        >
          <UserAvatar
            src={avatarUrl}
            name={name}
            seed={user.email}
            className="h-8 w-8"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">{name}</span>
            <span className="text-xs text-muted-foreground">{user.email}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onNavigate} asChild>
          <Link href="/profile">Profile</Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem onSelect={onNavigate} asChild>
            <Link href="/admin" className="gap-2">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Admin Panel
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => { onNavigate?.(); void handleSignOut(); }}>Sign Out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}