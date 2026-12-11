import type { Metadata } from 'next';
import { NotFoundContent } from '@/components/not-found-content';
import { SiteHeader } from '@/components/site-chrome';

export const metadata: Metadata = { title: 'Page not found' };

/** Unmatched URLs render outside the section layouts, so this one brings its own header. */
export default function NotFound() {
  return (
    <>
      <SiteHeader withSearch={false} />
      <main id="main" className="flex-1">
        <NotFoundContent />
      </main>
    </>
  );
}
