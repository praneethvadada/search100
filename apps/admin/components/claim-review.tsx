'use client';

import type { AdminClaim } from '@search100/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { decideClaim } from '@/lib/actions';
import { formatDateTime, formatPhone, timeAgo } from '@/lib/format';
import { PhoneIcon } from './icons';
import { Badge, buttonClass, Notice, textareaClass } from './ui';

const ROLE_LABEL = { OWNER: 'Owner', MANAGER: 'Manager' } as const;

/**
 * One ownership request. Staff call the number already on the listing (not the one the
 * person gave) to check they really run the place, then approve or turn it down.
 */
export function ClaimReview({
  claim,
  publicSiteUrl,
}: {
  claim: AdminClaim;
  publicSiteUrl: string;
}) {
  const router = useRouter();
  const noteId = useId();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<AdminClaim | null>(null);
  const [pending, startTransition] = useTransition();

  function decide(decision: 'approve' | 'reject') {
    if (decision === 'reject' && note.trim().length < 5) {
      setError('Write a short reason first. The owner sees it.');
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await decideClaim(claim.id, decision, note);
      if (!result) return;
      if (result.ok) {
        setDone(result.data);
        router.refresh();
      } else setError(result.message);
    });
  }

  if (done) {
    return (
      <li className="py-4">
        <Notice tone={done.status === 'APPROVED' ? 'success' : 'neutral'}>
          {done.status === 'APPROVED'
            ? `${done.claimant.name} can now manage ${done.listing.name}.`
            : `Turned down ${done.claimant.name}'s request for ${done.listing.name}.`}
        </Notice>
      </li>
    );
  }

  const { listing, claimant } = claim;
  return (
    <li className="grid gap-4 py-5 first:pt-1 last:pb-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_260px]">
      <div className="min-w-0">
        <p className="text-caption font-semibold tracking-wide text-ink-subtle uppercase">
          Listing
        </p>
        <p className="mt-1 font-semibold text-ink">
          <Link href={`/listings/${listing.id}`} className="hover:text-brand hover:underline">
            {listing.name}
          </Link>
        </p>
        <p className="text-body-sm text-ink-muted">
          {listing.category} in {listing.area}
          {listing.publicPath && (
            <>
              {' · '}
              <a
                href={`${publicSiteUrl}${listing.publicPath}`}
                target="_blank"
                rel="noopener"
                className="text-brand hover:underline"
              >
                View on site
              </a>
            </>
          )}
        </p>
        {listing.phone ? (
          <a
            href={`tel:${listing.phone}`}
            className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-brand-soft px-2.5 py-1.5 text-body-sm font-semibold text-brand"
          >
            <PhoneIcon width={15} height={15} />
            Call the listing: {formatPhone(listing.phone)}
          </a>
        ) : (
          <p className="mt-2 text-body-sm text-warning">
            The listing has no phone number. Check another way.
          </p>
        )}
        {listing.owners > 0 && (
          <p className="mt-2 text-body-sm text-warning">
            Already managed by {listing.owners === 1 ? 'one account' : `${listing.owners} accounts`}
            . Check with them too.
          </p>
        )}
      </div>

      <div className="min-w-0">
        <p className="text-caption font-semibold tracking-wide text-ink-subtle uppercase">
          Asked by
        </p>
        <p className="mt-1 font-semibold text-ink">
          {claimant.name} <Badge tone="info">{ROLE_LABEL[claim.role]}</Badge>
        </p>
        <p className="text-body-sm text-ink-muted">{claimant.businessName}</p>
        <p className="text-body-sm text-ink-muted">
          <a href={`mailto:${claimant.email}`} className="hover:text-ink hover:underline">
            {claimant.email}
          </a>
          {claimant.phone && <> · {formatPhone(claimant.phone)}</>}
        </p>
        {claim.note && (
          <p className="mt-2 rounded-md bg-bg-subtle px-3 py-2 text-body-sm whitespace-pre-line text-ink">
            {claim.note}
          </p>
        )}
        <p className="mt-2 text-caption text-ink-subtle" title={formatDateTime(claim.createdAt)}>
          Asked {timeAgo(claim.createdAt)}
        </p>
      </div>

      <div>
        <label htmlFor={noteId} className="text-label text-ink">
          Note for the owner
        </label>
        <textarea
          id={noteId}
          rows={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Needed to turn it down, e.g. “The school office did not know you.”"
          className={`${textareaClass} mt-1`}
        />
        {error && (
          <p role="alert" className="mt-1 text-body-sm text-danger">
            {error}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => decide('approve')}
            className={buttonClass('primary', 'sm')}
          >
            Approve
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => decide('reject')}
            className={buttonClass('secondary', 'sm')}
          >
            Turn down
          </button>
        </div>
      </div>
    </li>
  );
}
