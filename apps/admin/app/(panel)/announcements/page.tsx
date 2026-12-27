import type { Metadata } from 'next';
import { PlusIcon } from '@/components/icons';
import { Badge, buttonClass, EmptyState, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Announcements' };

interface Announcement {
  id: number;
  title: string;
  slug: string;
  body: string | null;
  tag: string;
  sourceUrl: string | null;
  isActive: boolean;
  publishAt: string;
  expiresAt: string | null;
}

const TAG_TONE: Record<string, 'warning' | 'info' | 'success' | 'neutral'> = {
  EXAMS: 'warning',
  ADMISSIONS: 'info',
  SCHOLARSHIPS: 'success',
  RESULTS: 'info',
  DEADLINE: 'warning',
  NEW: 'success',
  GENERAL: 'neutral',
};

export default async function AnnouncementsPage() {
  let announcements: Announcement[] = [];
  try {
    announcements = await api<Announcement[]>('/admin/announcements');
  } catch {}

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Education announcements: exam dates, admissions, scholarships, results."
        actions={
          <button className={buttonClass('primary')}>
            <PlusIcon width={16} height={16} />
            Add announcement
          </button>
        }
      />

      {announcements.length === 0 ? (
        <EmptyState title="No announcements yet.">
          Add announcements for exam notifications, scholarship deadlines and admission dates.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-bg">
          <table className="w-full min-w-[640px] text-left text-body-sm">
            <thead className="border-b border-line bg-bg-subtle text-label text-ink-muted">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Title</th>
                <th className="px-4 py-2.5 font-semibold">Tag</th>
                <th className="px-4 py-2.5 font-semibold">Published</th>
                <th className="px-4 py-2.5 font-semibold">Expires</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {announcements.map((ann) => (
                <tr key={ann.id} className="hover:bg-bg-subtle">
                  <td className="px-4 py-2.5 font-semibold text-ink">{ann.title}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={TAG_TONE[ann.tag] ?? 'neutral'}>{ann.tag.replace('_', ' ')}</Badge>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-ink-muted">{new Date(ann.publishAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-ink-muted">{ann.expiresAt ? new Date(ann.expiresAt).toLocaleDateString() : '\u2014'}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={ann.isActive ? 'success' : 'neutral'}>{ann.isActive ? 'Active' : 'Inactive'}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-8 rounded-lg border border-dashed border-line p-6">
        <h3 className="text-heading-3 text-ink">Announcement fields</h3>
        <ul className="mt-3 grid gap-1.5 text-body-sm text-ink-muted sm:grid-cols-2">
          <li><strong className="text-ink">Title</strong> &mdash; headline shown on home page</li>
          <li><strong className="text-ink">Slug</strong> &mdash; URL-safe identifier</li>
          <li><strong className="text-ink">Body</strong> &mdash; full announcement text</li>
          <li><strong className="text-ink">Tag</strong> &mdash; Exams, Admissions, Scholarships, Results, Deadline, New, General</li>
          <li><strong className="text-ink">Source URL</strong> &mdash; link to official source</li>
          <li><strong className="text-ink">Publish date</strong> &mdash; when it appears on the site</li>
          <li><strong className="text-ink">Expiry date</strong> &mdash; auto-hide after this date</li>
          <li><strong className="text-ink">Active</strong> &mdash; toggle on/off</li>
        </ul>
      </div>
    </>
  );
}
