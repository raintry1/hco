import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { LoginForm } from './login-form';

// Sign-in is a utility page: keep it out of the index (robots.txt is not a
// substitute — a disallowed URL can still be indexed from links). `follow` is
// left on so the crawl can still walk the site's navigation from here.
export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to Hackers Colony with Google to comment and manage your profile.',
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center py-12 px-4" style={{ backgroundColor: 'hsl(var(--muted) / 0.3)' }}>
        <div className="w-full max-w-md">
          <div className="flex items-center justify-center mb-8">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              Hackers Colony
            </span>
          </div>
          <div className="flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
            <span className="sr-only">Loading...</span>
          </div>
        </div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}