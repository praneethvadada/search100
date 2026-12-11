'use client';

import type { AdminInstitutionDetail } from '@search100/contracts';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { archiveListing, setPublished, setVerified, type ActionResult } from '@/lib/actions';
import { ExternalIcon } from './icons';
import { buttonClass } from './ui';

/** Publish, verify and archive buttons for one listing. Each acts at once and refreshes the page. */
export function ListingActions({
  listing,
  publicUrl,
  canPublish,
  canVerify,
}: {
  listing: Pick<AdminInstitutionDetail, 'id' | 'name' | 'publicationStatus' | 'verificationStatus'>;
  publicUrl: string | null;
  canPublish: boolean;
  canVerify: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const published = listing.publicationStatus === 'PUBLISHED';
  const verified = listing.verificationStatus === 'VERIFIED';

  const run = (work: () => Promise<ActionResult<unknown> | undefined>) => {
    setError(null);
    startTransition(async () => {
      const result = await work();
      if (result && !result.ok) setError(result.message);
      else router.refresh();
    });
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {publicUrl && (
          <a href={publicUrl} target="_blank" rel="noopener" className={buttonClass('ghost')}>
            View on site
            <ExternalIcon width={15} height={15} />
          </a>
        )}
        {canVerify && (
          <button type="button" disabled={pending} onClick={() => run(() => setVerified(listing.id, !verified))} className={buttonClass('secondary')}>
            {verified ? 'Remove verified mark' : 'Mark verified'}
          </button>
        )}
        {canPublish && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setPublished(listing.id, !published))}
            className={buttonClass(published ? 'secondary' : 'primary')}
          >
            {published ? 'Take off the site' : 'Publish'}
          </button>
        )}
        {canPublish && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              const message = published
                ? `Archive “${listing.name}”? It comes off the site straight away and leaves the listings table. Its history is kept.`
                : `Archive “${listing.name}”? It leaves the listings table. Its history is kept.`;
              if (window.confirm(message)) run(() => archiveListing(listing.id));
            }}
            className={buttonClass('danger')}
          >
            Archive
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="max-w-md text-right text-body-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
