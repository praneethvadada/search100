import type { AdminClaim, AdminRequests } from '@search100/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ClaimReview } from '@/components/claim-review';
import { Badge, Card, EmptyState, Notice, PageHeader } from '@/components/ui';
import { api, can, getMe } from '@/lib/api';
import { config } from '@/lib/config';
import { formatDateTime, timeAgo } from '@/lib/format';

export const metadata: Metadata = { title: 'Requests' };

export default async function RequestsPage() {
  const me = await getMe();
  if (!can(me, 'claims.review')) {
    return <Notice tone="warning" title="Your role cannot review owner requests" />;
  }
  const [requests, decided] = await Promise.all([
    api<AdminRequests>('/admin/requests'),
    api<AdminClaim[]>('/admin/claims/decided'),
  ]);

  return (
    <>
      <PageHeader
        title="Requests"
        description="Institution owners asking to manage a listing, and new listings they sent in from the owner site."
      />

      <div className="space-y-6">
        <Card
          title={`Asking to manage a listing (${requests.claims.length})`}
          id="claims"
          description="Call the number on the listing, not the one the person gave, and ask the office whether this person runs it."
        >
          {requests.claims.length ? (
            <ul className="divide-y divide-line">
              {requests.claims.map((claim) => (
                <ClaimReview key={claim.id} claim={claim} publicSiteUrl={config.publicSiteUrl} />
              ))}
            </ul>
          ) : (
            <EmptyState title="No one is waiting." />
          )}
        </Card>

        <Card
          title={`New listings from owners (${requests.submissions.length})`}
          id="submissions"
          description="Check the details and photos, call the number, then publish. The owner who sent it in already manages it."
        >
          {requests.submissions.length ? (
            <ul className="divide-y divide-line">
              {requests.submissions.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/listings/${row.id}`}
                      className="font-semibold text-ink hover:text-brand hover:underline"
                    >
                      {row.name}
                    </Link>
                    <p className="text-body-sm text-ink-muted">
                      {row.category} in {row.area}
                    </p>
                  </div>
                  {row.submittedAt && (
                    <span
                      className="text-body-sm text-ink-muted"
                      title={formatDateTime(row.submittedAt)}
                    >
                      Sent in {timeAgo(row.submittedAt)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No new listings are waiting." />
          )}
        </Card>

        {decided.length > 0 && (
          <Card title="Recently decided" id="decided">
            <ul className="divide-y divide-line text-body-sm">
              {decided.map((claim) => (
                <li
                  key={claim.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="min-w-0">
                    <span className="font-semibold text-ink">{claim.claimant.name}</span>
                    <span className="text-ink-muted"> for </span>
                    <Link
                      href={`/listings/${claim.listing.id}`}
                      className="text-ink hover:text-brand hover:underline"
                    >
                      {claim.listing.name}
                    </Link>
                    {claim.reviewNote && (
                      <span className="block text-ink-muted">“{claim.reviewNote}”</span>
                    )}
                  </span>
                  <span className="flex items-center gap-2 text-ink-muted">
                    {claim.status === 'APPROVED' ? (
                      <Badge tone="success">Approved</Badge>
                    ) : (
                      <Badge>Turned down</Badge>
                    )}
                    {claim.reviewer && <span>by {claim.reviewer}</span>}
                    {claim.reviewedAt && (
                      <span title={formatDateTime(claim.reviewedAt)}>
                        {timeAgo(claim.reviewedAt)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
