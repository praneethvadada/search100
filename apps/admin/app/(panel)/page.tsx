import type { AdminOverview } from '@search100/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ActivityList } from '@/components/activity-list';
import { PlusIcon } from '@/components/icons';
import { buttonClass, Card, EmptyState, Notice, PageHeader } from '@/components/ui';
import { api, can, getMe } from '@/lib/api';
import { formatCount } from '@/lib/format';

export const metadata: Metadata = { title: 'Overview' };

export default async function OverviewPage() {
  const [me, overview] = await Promise.all([getMe(), api<AdminOverview>('/admin/overview')]);
  const { counts, queue, requests } = overview;
  const waiting = requests.claims + requests.submissions;

  return (
    <>
      <PageHeader
        title={`Hello, ${me.name.split(' ')[0]}`}
        description="What is on the site, and what needs attention."
        actions={
          can(me, 'institutions.create') && (
            <Link href="/listings/new" className={buttonClass('primary')}>
              <PlusIcon width={16} height={16} />
              Add a listing
            </Link>
          )
        }
      />

      {waiting > 0 && can(me, 'claims.review') && (
        <Link
          href="/requests"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent bg-accent-soft px-4 py-3 hover:border-accent-ink"
        >
          <span className="text-body-sm text-ink">
            <span className="font-semibold">Owners are waiting for you.</span>{' '}
            {[
              requests.claims && formatCount(requests.claims, 'request') + ' to manage a listing',
              requests.submissions && formatCount(requests.submissions, 'new listing') + ' sent in',
            ]
              .filter(Boolean)
              .join(', ')}
            .
          </span>
          <span className="text-label font-semibold text-accent-ink">Review requests →</span>
        </Link>
      )}

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Published" value={counts.published} href="/listings?status=PUBLISHED" />
        <Stat label="Drafts" value={counts.draft} href="/listings?status=DRAFT" />
        <Stat label="Taken off the site" value={counts.unpublished} href="/listings?status=UNPUBLISHED" />
        <Stat label="Verified" value={counts.verified} href="/listings?verification=VERIFIED" />
        <Stat label="Due a re-check" value={counts.stale} hint="Published, not checked for 6 months" warn={counts.stale > 0} />
        <Stat label="Without photos" value={counts.withoutPhotos} hint="Published with no cover or gallery photo" warn={counts.withoutPhotos > 0} />
      </ul>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card title="Recent changes" id="recent">
          {overview.recent.length ? <ActivityList entries={overview.recent} /> : <EmptyState title="Nothing has changed yet." />}
        </Card>
        <Card title="Site updates" id="queue" description="Changes reach the public site within seconds.">
          {queue.failing > 0 ? (
            <Notice tone="danger" title={`${formatCount(queue.failing, 'update')} keep failing`}>
              They are retried automatically. If this stays, check the worker logs.
            </Notice>
          ) : queue.pending > 0 ? (
            <Notice tone="info" title={`${formatCount(queue.pending, 'update')} on the way`}>
              {queue.oldestPendingSeconds !== null && queue.oldestPendingSeconds > 60
                ? `The oldest has waited ${Math.round(queue.oldestPendingSeconds / 60)} min. Is the worker running?`
                : 'Pages are being refreshed now.'}
            </Notice>
          ) : (
            <Notice tone="success" title="All changes are live" />
          )}
          <p className="mt-4 text-body-sm text-ink-muted">
            {formatCount(counts.total, 'listing')} in total. Archived listings are not counted.
          </p>
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, hint, href, warn }: { label: string; value: number; hint?: string; href?: string; warn?: boolean }) {
  const body = (
    <>
      <span className="block text-label text-ink-muted">{label}</span>
      <span className={`mt-1 block text-stat ${warn ? 'text-warning' : 'text-ink'}`}>{value.toLocaleString('en-IN')}</span>
      {hint && <span className="mt-1 block text-caption text-ink-subtle">{hint}</span>}
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="block h-full rounded-lg border border-line bg-bg px-4 py-3 transition-colors hover:border-line-strong">
          {body}
        </Link>
      ) : (
        <div className="h-full rounded-lg border border-line bg-bg px-4 py-3">{body}</div>
      )}
    </li>
  );
}
