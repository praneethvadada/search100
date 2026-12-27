import type { Metadata } from 'next';
import { Badge, EmptyState, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Enquiries' };

interface Enquiry {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  category: string | null;
  message: string | null;
  status: string;
  note: string | null;
  createdAt: string;
}

interface Stats {
  total: number;
  new: number;
  contacted: number;
  resolved: number;
}

const STATUS_TONE: Record<string, 'warning' | 'info' | 'success' | 'neutral'> = {
  NEW: 'warning',
  CONTACTED: 'info',
  RESOLVED: 'success',
  SPAM: 'neutral',
};

export default async function EnquiriesPage() {
  let enquiries: Enquiry[] = [];
  let stats: Stats = { total: 0, new: 0, contacted: 0, resolved: 0 };
  try {
    [enquiries, stats] = await Promise.all([
      api<Enquiry[]>('/admin/enquiries'),
      api<Stats>('/admin/enquiries/stats'),
    ]);
  } catch {}

  return (
    <>
      <PageHeader
        title="Enquiries"
        description="Form submissions from the home page general enquiry form."
      />

      {/* Stats cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total" value={stats.total} />
        <StatCard label="New" value={stats.new} tone="warning" />
        <StatCard label="Contacted" value={stats.contacted} tone="info" />
        <StatCard label="Resolved" value={stats.resolved} tone="success" />
      </div>

      {enquiries.length === 0 ? (
        <EmptyState title="No enquiries yet.">
          Enquiries will appear here when visitors submit the contact form on the home page.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-bg">
          <table className="w-full min-w-[700px] text-left text-body-sm">
            <thead className="border-b border-line bg-bg-subtle text-label text-ink-muted">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Name</th>
                <th className="px-4 py-2.5 font-semibold">Email</th>
                <th className="px-4 py-2.5 font-semibold">Phone</th>
                <th className="px-4 py-2.5 font-semibold">Category</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {enquiries.map((enq) => (
                <tr key={enq.id} className="hover:bg-bg-subtle">
                  <td className="px-4 py-2.5 font-semibold text-ink">{enq.name}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{enq.email}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{enq.phone ?? '\u2014'}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{enq.category ?? '\u2014'}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={STATUS_TONE[enq.status] ?? 'neutral'}>{enq.status}</Badge>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-ink-muted">{new Date(enq.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-8 rounded-lg border border-dashed border-line p-6">
        <h3 className="text-heading-3 text-ink">Enquiry workflow</h3>
        <ul className="mt-3 grid gap-1.5 text-body-sm text-ink-muted">
          <li><strong className="text-ink">NEW</strong> &mdash; just submitted, needs attention</li>
          <li><strong className="text-ink">CONTACTED</strong> &mdash; admin has reached out to the person</li>
          <li><strong className="text-ink">RESOLVED</strong> &mdash; enquiry handled, no more action needed</li>
          <li><strong className="text-ink">SPAM</strong> &mdash; marked as spam, hidden from active list</li>
        </ul>
        <h3 className="mt-6 text-heading-3 text-ink">Collected fields</h3>
        <ul className="mt-3 grid gap-1.5 text-body-sm text-ink-muted sm:grid-cols-2">
          <li><strong className="text-ink">Name</strong> &mdash; required</li>
          <li><strong className="text-ink">Email</strong> &mdash; required</li>
          <li><strong className="text-ink">Phone</strong> &mdash; optional</li>
          <li><strong className="text-ink">Category</strong> &mdash; what they are looking for</li>
          <li><strong className="text-ink">Message</strong> &mdash; free-text details</li>
          <li><strong className="text-ink">IP address</strong> &mdash; captured automatically for spam filtering</li>
        </ul>
      </div>
    </>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone?: 'warning' | 'info' | 'success' }) {
  const bg = tone === 'warning' ? 'bg-amber-50' : tone === 'info' ? 'bg-blue-50' : tone === 'success' ? 'bg-emerald-50' : 'bg-bg-subtle';
  return (
    <div className={`rounded-lg border border-line p-4 ${bg}`}>
      <p className="text-caption text-ink-muted">{label}</p>
      <p className="mt-1 text-[28px] font-extrabold tracking-tight text-ink">{value}</p>
    </div>
  );
}
