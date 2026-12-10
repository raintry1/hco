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
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
};

module.exports = nextConfig;