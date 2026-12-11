'use client';

import { SiteHeader } from '@/components/site-chrome';
import { Container, buttonClass } from '@/components/ui';

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <SiteHeader withSearch={false} />
      <main id="main" className="flex-1">
        <Container className="py-16">
          <h1 className="text-heading-1 text-ink">This page didn&rsquo;t load</h1>
          <p className="mt-3 max-w-reading text-body text-ink-muted">
            Something went wrong on our side. Please try again in a moment.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={() => retry()} className={buttonClass('primary', 'md')}>
              Try again
            </button>
            <a href="/" className={buttonClass('secondary', 'md')}>
              Go to the home page
            </a>
          </div>
        </Container>
      </main>
    </>
  );
}
