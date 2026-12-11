import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/site-chrome';

/** Home and search pages put a large search box in the page itself. */
export default function BareLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader withSearch={false} tone="brand" />
      <main id="main" className="flex-1">
        {children}
      </main>
    </>
  );
}
