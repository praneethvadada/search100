'use client';

import type { AdminOwner, CreatedAdminUser } from '@search100/contracts';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { removeOwnerAccess, resetOwnerPassword, setOwnerActive } from '@/lib/actions';
import { formatDateTime, formatPhone, timeAgo } from '@/lib/format';
import { SearchIcon } from './icons';
import { TemporaryPassword } from './team-manager';
import { Badge, buttonClass, EmptyState, Notice, textInputClass } from './ui';

/** Institution owner accounts: who they are, what they manage, and switching them off. */
export function OwnerManager({ owners: initial }: { owners: AdminOwner[] }) {
  const [owners, setOwners] = useState(initial);
  const [query, setQuery] = useState('');
  const [created, setCreated] = useState<(CreatedAdminUser & { reset: boolean }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  useEffect(() => setOwners(initial), [initial]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return owners;
    return owners.filter((o) =>
      [o.name, o.email, o.businessName, o.phone ?? '', ...o.listings.map((l) => l.name)].some((v) =>
        v.toLowerCase().includes(q),
      ),
    );
  }, [owners, query]);

  async function run(
    owner: AdminOwner,
    work: () => Promise<
      { ok: true; data: AdminOwner } | { ok: false; message: string } | undefined
    >,
  ) {
    setError(null);
    setBusyId(owner.id);
    const result = await work();
    setBusyId(null);
    if (!result) return;
    if (result.ok) setOwners((list) => list.map((o) => (o.id === owner.id ? result.data : o)));
    else setError(result.message);
  }

  async function reset(owner: AdminOwner) {
    if (
      !window.confirm(
        `Give ${owner.name} a new temporary password? Their current password stops working and they are signed out.`,
      )
    )
      return;
    setError(null);
    setBusyId(owner.id);
    const result = await resetOwnerPassword(owner.id);
    setBusyId(null);
    if (result?.ok) setCreated({ ...result.data, reset: true });
    else setError(result?.message ?? 'Could not reset the password.');
  }

  if (!owners.length) {
    return (
      <EmptyState title="No owner accounts yet.">
        Owners sign up on the owner site. They appear here once they do.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      {created && <TemporaryPassword created={created} onClose={() => setCreated(null)} />}
      {error && <Notice tone="danger">{error}</Notice>}

      <div className="relative max-w-sm">
        <SearchIcon
          width={16}
          height={16}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-subtle"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name, email, phone or listing"
          aria-label="Find an owner"
          className={`${textInputClass} pl-9`}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-line bg-bg">
        <table className="w-full min-w-[860px] text-left text-body-sm">
          <thead className="border-b border-line bg-bg-subtle text-label text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Owner
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Manages
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Last signed in
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Status
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line align-top">
            {shown.map((owner) => {
              const busy = busyId === owner.id;
              return (
                <tr key={owner.id} className={owner.isActive ? '' : 'bg-bg-subtle text-ink-muted'}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{owner.name}</p>
                    <p className="text-caption text-ink-muted">{owner.businessName}</p>
                    <p className="text-caption text-ink-subtle">
                      {owner.email}
                      {owner.phone && <> · {formatPhone(owner.phone)}</>}
                    </p>
                    <p
                      className="text-caption text-ink-subtle"
                      title={formatDateTime(owner.createdAt)}
                    >
                      Joined {timeAgo(owner.createdAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {owner.listings.length ? (
                      <ul className="space-y-1">
                        {owner.listings.map((l) => (
                          <li key={l.id} className="flex items-center gap-2">
                            <Link
                              href={`/listings/${l.id}`}
                              className="text-ink hover:text-brand hover:underline"
                            >
                              {l.name}
                            </Link>
                            {l.role === 'MANAGER' && (
                              <span className="text-caption text-ink-subtle">manager</span>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Stop ${owner.name} managing ${l.name}? The listing itself stays as it is.`,
                                  )
                                )
                                  void run(owner, () => removeOwnerAccess(owner.id, l.id));
                              }}
                              className="text-caption text-ink-subtle underline hover:text-danger"
                            >
                              Remove<span className="sr-only"> access to {l.name}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-ink-subtle">Nothing yet</span>
                    )}
                    {owner.pendingClaims > 0 && (
                      <Link
                        href="/requests"
                        className="mt-1 block text-caption text-brand hover:underline"
                      >
                        {owner.pendingClaims === 1
                          ? '1 request waiting'
                          : `${owner.pendingClaims} requests waiting`}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {owner.lastLoginAt ? (
                      <span title={formatDateTime(owner.lastLoginAt)}>
                        {timeAgo(owner.lastLoginAt)}
                      </span>
                    ) : (
                      'Never'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {owner.isActive ? (
                      <Badge tone="success">Active</Badge>
                    ) : (
                      <Badge>Switched off</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void reset(owner)}
                        className={buttonClass('ghost', 'sm')}
                      >
                        Reset password
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (
                            !owner.isActive ||
                            window.confirm(
                              `Switch off ${owner.name}'s account? They are signed out straight away. Their listings stay on the site.`,
                            )
                          )
                            void run(owner, () => setOwnerActive(owner.id, !owner.isActive));
                        }}
                        className={buttonClass(owner.isActive ? 'danger' : 'secondary', 'sm')}
                      >
                        {owner.isActive ? 'Switch off' : 'Switch on'}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!shown.length && (
          <p className="px-4 py-6 text-center text-body-sm text-ink-muted">
            No owner matches “{query}”.
          </p>
        )}
      </div>
    </div>
  );
}
