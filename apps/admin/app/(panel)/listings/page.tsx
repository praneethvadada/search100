import type { AdminInstitutionRow, CursorPage, PublicationStatus, VerificationStatus } from '@search100/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PlusIcon, SearchIcon } from '@/components/icons';
import { buttonClass, EmptyState, Notice, PageHeader, PublicationBadge, selectClass, textInputClass, VerificationBadge } from '@/components/ui';
import { api, can, getMe, getOptions } from '@/lib/api';
import { PUBLICATION_LABEL, VERIFICATION_LABEL, formatDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Listings' };

type Params = Partial<Record<'q' | 'status' | 'verification' | 'categoryId' | 'areaId' | 'cursor' | 'archived', string>>;

const STATUSES = Object.keys(PUBLICATION_LABEL).filter((s) => s !== 'ARCHIVED') as PublicationStatus[];
const VERIFICATIONS = Object.keys(VERIFICATION_LABEL) as VerificationStatus[];
const PAGE_SIZE = 50;

/** Keeps only filter values the API accepts, so a hand-edited URL cannot break the page. */
function cleanFilters(params: Params) {
  const id = (value?: string) => (value && /^[1-9]\d{0,9}$/.test(value) ? value : undefined);
  return {
    q: params.q?.trim().slice(0, 100) || undefined,
    status: STATUSES.includes(params.status as PublicationStatus) ? params.status : undefined,
    verification: VERIFICATIONS.includes(params.verification as VerificationStatus) ? params.verification : undefined,
    categoryId: id(params.categoryId),
    areaId: id(params.areaId),
  };
}

export default async function ListingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const filters = cleanFilters(params);
  const cursor = params.cursor && /^[1-9]\d{0,9}$/.test(params.cursor) ? params.cursor : undefined;

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  const filterQuery = query.toString();
  if (cursor) query.set('cursor', cursor);
  query.set('limit', String(PAGE_SIZE));

  const [me, options, page] = await Promise.all([
    getMe(),
    getOptions(),
    api<CursorPage<AdminInstitutionRow>>(`/admin/institutions?${query}`),
  ]);
  const filtered = filterQuery.length > 0;
  const areas = options.cities.flatMap((city) => city.areas.map((area) => ({ ...area, city: city.name })));
  const nextHref = page.nextCursor ? `/listings?${new URLSearchParams({ ...stripEmpty(filters), cursor: page.nextCursor })}` : null;

  return (
    <>
      <PageHeader
        title="Listings"
        description="Every school, college and coaching centre, newest first."
        actions={
          can(me, 'institutions.create') && (
            <Link href="/listings/new" className={buttonClass('primary')}>
              <PlusIcon width={16} height={16} />
              Add a listing
            </Link>
          )
        }
      />

      {params.archived && (
        <div className="mb-4">
          <Notice tone="success">Listing archived. It is off the site and out of this list; its history is kept.</Notice>
        </div>
      )}

      <form method="get" action="/listings" role="search" className="mb-4 grid gap-2 rounded-lg border border-line bg-bg p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(9.5rem,1fr))_auto]">
        <label className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Search listings</span>
          <SearchIcon width={16} height={16} className="pointer-events-none absolute top-3 left-3 text-ink-subtle" />
          <input name="q" type="search" defaultValue={filters.q} placeholder="Name, web address or phone" className={`${textInputClass} pl-9`} />
        </label>
        <FilterSelect name="status" label="Status" value={filters.status}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {PUBLICATION_LABEL[s]}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect name="verification" label="Verification" value={filters.verification}>
          {VERIFICATIONS.map((v) => (
            <option key={v} value={v}>
              {VERIFICATION_LABEL[v]}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect name="categoryId" label="Category" value={filters.categoryId}>
          {options.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect name="areaId" label="Area" value={filters.areaId}>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </FilterSelect>
        <div className="flex gap-2">
          <button type="submit" className={buttonClass('secondary', 'md', 'flex-1')}>
            Apply
          </button>
          {filtered && (
            <Link href="/listings" className={buttonClass('ghost')}>
              Clear
            </Link>
          )}
        </div>
      </form>

      {page.items.length === 0 ? (
        <EmptyState title={filtered ? 'No listings match these filters.' : 'No listings yet.'}>
          {filtered ? 'Try fewer filters, or search by phone number.' : 'Add the first one with “Add a listing”.'}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-bg">
          <table className="w-full min-w-[760px] text-left text-body-sm">
            <thead className="border-b border-line bg-bg-subtle text-label text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">Name</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Category</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Area</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">Verification</th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {page.items.map((row) => (
                <tr key={row.id} className="hover:bg-bg-subtle">
                  <td className="px-4 py-2.5">
                    <Link href={`/listings/${row.id}`} className="font-semibold text-ink hover:text-brand hover:underline">
                      {row.name}
                    </Link>
                    {row.isSample && <span className="ml-2 text-caption text-ink-subtle">Sample</span>}
                  </td>
                  <td className="px-4 py-2.5 text-ink-muted">{row.category}</td>
                  <td className="px-4 py-2.5 text-ink-muted">{row.area}</td>
                  <td className="px-4 py-2.5">
                    <PublicationBadge status={row.publicationStatus} />
                  </td>
                  <td className="px-4 py-2.5">
                    <VerificationBadge status={row.verificationStatus} />
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap text-ink-muted">{formatDate(row.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(cursor || nextHref) && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
          {cursor ? (
            <Link href={filterQuery ? `/listings?${filterQuery}` : '/listings'} className={buttonClass('ghost', 'sm')}>
              Back to the newest
            </Link>
          ) : (
            <span />
          )}
          {nextHref && (
            <Link href={nextHref} className={buttonClass('secondary', 'sm')}>
              Older listings
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

function FilterSelect({ name, label, value, children }: { name: string; label: string; value?: string; children: React.ReactNode }) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select name={name} defaultValue={value ?? ''} className={selectClass}>
        <option value="">{`Any ${label.toLowerCase()}`}</option>
        {children}
      </select>
    </label>
  );
}

function stripEmpty(values: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1])));
}
