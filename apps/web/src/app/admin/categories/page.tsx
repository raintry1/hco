import type { Metadata } from 'next';
import { CategoriesManager } from './categories-manager';

export const metadata: Metadata = {
  title: 'Categories',
  robots: { index: false, follow: false },
};

/**
 * Admin → Categories. The whole /admin area is already gated by the layout
 * (session + admin access), and every read/write below runs through the admin
 * API, which re-checks access and lets row-level security decide.
 */
export default function AdminCategoriesPage() {
  return (
    <div className="py-8 lg:py-10">
      <div className="container-narrow">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8">
            <h1 className="text-3xl font-bold">Categories</h1>
            <p className="mt-1 text-muted-foreground">
              The blog taxonomy, stored in the database. The post editor and the
              public filters read this list — nothing is hardcoded.
            </p>
          </div>
          <CategoriesManager />
        </div>
      </div>
    </div>
  );
}
