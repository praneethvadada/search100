'use client';

import { Wordmark } from '@/components/logo';
import { buttonClass } from '@/components/ui';

/** Shown when the panel itself cannot load, for example while the API is down. */
export default function RootError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <Wordmark />
      <h1 className="text-heading-2 text-ink">This page cannot load right now</h1>
      <p className="max-w-md text-body-sm text-ink-muted">
        The server did not answer. Wait a moment and try again. Nothing you saved is lost.
      </p>
      <button type="button" onClick={reset} className={buttonClass('primary')}>
        Try again
      </button>
    </main>
  );
}
