import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActivityList } from '@/components/activity-list';
import { ArrowLeftIcon } from '@/components/icons';
import { ListingActions } from '@/components/listing-actions';
import { ListingEditor } from '@/components/listing-editor';
import { MediaManager } from '@/components/media-manager';
import { Card, Notice, PageHeader, PublicationBadge, VerificationBadge } from '@/components/ui';
import { can, getListing, getMe, getOptions } from '@/lib/api';
import { config } from '@/lib/config';
import { formatDateTime, formatPhone } from '@/lib/format';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

function listingId(raw: string): number {
  const id = Number(raw);
  if (!/^[1-9]\d{0,9}$/.test(raw) || !Number.isSafeInteger(id)) notFound();
  return id;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await getListing(listingId((await params).id));
  return { title: listing.name };
}

export default async function ListingPage({ params, searchParams }: Props) {
  const id = listingId((await params).id);
  const [{ created }, me, options, listing] = await Promise.all([
    searchParams,
    getMe(),
    getOptions(),
    getListing(id),
  ]);

  const category = options.categories.find((c) => c.id === listing.primaryCategoryId);
  const area = options.cities.flatMap((c) => c.areas).find((a) => a.id === listing.areaId);
  const archived = listing.publicationStatus === 'ARCHIVED';
  const canEdit = can(me, 'institutions.update') && !archived;

  return (
    <>
      <PageHeader
        title={listing.name}
        description={[category?.singular, area?.name].filter(Boolean).join(' in ')}
        actions={
          !archived && (
            <ListingActions
              listing={listing}
              publicUrl={listing.publicPath ? `${config.publicSiteUrl}${listing.publicPath}` : null}
              canPublish={can(me, 'institutions.publish')}
              canVerify={can(me, 'institutions.verify')}
            />
          )
        }
      >
        <Link href="/listings" className="mb-2 inline-flex items-center gap-1 text-label text-ink-muted hover:text-ink">
          <ArrowLeftIcon width={14} height={14} />
          Listings
        </Link>
        <div className="mb-1 flex flex-wrap gap-1.5">
          <PublicationBadge status={listing.publicationStatus} />
          <VerificationBadge status={listing.verificationStatus} />
          {listing.isSample && <span className="text-caption text-ink-subtle">Sample data</span>}
        </div>
      </PageHeader>

      <div className="space-y-4">
        {created && (
          <Notice tone="success" title="Draft created">
            Add a cover photo and contact details, then publish it. Nothing shows on the site until then.
          </Notice>
        )}
        {listing.submittedAt && !listing.publishedAt && !archived && (
          <Notice tone="info" title="Sent in by the owner">
            Check the details and photos, and call the number before publishing. The owner can still change the name and address until then.
          </Notice>
        )}
        {archived && <Notice tone="warning" title="This listing is archived">It is not on the site and cannot be edited.</Notice>}
      </div>

      <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          <MediaManager institutionId={listing.id} initial={listing.media} canManage={can(me, 'media.manage') && !archived} />
          <ListingEditor listing={listing} options={options} canEdit={canEdit} />
        </div>
        <aside className="space-y-6 xl:sticky xl:top-8 xl:self-start">
          <Card title="Record" id="record">
            <dl className="space-y-2 text-body-sm">
              <Row label="Published">{listing.publishedAt ? formatDateTime(listing.publishedAt) : 'Never'}</Row>
              <Row label="Verified">{listing.verifiedAt ? formatDateTime(listing.verifiedAt) : 'No'}</Row>
              <Row label="Last checked">{listing.lastCheckedAt ? formatDateTime(listing.lastCheckedAt) : 'Never'}</Row>
              <Row label="Created">{formatDateTime(listing.createdAt)}</Row>
              <Row label="Last edited">{formatDateTime(listing.updatedAt)}</Row>
              <Row label="Reference">
                <span className="font-mono text-caption">{listing.publicId}</span>
              </Row>
            </dl>
          </Card>
          <Card title="Owners" id="owners" description="Accounts that can edit this listing from the owner site.">
            {listing.owners.length ? (
              <ul className="space-y-3 text-body-sm">
                {listing.owners.map((owner) => (
                  <li key={owner.userId}>
                    <p className="font-semibold text-ink">
                      {owner.name}
                      {owner.role === 'MANAGER' && <span className="ml-1.5 text-caption font-normal text-ink-subtle">manager</span>}
                    </p>
                    <p className="text-caption text-ink-muted">
                      {owner.email}
                      {owner.phone && <> · {formatPhone(owner.phone)}</>}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-sm text-ink-muted">No owner manages it yet.</p>
            )}
            {listing.ownerUpdatedAt && (
              <p className="mt-3 text-caption text-ink-subtle">Owner last edited it {formatDateTime(listing.ownerUpdatedAt)}.</p>
            )}
            {listing.owners.length > 0 && can(me, 'owners.manage') && (
              <Link href="/owners" className="mt-2 inline-block text-label text-brand hover:underline">
                Manage owner accounts
              </Link>
            )}
          </Card>
          <Card title="History" id="history">
            {listing.activity.length ? (
              <ActivityList entries={listing.activity} showListing={false} />
            ) : (
              <p className="text-body-sm text-ink-muted">No changes recorded yet.</p>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}
