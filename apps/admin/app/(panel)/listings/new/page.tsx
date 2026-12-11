import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeftIcon } from '@/components/icons';
import { ListingEditor } from '@/components/listing-editor';
import { Notice, PageHeader } from '@/components/ui';
import { can, getMe, getOptions } from '@/lib/api';

export const metadata: Metadata = { title: 'New listing' };

export default async function NewListingPage() {
  const me = await getMe();
  if (!can(me, 'institutions.create')) {
    return <Notice tone="warning" title="You cannot add listings">Ask an administrator if you need to.</Notice>;
  }
  const options = await getOptions();
  return (
    <>
      <PageHeader title="New listing" description="Starts as a draft. Add photos after creating it, then publish when it is complete.">
        <Link href="/listings" className="mb-2 inline-flex items-center gap-1 text-label text-ink-muted hover:text-ink">
          <ArrowLeftIcon width={14} height={14} />
          Listings
        </Link>
      </PageHeader>
      <ListingEditor listing={null} options={options} canEdit />
    </>
  );
}
