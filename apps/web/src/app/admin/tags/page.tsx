import type { Metadata } from 'next';
import { TagsManager } from './tags-manager';

export const metadata: Metadata = {
  title: 'Tags',
  robots: { index: false, follow: false },
};

/**
 * Admin → Tags. The whole /admin area is gated by the layout (session + admin
 * access); every read/write goes through the admin API, which re-checks access
 * and lets row-level security decide.
 */
export default function AdminTagsPage() {
  return (
    <div className="py-8 lg:py-10">
      <div className="container-narrow">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8">
            <h1 className="text-3xl font-bold">Tags</h1>
            <p className="mt-1 text-muted-foreground">
              Label posts so readers can browse related work. Tags are stored in
              the database and shared by the post editor and the public filters.
            </p>
          </div>
          <TagsManager />
        </div>
      </div>
    </div>
  );
}
