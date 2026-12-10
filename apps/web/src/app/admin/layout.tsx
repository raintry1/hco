import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/admin';
import { AdminNav } from '@/components/admin/admin-nav';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

/**
 * Server-side gate for the whole /admin area: the session must exist *and*
 * hold admin access (allow-list + profiles.role). Everyone else is redirected
 * to /login before any admin markup is produced.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect('/login');

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'hsl(var(--muted) / 0.3)' }}>
      <div className="border-b bg-card">
        <div className="container-narrow py-3">
          <AdminNav />
        </div>
      </div>
      {children}
    </div>
  );
}
