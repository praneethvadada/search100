import type { Metadata } from 'next';
import { PlusIcon } from '@/components/icons';
import { Badge, buttonClass, EmptyState, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Banners' };

interface Banner {
  id: number;
  title: string;
  subtitle: string | null;
  description: string | null;
  ctaText: string | null;
  ctaUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
}

export default async function BannersPage() {
  let banners: Banner[] = [];
  try {
    banners = await api<Banner[]>('/admin/banners');
  } catch {}

  return (
    <>
      <PageHeader
        title="Banners"
        description="Home page carousel slides. Drag to reorder; newest visitors see the first active slide."
        actions={
          <button className={buttonClass('primary')}>
            <PlusIcon width={16} height={16} />
            Add banner
          </button>
        }
      />

      {banners.length === 0 ? (
        <EmptyState title="No banners yet.">
          Add a banner to show a promotional slide on the home page carousel.
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {banners.map((b) => (
            <div key={b.id} className="flex items-center gap-4 rounded-lg border border-line bg-bg p-4">
              <div className="flex h-20 w-36 items-center justify-center rounded-md bg-bg-subtle text-caption text-ink-subtle">
                Banner image
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{b.title}</p>
                {b.subtitle && <p className="text-body-sm text-ink-muted">{b.subtitle}</p>}
                {b.ctaText && <p className="text-caption text-ink-subtle">CTA: {b.ctaText}</p>}
              </div>
              <Badge tone={b.isActive ? 'success' : 'neutral'}>{b.isActive ? 'Active' : 'Inactive'}</Badge>
              <span className="text-caption text-ink-subtle">#{b.sortOrder}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 rounded-lg border border-dashed border-line p-6">
        <h3 className="text-heading-3 text-ink">Banner fields</h3>
        <p className="mt-2 text-body-sm text-ink-muted">Each banner has these admin-editable fields:</p>
        <ul className="mt-3 grid gap-1.5 text-body-sm text-ink-muted sm:grid-cols-2">
          <li><strong className="text-ink">Title</strong> &mdash; main headline on the slide</li>
          <li><strong className="text-ink">Subtitle</strong> &mdash; small label above title (e.g. &ldquo;Admissions 2027&rdquo;)</li>
          <li><strong className="text-ink">Description</strong> &mdash; paragraph text below the title</li>
          <li><strong className="text-ink">CTA text</strong> &mdash; button label (e.g. &ldquo;Explore Now&rdquo;)</li>
          <li><strong className="text-ink">CTA URL</strong> &mdash; where the button links to</li>
          <li><strong className="text-ink">Image</strong> &mdash; full-width background image (1320&times;520px)</li>
          <li><strong className="text-ink">Sort order</strong> &mdash; position in carousel (lower = first)</li>
          <li><strong className="text-ink">Active</strong> &mdash; toggle on/off without deleting</li>
          <li><strong className="text-ink">Start/End dates</strong> &mdash; optional scheduling window</li>
        </ul>
      </div>
    </>
  );
}
