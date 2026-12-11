import type { Metadata } from 'next';
import Link from 'next/link';
import { NewListingForm } from '@/components/new-listing-form';
import { PageHeader } from '@/components/ui';
import { getOptions } from '@/lib/api';

export const metadata: Metadata = { title: 'Add a new listing' };

export default async function NewListingPage() {
  const options = await getOptions();
  return (
    <>
      <PageHeader
        title="Add a new listing"
        description="Start with the essentials. After sending it in you can add photos, fees, hours and more. Our team checks it and puts it on the site."
      />
      <p className="-mt-2 mb-6 text-body-sm text-ink-muted">
        Already on the site?{' '}
        <Link href="/claim" className="font-semibold text-brand hover:underline">
          Find your listing
        </Link>{' '}
        instead, so it is not listed twice.
      </p>
      <NewListingForm options={options} />
    </>
  );
}
