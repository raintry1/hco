import { permanentRedirect } from 'next/navigation';

/**
 * The Bolt bot chat moved into the /bolt tutorials hub. The old path keeps
 * working for existing links and bookmarks via a permanent redirect.
 */
export default function LegacyBoltPage() {
  permanentRedirect('/bolt');
}
