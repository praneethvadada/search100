import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/site-chrome';

/** Directory and profile pages: the header carries the search box. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
    </>
  );
}
