import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeftIcon, ExternalIcon } from '@/components/icons';
import { ListingEditor } from '@/components/listing-editor';
import { MediaManager } from '@/components/media-manager';
import { Badge, buttonClass, Notice, PageHeader } from '@/components/ui';
import { getListing, getOptions } from '@/lib/api';
import { config } from '@/lib/config';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string }> };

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
  const [{ sent }, options, listing] = await Promise.all([
    searchParams,
    getOptions(),
    getListing(id),
  ]);

  const category = options.categories.find((c) => c.id === listing.primaryCategoryId);
  const area = options.cities.flatMap((c) => c.areas).find((a) => a.id === listing.areaId);
  const live = listing.publicationStatus === 'PUBLISHED';
  const publicUrl = listing.publicPath ? `${config.publicSiteUrl}${listing.publicPath}` : null;

  return (
    <>
      <PageHeader
        title={listing.name}
        description={[category?.singular, area?.name].filter(Boolean).join(' in ')}
        actions={
          live &&
          publicUrl && (
            <a href={publicUrl} target="_blank" rel="noopener" className={buttonClass('secondary')}>
              <ExternalIcon width={16} height={16} />
              View on site
            </a>
          )
        }
      >
        <Link
          href="/"
          className="mb-2 inline-flex items-center gap-1 text-label text-ink-muted hover:text-ink"
        >
          <ArrowLeftIcon width={14} height={14} />
          Your listings
        </Link>
        <div className="mb-1 flex flex-wrap gap-1.5">
          {live ? (
            <Badge tone="success">On the site</Badge>
          ) : listing.canEditBasics ? (
            <Badge tone="info">Our team is checking it</Badge>
          ) : (
            <Badge>Not on the site</Badge>
          )}
          {listing.verificationStatus === 'VERIFIED' && <Badge tone="brand">Verified</Badge>}
        </div>
      </PageHeader>

      <div className="space-y-4">
        {sent && (
          <Notice tone="success" title="Sent to our team">
            Add a cover photo, fees and opening hours now, so families see the whole picture. Our
            team calls the number you gave before putting it on the site.
          </Notice>
        )}
        {!live && !listing.canEditBasics && (
          <Notice tone="warning" title="This listing is not on the site at the moment">
            You can still update it. Contact our team to find out why it was taken off.
          </Notice>
        )}
        {live && (
          <p className="text-body-sm text-ink-muted">
            Changes you save here show on your public page within a few seconds.
          </p>
        )}
      </div>

      <div className="mt-4 space-y-6">
        <MediaManager institutionId={listing.id} initial={listing.media} canManage />
        <ListingEditor listing={listing} options={options} />
      </div>
    </>
  );
}
