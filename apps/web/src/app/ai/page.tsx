import { permanentRedirect } from 'next/navigation';

/**
 * Nova AI moved to /nova. The old path keeps working for existing links and
 * bookmarks via a permanent redirect.
 */
export default function LegacyNovaPage() {
  permanentRedirect('/nova');
}
