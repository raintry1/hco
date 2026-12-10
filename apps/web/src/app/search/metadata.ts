import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/site-config';

export const metadata: Metadata = pageMetadata({
  title: 'Search',
  description: 'Search articles, authors, and topics on Hackers Colony.',
  path: '/search',
});
