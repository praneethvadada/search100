import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Docker images run the self-contained server Next writes to .next/standalone.
  // It traces files from the monorepo root so workspace packages are included.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  outputFileTracingRoot: path.join(__dirname, '../..'),
  reactStrictMode: true,
  // Photos come from the media CDN in ready-made sizes.
  images: { unoptimized: true },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // The admin panel never belongs in search results.
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'Permissions-Policy', value: 'geolocation=(), camera=(), microphone=(), browsing-topics=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
