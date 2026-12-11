import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Chalk for institutions', template: '%s · Chalk for institutions' },
  robots: { index: false, follow: false },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = { themeColor: '#ffffff' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page renders per request: pages show live data, and Next puts the
  // Content-Security-Policy nonce from proxy.ts on its scripts.
  await connection();
  return (
    <html lang="en-IN">
      <body className="min-h-dvh bg-bg-subtle text-ink antialiased">{children}</body>
    </html>
  );
}
