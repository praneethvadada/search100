import type { OwnerClaim, OwnerListingRow } from '@search100/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { WithdrawButton } from '@/components/withdraw-button';
import { BuildingIcon, ExternalIcon, PlusIcon, SearchIcon } from '@/components/icons';
import { Badge, buttonClass, Card, Notice, PageHeader } from '@/components/ui';
import { getOverview } from '@/lib/api';
import { config } from '@/lib/config';
import { formatDateTime, timeAgo } from '@/lib/format';

export const metadata: Metadata = { title: 'Your listings' };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const [{ welcome }, overview] = await Promise.all([searchParams, getOverview()]);
  const { account, listings, claims } = overview;
  const waiting = claims.filter((c) => c.status === 'PENDING');
  const turnedDown = claims.filter((c) => c.status === 'REJECTED');
  const empty = listings.length === 0 && claims.length === 0;

  return (
    <>
      <PageHeader
        title={`Hello, ${account.name.split(' ')[0]}`}
        description={account.businessName}
        actions={
          !empty && (
            <div className="flex flex-wrap gap-2">
              <Link href="/claim" className={buttonClass('secondary')}>
                <SearchIcon width={16} height={16} />
                Find your listing
              </Link>
              <Link href="/listings/new" className={buttonClass('primary')}>
                <PlusIcon width={16} height={16} />
                Add a new listing
              </Link>
            </div>
          )
        }
      />

      {welcome && (
        <div className="mb-6">
          <Notice tone="success" title="Your account is ready">
            Next, find your institution on the site, or add it if it is not listed yet.
          </Notice>
        </div>
      )}

      {empty ? (
        <div className="grid gap-4 md:grid-cols-2">
          <StartCard
            href="/claim"
            icon={<SearchIcon width={22} height={22} />}
            title="Is your institution already on the site?"
            text="Search for it by name and ask to manage it. We call the number on the listing to check."
            action="Find your listing"
          />
          <StartCard
            href="/listings/new"
            icon={<PlusIcon width={22} height={22} />}
            title="Not listed yet?"
            text="Add it with its address and phone number. Our team checks it and puts it on the site."
            action="Add a new listing"
          />
        </div>
      ) : (
        <div className="space-y-6">
          {(waiting.length > 0 || turnedDown.length > 0) && (
            <Card
              title="Your requests"
              id="requests"
              description="Our team calls the number on the listing to check that you run it."
            >
              <ul className="divide-y divide-line">
                {[...waiting, ...turnedDown].map((claim) => (
                  <ClaimRow key={claim.id} claim={claim} />
                ))}
              </ul>
            </Card>
          )}

          <Card title="Your listings" id="listings">
            {listings.length ? (
              <ul className="divide-y divide-line">
                {listings.map((listing) => (
                  <ListingRow key={listing.id} listing={listing} />
                ))}
              </ul>
            ) : (
              <p className="text-body-sm text-ink-muted">
                Once our team approves a request, the listing shows here and you can edit it.
              </p>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

function StartCard({
  href,
  icon,
  title,
  text,
  action,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  text: string;
  action: string;
}) {
  return (
    <Link
      href={href}
      className="group block rounded-lg border border-line bg-bg p-5 transition-colors hover:border-brand"
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand">
        {icon}
      </span>
      <h2 className="mt-4 text-heading-3 text-ink">{title}</h2>
      <p className="mt-1 text-body-sm text-ink-muted">{text}</p>
      <span className="mt-4 inline-block text-label font-semibold text-brand group-hover:underline">
        {action} →
      </span>
    </Link>
  );
}

function ListingRow({ listing }: { listing: OwnerListingRow }) {
  const live = listing.publicationStatus === 'PUBLISHED';
  const checking = !live && listing.submittedAt !== null;
  return (
    <li className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
      <div className="size-16 shrink-0 overflow-hidden rounded-md bg-bg-muted">
        {listing.thumbnailUrl ? (
          <img
            src={listing.thumbnailUrl}
            alt=""
            width={64}
            height={64}
            className="size-full object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-ink-subtle">
            <BuildingIcon width={24} height={24} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <Link
          href={`/listings/${listing.id}`}
          className="font-semibold text-ink hover:text-brand hover:underline"
        >
          {listing.name}
        </Link>
        <p className="text-body-sm text-ink-muted">
          {listing.category} in {listing.area}
          {listing.role === 'MANAGER' && ' · You are a manager'}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-caption text-ink-subtle">
          {live ? (
            <Badge tone="success">On the site</Badge>
          ) : checking ? (
            <Badge tone="info">Our team is checking it</Badge>
          ) : (
            <Badge>Not on the site</Badge>
          )}
          {listing.verificationStatus === 'VERIFIED' && <Badge tone="brand">Verified</Badge>}
          <span title={formatDateTime(listing.updatedAt)}>
            Updated {timeAgo(listing.updatedAt)}
          </span>
        </p>
      </div>
      <div className="flex gap-2">
        {listing.publicPath && (
          <a
            href={`${config.publicSiteUrl}${listing.publicPath}`}
            target="_blank"
            rel="noopener"
            className={buttonClass('ghost', 'sm')}
          >
            <ExternalIcon width={15} height={15} />
            View on site
          </a>
        )}
        <Link href={`/listings/${listing.id}`} className={buttonClass('secondary', 'sm')}>
          Edit
        </Link>
      </div>
    </li>
  );
}

function ClaimRow({ claim }: { claim: OwnerClaim }) {
  const turnedDown = claim.status === 'REJECTED';
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="font-semibold text-ink">{claim.listing.name}</p>
        <p className="text-body-sm text-ink-muted">
          {claim.listing.category} in {claim.listing.area} · asked {timeAgo(claim.createdAt)}
        </p>
        {turnedDown && claim.reviewNote && (
          <p className="mt-1 text-body-sm text-ink">
            <span className="font-semibold">Our team said:</span> {claim.reviewNote}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {turnedDown ? (
          <Badge tone="danger">Not approved</Badge>
        ) : (
          <Badge tone="info">Waiting for a call</Badge>
        )}
        <WithdrawButton claimId={claim.id} label={turnedDown ? 'Dismiss' : 'Cancel request'} />
      </div>
    </li>
  );
}
