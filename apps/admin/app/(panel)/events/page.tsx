import type { Metadata } from 'next';
import { PlusIcon } from '@/components/icons';
import { Badge, buttonClass, EmptyState, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Events' };

interface Event {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  category: string;
  venue: string | null;
  startsAt: string;
  endsAt: string | null;
  isActive: boolean;
  isFeatured: boolean;
  createdAt: string;
}

const CATEGORY_LABEL: Record<string, string> = {
  HACKATHON: 'Hackathon',
  COMPETITION: 'Competition',
  EXHIBITION: 'Exhibition',
  COLLEGE_FEST: 'College Fest',
  WORKSHOP: 'Workshop',
  SEMINAR: 'Seminar',
  OTHER: 'Other',
};

export default async function EventsPage() {
  let events: Event[] = [];
  try {
    events = await api<Event[]>('/admin/events');
  } catch {}

  return (
    <>
      <PageHeader
        title="Events"
        description="Hackathons, competitions, exhibitions and college fests shown on the home page."
        actions={
          <button className={buttonClass('primary')}>
            <PlusIcon width={16} height={16} />
            Add event
          </button>
        }
      />

      {events.length === 0 ? (
        <EmptyState title="No events yet.">
          Add events to show upcoming hackathons, fests and competitions on the home page.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-bg">
          <table className="w-full min-w-[700px] text-left text-body-sm">
            <thead className="border-b border-line bg-bg-subtle text-label text-ink-muted">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Title</th>
                <th className="px-4 py-2.5 font-semibold">Category</th>
                <th className="px-4 py-2.5 font-semibold">Date</th>
                <th className="px-4 py-2.5 font-semibold">Venue</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-bg-subtle">
                  <td className="px-4 py-2.5 font-semibold text-ink">{ev.title}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{CATEGORY_LABEL[ev.category] ?? ev.category}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-ink-muted">{new Date(ev.startsAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{ev.venue ?? '\u2014'}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={ev.isActive ? 'success' : 'neutral'}>{ev.isActive ? 'Active' : 'Inactive'}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-8 rounded-lg border border-dashed border-line p-6">
        <h3 className="text-heading-3 text-ink">Event fields</h3>
        <ul className="mt-3 grid gap-1.5 text-body-sm text-ink-muted sm:grid-cols-2">
          <li><strong className="text-ink">Title</strong> &mdash; event name</li>
          <li><strong className="text-ink">Slug</strong> &mdash; URL-safe identifier</li>
          <li><strong className="text-ink">Category</strong> &mdash; Hackathon, Competition, Exhibition, College Fest, Workshop, Seminar</li>
          <li><strong className="text-ink">Description</strong> &mdash; full event details</li>
          <li><strong className="text-ink">Venue</strong> &mdash; where the event takes place</li>
          <li><strong className="text-ink">City</strong> &mdash; linked to city for filtering</li>
          <li><strong className="text-ink">Image</strong> &mdash; event cover photo (600&times;400px)</li>
          <li><strong className="text-ink">CTA URL</strong> &mdash; registration or details link</li>
          <li><strong className="text-ink">Start/End date</strong> &mdash; when it happens</li>
          <li><strong className="text-ink">Featured</strong> &mdash; show prominently on home page</li>
        </ul>
      </div>
    </>
  );
}
