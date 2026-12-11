import type { Metadata } from 'next';
import { ClaimFinder } from '@/components/claim-finder';
import { PageHeader } from '@/components/ui';
import { config } from '@/lib/config';

export const metadata: Metadata = { title: 'Find your listing' };

export default async function ClaimPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  // Set by the "Update this listing" link on a listing's public page.
  const initialQuery = typeof q === 'string' ? q.trim().slice(0, 100) : '';
  return (
    <>
      <PageHeader
        title="Find your listing"
        description="Search for your institution by name. Ask to manage it, and our team calls the phone number on the listing to check that you run it."
      />
      <ClaimFinder publicSiteUrl={config.publicSiteUrl} initialQuery={initialQuery} />
    </>
  );
}
