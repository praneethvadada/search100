'use client';

import { buttonClass, Notice } from '@/components/ui';

export default function PanelError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-xl space-y-4">
      <Notice tone="danger" title="This page could not load">
        {error.message && !error.message.includes('digest') && process.env.NODE_ENV !== 'production'
          ? error.message
          : 'The server did not answer as expected. Try again in a moment.'}
      </Notice>
      <button type="button" onClick={reset} className={buttonClass('secondary')}>
        Try again
      </button>
    </div>
  );
}
