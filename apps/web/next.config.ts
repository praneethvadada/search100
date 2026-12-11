import path from 'node:path';
import type { NextConfig } from 'next';

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:4100';

const nextConfig: NextConfig = {
  // Canonical URLs end in a slash: /hyderabad/kukatpally/schools/
  trailingSlash: true,
  poweredByHeader: false,
  // Docker images run the self-contained server Next writes to .next/standalone.
  // It traces files from the monorepo root so workspace packages are included.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  outputFileTracingRoot: path.join(__dirname, '../..'),
  reactStrictMode: true,

  // Images come from the media CDN in ready-made sizes, so Next's on-demand
  // image resizer (/_next/image) stays off and cannot be used to burn CPU.
  images: { unoptimized: true },

  // The browser calls only one API route itself: search suggestions. Everything
  // else is fetched server-side, so the rest of the API (sign-in, admin) is not
  // reachable through the public site. In production NGINX routes this path
  // straight to the API; the rewrite covers development.
  async rewrites() {
    return [{ source: '/api/v1/suggest/', destination: `${API_URL}/v1/suggest/` }];
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=(), browsing-topics=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
