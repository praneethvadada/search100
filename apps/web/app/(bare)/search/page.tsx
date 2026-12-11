import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CategoryGrid, FacetChips } from '@/components/directory';
import { ListingCard } from '@/components/listing-card';
import { Pagination } from '@/components/navigation';
import { SearchBox } from '@/components/search-box';
import { Container, SectionHeading } from '@/components/ui';
import { getHome, search } from '@/lib/api';
import { formatCount } from '@/lib/format';

type SearchParams = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<SearchParams> };

const SLUG = /^[a-z0-9-]{1,120}$/;
const NEAR = /^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/;

/** Keep only parameters the API understands, in a fixed order, so bad links can't cause errors. */
function cleanQuery(raw: SearchParams): URLSearchParams {
  const one = (key: string) => {
    const value = raw[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
  };
  const query = new URLSearchParams();
  const q = one('q').slice(0, 200);
  if (q) query.set('q', q);
  for (const key of ['city', 'area', 'category', 'board']) {
    const value = one(key).toLowerCase();
    if (SLUG.test(value)) query.set(key, value);
  }
  if (NEAR.test(one('near'))) query.set('near', one('near'));
  const page = Number(one('page'));
  if (Number.isInteger(page) && page > 1 && page <= 50) query.set('page', String(page));
  return query;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = cleanQuery(await searchParams).get('q');
  return {
    title: q ? `Search: ${q}` : 'Search',
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const query = cleanQuery(await searchParams);
  const q = query.get('q') ?? '';

  if ([...query.keys()].length === 0) return <EmptySearch />;

  const result = await search(query);
  // "cbse schools in kukatpally" has a proper page of its own: send people there.
  if (result.landingPath && result.page === 1) redirect(result.landingPath);

  const hrefFor = (page: number) => {
    const next = new URLSearchParams(query);
    if (page === 1) next.delete('page');
    else next.set('page', String(page));
    return `/search/?${next.toString()}`;
  };
  const clear = (key: string) => {
    const next = new URLSearchParams(query);
    next.delete(key);
    next.delete('page');
    return `/search/?${next.toString()}`;
  };

  return (
    <Container className="py-6">
      <div className="max-w-2xl">
        <SearchBox size="lg" defaultValue={q} key={q} />
      </div>

      <header className="mt-8">
        <h1 className="text-heading-2 text-ink">{result.interpreted ?? 'Search results'}</h1>
        <p className="mt-1 text-body-sm text-ink-muted">
          {result.total === 0 ? 'No matches' : formatCount(result.total, 'result')}
          {result.query.near && ' · sorted by distance'}
        </p>
      </header>

      {/* Chips only when there is a real choice, or a filter from the URL to clear. A category read
          from the words themselves can't be cleared by a chip, so a lone chip would do nothing. */}
      {(result.filters.categories.length > 1 || query.has('category')) && (
        <div className="mt-5">
          <FacetChips
            label="Filter by category"
            allLabel="All categories"
            allHref={clear('category')}
            items={result.filters.categories}
          />
        </div>
      )}
      {(result.filters.boards.length > 1 || query.has('board')) && (
        <div className="mt-3">
          <FacetChips label="Filter by board" allLabel="All boards" allHref={clear('board')} items={result.filters.boards} />
        </div>
      )}

      {result.results.length > 0 ? (
        <>
          <ol className="mt-6 grid gap-4 lg:grid-cols-2">
            {result.results.map((card, i) => (
              <li key={card.id}>
                <ListingCard card={card} priority={i < 2} />
              </li>
            ))}
          </ol>
          <Pagination
            info={{
              page: result.page,
              pageSize: result.pageSize,
              total: result.total,
              totalPages: Math.min(result.totalPages, 50),
              prevPath: null,
              nextPath: null,
            }}
            hrefFor={hrefFor}
          />
        </>
      ) : (
        <NoMatches />
      )}
    </Container>
  );
}

async function NoMatches() {
  const home = await getHome();
  return (
    <div className="mt-6">
      <div className="rounded-lg border border-dashed border-line-strong bg-bg-subtle p-6">
        <p className="text-title text-ink">Nothing matched that search</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-body-sm text-ink-muted">
          <li>Check the spelling, or use fewer words.</li>
          <li>Search by type and area, like &ldquo;preschools in Madhapur&rdquo;.</li>
          <li>Or browse a category below.</li>
        </ul>
      </div>
      <section aria-labelledby="browse" className="mt-10">
        <SectionHeading id="browse">Browse {home.city.name}</SectionHeading>
        <CategoryGrid items={home.categories} />
      </section>
    </div>
  );
}

async function EmptySearch() {
  const home = await getHome();
  return (
    <Container className="py-10">
      <h1 className="text-heading-1 text-ink">Search {home.city.name}</h1>
      <p className="mt-2 text-body text-ink-muted">
        Type a name, a category or an area. Try &ldquo;JEE coaching in Ameerpet&rdquo; or &ldquo;IB schools&rdquo;.
      </p>
      <div className="mt-6 max-w-2xl">
        <SearchBox size="lg" autoFocus />
      </div>
      <section aria-labelledby="browse" className="mt-12">
        <SectionHeading id="browse">Or browse by category</SectionHeading>
        <CategoryGrid items={home.categories} />
      </section>
    </Container>
  );
}
