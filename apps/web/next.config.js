/** @type {import('next').NextConfig} */
const nextConfig = {
  // Deploys build into a staging directory and swap it in, because `next build`
  // rewrites .next in place and the running `next start` process lazily requires
  // files out of it — building over a live .next makes the live site 500 with
  // "Cannot find module '.next/server/app/...'". See ../../deploy.sh.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
};

module.exports = nextConfig;