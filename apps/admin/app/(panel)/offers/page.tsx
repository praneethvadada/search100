import type { Metadata } from 'next';
import { PlusIcon } from '@/components/icons';
import { Badge, buttonClass, EmptyState, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Offers' };

interface Offer {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  discount: string;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
}

export default async function OffersPage() {
  let offers: Offer[] = [];
  try {
    offers = await api<Offer[]>('/admin/offers');
  } catch {}

  return (
    <>
      <PageHeader
        title="Special Offers"
        description="Discounts and promotions from institutions, shown on the home page."
        actions={
          <button className={buttonClass('primary')}>
            <PlusIcon width={16} height={16} />
            Add offer
          </button>
        }
      />

      {offers.length === 0 ? (
        <EmptyState title="No offers yet.">
          Add special offers and discounts from institutions to attract students.
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {offers.map((offer) => (
            <div key={offer.id} className="rounded-lg border-2 border-dashed border-line p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-ink">{offer.title}</h3>
                <Badge tone={offer.isActive ? 'success' : 'neutral'}>{offer.isActive ? 'Active' : 'Inactive'}</Badge>
              </div>
              <p className="mt-2 text-[28px] font-extrabold tracking-tight text-accent-ink">{offer.discount}</p>
              {offer.description && <p className="mt-1 text-body-sm text-ink-muted line-clamp-2">{offer.description}</p>}
              {offer.endsAt && (
                <p className="mt-2 text-caption text-ink-subtle">Ends: {new Date(offer.endsAt).toLocaleDateString()}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 rounded-lg border border-dashed border-line p-6">
        <h3 className="text-heading-3 text-ink">Offer fields</h3>
        <ul className="mt-3 grid gap-1.5 text-body-sm text-ink-muted sm:grid-cols-2">
          <li><strong className="text-ink">Title</strong> &mdash; offer category (e.g. &ldquo;Technical Training&rdquo;)</li>
          <li><strong className="text-ink">Slug</strong> &mdash; URL-safe identifier</li>
          <li><strong className="text-ink">Discount</strong> &mdash; offer value shown large (e.g. &ldquo;20% off&rdquo;, &ldquo;&#8377;2,000 off&rdquo;)</li>
          <li><strong className="text-ink">Description</strong> &mdash; details about the offer</li>
          <li><strong className="text-ink">Institution</strong> &mdash; optionally link to a specific institution</li>
          <li><strong className="text-ink">Image</strong> &mdash; offer illustration (400&times;300px)</li>
          <li><strong className="text-ink">CTA URL</strong> &mdash; link to claim or learn more</li>
          <li><strong className="text-ink">Start/End dates</strong> &mdash; validity window</li>
          <li><strong className="text-ink">Active</strong> &mdash; toggle on/off</li>
        </ul>
      </div>
    </>
  );
}
