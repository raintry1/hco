import Link from 'next/link';
import { MainNav, AuthButtons } from '@/components/navigation/main-nav';
import { MobileMenu } from '@/components/navigation/mobile-menu';
import { NotificationBell } from '@/components/notifications/notification-bell';

/**
 * Floating pill navigation (direction G). No backdrop blur: a solid panel
 * reads the same and costs far less paint work while scrolling on phones.
 */
export function Header() {
  return (
    <header className="sticky top-3 z-40 px-3.5">
      <div className="mx-auto flex w-fit max-w-full items-center gap-1 rounded-full border border-primary/25 bg-[hsl(195_16%_6%)] p-1.5 shadow-glow">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 sm:pr-3"
          aria-label="Hackers Colony — Home"
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary font-mono text-xs font-black text-primary-foreground shadow-[0_0_18px_rgba(198,255,59,0.55)]">
            H
          </span>
          <span className="whitespace-nowrap text-[13px] font-extrabold tracking-tight text-foreground">
            Hackers Colony
          </span>
        </Link>

        <nav className="hidden items-center md:flex" aria-label="Main navigation">
          <MainNav />
        </nav>

        {/* Bell first, then the account controls. Both render nothing for a
            signed-out visitor, so the header stays clean. */}
        <div className="hidden items-center gap-2 pl-1 md:flex">
          <NotificationBell />
          <AuthButtons />
        </div>

        <MobileMenu />
      </div>
    </header>
  );
}
