/** @type {import('next').NextConfig} */
const nextConfig = {
  // Deploys build into a staging directory and swap it in, because `next build`
  // rewrites .next in place and the running `next start` process lazily requires
  // files out of it — building over a live .next makes the live site 500 with
  // "Cannot find module '.next/server/app/...'". See ../../deploy.sh.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  images: {
    // Only the hosts that actually serve post covers. A wildcard here is the
    // documented vector for the Next image-optimizer DoS advisory, so the
    // allow-list is deliberately narrow. Admin uploads land on the Supabase
    // project host, which is added from the same env var the app already uses.
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'external-content.duckduckgo.com' },
      ...(process.env.NEXT_PUBLIC_SUPABASE_URL
        ? [{ protocol: 'https', hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname }]
        : []),
    ],
  },
  // The two assistants were renamed (Nova -> HiveMind, Bolt -> Scout) and the
  // old paths stay alive as real 308s. Config redirects are used instead of
  // page-level redirects because those respond 308 without a Location header.
  async redirects() {
    return [
      { source: '/nova', destination: '/hivemind', permanent: true },
      { source: '/ai', destination: '/hivemind', permanent: true },
      { source: '/bolt', destination: '/scout', permanent: true },
      { source: '/chat', destination: '/scout', permanent: true },
    ];
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
};

module.exports = nextConfig;