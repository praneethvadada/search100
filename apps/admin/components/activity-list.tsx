import type { AdminActivity } from '@search100/contracts';
import Link from 'next/link';
import { describeActivity, formatDateTime, timeAgo } from '@/lib/format';

export function ActivityList({ entries, showListing = true }: { entries: AdminActivity[]; showListing?: boolean }) {
  return (
    <ol className="divide-y divide-line">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <p className="min-w-0 text-body-sm text-ink">
            <span className="font-semibold">{entry.actor ?? 'System'}</span> {describeActivity(entry)}
            {showListing && entry.listing && (
              <>
                {' · '}
                <Link href={`/listings/${entry.listing.id}`} className="text-brand hover:underline">
                  {entry.listing.name}
                </Link>
              </>
            )}
          </p>
          <time dateTime={entry.at} title={formatDateTime(entry.at)} className="shrink-0 text-caption text-ink-subtle">
            {timeAgo(entry.at)}
          </time>
        </li>
      ))}
    </ol>
  );
}
