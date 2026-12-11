'use client';

import type { ClaimableListing, OwnerRole } from '@search100/contracts';
import Link from 'next/link';
import { useEffect, useId, useState, useTransition, type FormEvent } from 'react';
import { claimListing, findListings } from '@/lib/actions';
import { ExternalIcon, SearchIcon } from './icons';
import {
  Badge,
  buttonClass,
  Card,
  EmptyState,
  Notice,
  selectClass,
  textareaClass,
  textInputClass,
} from './ui';

export function ClaimFinder({
  publicSiteUrl,
  initialQuery = '',
}: {
  publicSiteUrl: string;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<ClaimableListing[] | null>(null);
  const [searched, setSearched] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ClaimableListing | null>(null);
  const [pending, startTransition] = useTransition();

  function search(event?: FormEvent) {
    event?.preventDefault();
    const q = query.trim();
    if (q.length < 2) return setError('Type at least two letters of the name.');
    setError(null);
    setChosen(null);
    startTransition(async () => {
      const result = await findListings(q);
      if (!result) return;
      if (result.ok) {
        setResults(result.data);
        setSearched(q);
      } else setError(result.message);
    });
  }

  // Arriving from a listing's public page: search for it straight away.
  useEffect(() => {
    if (initialQuery.length >= 2) search();
  }, []);

  return (
    <div className="space-y-6">
      <form onSubmit={search} role="search" className="flex max-w-xl gap-2">
        <div className="relative flex-1">
          <SearchIcon
            width={17}
            height={17}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-subtle"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name of your school, college or centre"
            aria-label="Name of your institution"
            maxLength={100}
            autoFocus
            className={`${textInputClass} pl-9`}
          />
        </div>
        <button type="submit" disabled={pending} className={buttonClass('primary')}>
          {pending ? 'Searching…' : 'Search'}
        </button>
      </form>
      {error && <Notice tone="danger">{error}</Notice>}

      {results &&
        (results.length ? (
          <ul
            className="divide-y divide-line rounded-lg border border-line bg-bg"
            aria-label={`Listings matching ${searched}`}
          >
            {results.map((listing) => (
              <li
                key={listing.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{listing.name}</p>
                  <p className="text-body-sm text-ink-muted">
                    {listing.category} in {listing.area} ·{' '}
                    <a
                      href={`${publicSiteUrl}${listing.publicPath}`}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex items-center gap-1 text-brand hover:underline"
                    >
                      See it on the site
                      <ExternalIcon width={13} height={13} />
                    </a>
                  </p>
                </div>
                {listing.yours === 'MANAGING' ? (
                  <Link href={`/listings/${listing.id}`} className={buttonClass('secondary', 'sm')}>
                    You manage this · Edit
                  </Link>
                ) : listing.yours === 'PENDING' ? (
                  <Badge tone="info">Request sent</Badge>
                ) : (
                  <button
                    type="button"
                    onClick={() => setChosen(listing)}
                    className={buttonClass(
                      chosen?.id === listing.id ? 'primary' : 'secondary',
                      'sm',
                    )}
                  >
                    This is mine
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={`Nothing on the site matches “${searched}”.`}>
            Try a shorter part of the name, or{' '}
            <Link href="/listings/new" className="font-semibold text-brand underline">
              add your institution
            </Link>
            .
          </EmptyState>
        ))}

      {chosen && (
        <ClaimForm
          key={chosen.id}
          listing={chosen}
          onDone={() => {
            setResults(
              (list) =>
                list?.map((l) => (l.id === chosen.id ? { ...l, yours: 'PENDING' } : l)) ?? null,
            );
          }}
          onCancel={() => setChosen(null)}
        />
      )}

      {results && results.length > 0 && (
        <p className="text-body-sm text-ink-muted">
          Not in the list?{' '}
          <Link href="/listings/new" className="font-semibold text-brand hover:underline">
            Add your institution
          </Link>
        </p>
      )}
    </div>
  );
}

function ClaimForm({
  listing,
  onDone,
  onCancel,
}: {
  listing: ClaimableListing;
  onDone: () => void;
  onCancel: () => void;
}) {
  const ids = { role: useId(), note: useId() };
  const [role, setRole] = useState<OwnerRole>('OWNER');
  const [note, setNote] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const response = await claimListing(listing.id, role, note);
      if (!response) return;
      if (response.ok) {
        setResult({
          ok: true,
          text: 'Request sent. Our team will call the number on the listing to check, then you can edit it here.',
        });
        onDone();
      } else setResult({ ok: false, text: response.message });
    });
  }

  return (
    <Card title={`Ask to manage ${listing.name}`} id="claim-form">
      {result?.ok ? (
        <div className="space-y-3">
          <Notice tone="success">{result.text}</Notice>
          <Link href="/" className={buttonClass('secondary', 'sm')}>
            Back to your listings
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="max-w-xl space-y-4">
          {listing.managed && (
            <Notice tone="info">
              Someone already manages this listing. You can still ask: our team checks with the
              institution.
            </Notice>
          )}
          <div>
            <label htmlFor={ids.role} className="mb-1.5 block text-label text-ink">
              You are
            </label>
            <select
              id={ids.role}
              value={role}
              onChange={(e) => setRole(e.target.value as OwnerRole)}
              className={selectClass}
            >
              <option value="OWNER">The owner, principal or director</option>
              <option value="MANAGER">
                Staff who looks after it (office, admissions, marketing)
              </option>
            </select>
          </div>
          <div>
            <label htmlFor={ids.note} className="mb-1.5 block text-label text-ink">
              Anything that helps us check{' '}
              <span className="font-normal text-ink-subtle">(optional)</span>
            </label>
            <textarea
              id={ids.note}
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Your position, who to ask for when we call, a good time to call."
              className={textareaClass}
            />
          </div>
          {result && !result.ok && (
            <p role="alert" className="text-body-sm text-danger">
              {result.text}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={buttonClass('primary')}>
              {pending ? 'Sending…' : 'Send request'}
            </button>
            <button type="button" onClick={onCancel} className={buttonClass('ghost')}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}
