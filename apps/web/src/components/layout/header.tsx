import Link from 'next/link';
import { MainNav, AuthButtons } from '@/components/navigation/main-nav';
import { MobileMenu } from '@/components/navigation/mobile-menu';
import { NotificationBell } from '@/components/notifications/notification-bell';

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container-narrow flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center" aria-label="Hackers Colony — Home">
          <span className="text-xl font-bold tracking-tight text-foreground">
            Hackers Colony
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8" aria-label="Main navigation">
          <MainNav />
        </nav>

        {/* Bell first, then the account controls. Both render nothing for a
            signed-out visitor, so the header stays clean. */}
        <div className="hidden md:flex items-center gap-2">
          <NotificationBell />
          <AuthButtons />
        </div>

        <MobileMenu />
      </div>
    </header>
  );
}