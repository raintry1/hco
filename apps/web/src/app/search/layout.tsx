import type { ReactNode } from 'react';

// `app/search/page.tsx` is a client component, and client components cannot
// export metadata. This server layout carries the page's title, description and
// canonical URL so /search stops falling back to the root "Hackers Colony"
// title (the previous metadata.ts was never imported by anything).
export { metadata } from './metadata';

export default function SearchLayout({ children }: { children: ReactNode }) {
  return children;
}
