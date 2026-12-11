import type { AreaPage, CityPage, DirectoryPage, ListingPage } from '@search100/contracts';
import type { Metadata } from 'next';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { AreaList, CategoryGrid, FacetChips, LinkList } from '@/components/directory';
import { IntentLink } from '@/components/intent-link';
import { JsonLd } from '@/components/json-ld';
import { ListingCard } from '@/components/listing-card';
import { MapPanel, type MapPoint } from '@/components/map-panel';
import { Breadcrumbs, Pagination } from '@/components/navigation';
import { Container, SectionHeading } from '@/components/ui';
import { getLanding } from '@/lib/api';
import { categoryTheme, themeStyle } from '@/lib/category-theme';
import { formatCount, lowerFirst } from '@/lib/format';
import { directionsHref } from '@/lib/links';
import { seoMetadata } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';

// Built on first visit, then served from cache until the worker says it changed.
export const revalidate = 3600;
export function generateStaticParams() {
  return [];
}

type Params = { city: string; rest?: string[] };
type Props = { params: Promise<Params> };

const SEGMENT = /^[a-zA-Z0-9-]{1,80}$/;
const NOT_FOUND: DirectoryPage = { type: 'notFound' };

/** /city/area/category/board/page-N is the longest path; anything else is answered without asking the API. */
function pathFrom({ city, rest = [] }: Params): string | null {
  const segments = [city, ...rest];
  if (segments.length > 5 || !segments.every((segment) => SEGMENT.test(segment))) return null;
  return `/${segments.join('/')}/`;
}

async function load(params: Promise<Params>): Promise<{ path: string; page: DirectoryPage }> {
  const path = pathFrom(await params);
  return { path: path ?? '/', page: path ? await getLanding(path) : NOT_FOUND };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await load(params);
  if (page.type === 'notFound') return { title: 'Page not found' };
  return page.type === 'city' || page.type === 'area' || page.type === 'listing'
    ? seoMetadata(page.seo)
    : {};
}

export default async function DirectoryRoute({ params }: Props) {
  const { path, page } = await load(params);
  switch (page.type) {
    case 'redirect':
      return page.permanent ? permanentRedirect(page.to) : redirect(page.to);
    case 'notFound':
      return notFound();
    case 'city':
      return <CityView page={page} />;
    case 'area':
      return <AreaView page={page} />;
    case 'listing':
      return <ListingView page={page} basePath={path.replace(/page-\d+\/$/, '')} />;
  }
}

function PageHeader({
  page,
  showIntro = true,
  children,
}: {
  page: CityPage | AreaPage | ListingPage;
  showIntro?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <header className="mt-4">
      <h1 className="text-heading-1 text-ink sm:text-display">{page.heading}</h1>
      {children}
      {showIntro && page.intro && (
        <p className="mt-3 max-w-reading text-body text-ink-muted">{page.intro}</p>
      )}
    </header>
  );
}

function CityView({ page }: { page: CityPage }) {
  return (
    <Container className="py-6">
      <Breadcrumbs items={page.breadcrumbs} />
      <PageHeader page={page} />
      <section aria-labelledby="categories" className="mt-8">
        <SectionHeading id="categories">Categories</SectionHeading>
        <CategoryGrid items={page.categories} />
      </section>
      {page.areas.length > 0 && (
        <section aria-labelledby="areas" className="mt-12">
          <SectionHeading id="areas">Areas in {page.city.name}</SectionHeading>
          <AreaList items={page.areas} />
        </section>
      )}
    </Container>
  );
}

function AreaView({ page }: { page: AreaPage }) {
  return (
    <Container className="py-6">
      <Breadcrumbs items={page.breadcrumbs} />
      <PageHeader page={page} />
      <section aria-labelledby="categories" className="mt-8">
        <SectionHeading id="categories">What&rsquo;s in {page.area.name}</SectionHeading>
        {page.categories.length > 0 ? (
          <CategoryGrid items={page.categories} />
        ) : (
          <p className="mt-3 text-body text-ink-muted">
            Nothing is listed in {page.area.name} yet.
          </p>
        )}
      </section>
      {page.nearbyAreas.length > 0 && (
        <section aria-labelledby="nearby" className="mt-12">
          <SectionHeading id="nearby">Areas near {page.area.name}</SectionHeading>
          <AreaList items={page.nearbyAreas} />
        </section>
      )}
    </Container>
  );
}

function ListingView({ page, basePath }: { page: ListingPage; basePath: string }) {
  const { pagination, results, category } = page;
  const first = (pagination.page - 1) * pagination.pageSize + 1;
  const last = first + results.length - 1;
  const place = page.area ? page.area.name : page.city.name;
  const what = lowerFirst(category.name);
  const allBoards = `/${page.city.slug}/${page.area ? `${page.area.slug}/` : ''}${category.slug}/`;
  const points: MapPoint[] = results.flatMap((card, i) =>
    card.lat !== null && card.lng !== null
      ? [
          {
            id: card.id,
            name: card.name,
            lat: card.lat,
            lng: card.lng,
            directionsHref: directionsHref(card.lat, card.lng, card.name),
            detailsHref: `/institution/${card.slug}/`,
            color: categoryTheme(card.categoryLabel).strong,
            label: String(first + i),
          },
        ]
      : [],
  );

  return (
    <Container className="py-6" style={themeStyle(category.slug)}>
      <Breadcrumbs items={page.breadcrumbs} />
      <PageHeader page={page} showIntro={pagination.page === 1}>
        {(pagination.totalPages > 1 || !page.intro) && (
          <p className="mt-2 text-body-sm text-ink-muted">
            {pagination.total === 0
              ? 'No listings yet'
              : pagination.totalPages > 1
                ? `${first}–${last} of ${formatCount(pagination.total, lowerFirst(category.singular), what)}`
                : formatCount(pagination.total, lowerFirst(category.singular), what)}
          </p>
        )}
      </PageHeader>

      {page.filters.boards.length > 0 && (
        <div className="mt-5">
          <FacetChips
            label="Filter by board"
            allLabel="All boards"
            allHref={allBoards}
            items={page.filters.boards}
          />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,42%)] lg:gap-8">
        {points.length > 0 && (
          <div className="lg:order-last">
            <MapPanel
              points={points}
              label={`Map of ${page.heading.toLowerCase()}`}
              buttonLabel={
                points.length === 1
                  ? 'Show it on a map'
                  : points.length < 10
                    ? `Show these ${points.length} on a map`
                    : 'Show these on a map'
              }
              className="h-56 sm:h-72 lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)]"
            />
          </div>
        )}
        <div>
          {results.length > 0 ? (
            <ol className="grid gap-4">
              {results.map((card, i) => (
                <li key={card.id}>
                  <ListingCard card={card} priority={i < 2} />
                </li>
              ))}
            </ol>
          ) : (
            <div className="rounded-xl border border-dashed border-line-strong bg-bg-subtle p-6">
              <p className="text-title text-ink">
                No {what} listed in {place} yet
              </p>
              <p className="mt-2 text-body-sm text-ink-muted">
                Try a nearby area, or{' '}
                <IntentLink
                  href={`/${page.city.slug}/${category.slug}/`}
                  className="font-semibold text-brand hover:underline"
                >
                  see all {what} in {page.city.name}
                </IntentLink>
                .
              </p>
            </div>
          )}
          <Pagination
            info={pagination}
            hrefFor={(n) => (n === 1 ? basePath : `${basePath}page-${n}/`)}
          />
        </div>
      </div>

      {(page.areas.length > 0 || page.related.length > 0) && (
        <div className="mt-14 grid gap-8 md:grid-cols-2">
          {page.areas.length > 0 && (
            <section aria-labelledby="nearby">
              <h2 id="nearby" className="text-heading-3 text-ink">
                {page.area ? `${category.name} nearby` : `${category.name} by area`}
              </h2>
              <LinkList items={page.areas} />
            </section>
          )}
          {page.related.length > 0 && (
            <section aria-labelledby="related">
              <h2 id="related" className="text-heading-3 text-ink">
                More in {place}
              </h2>
              <LinkList items={page.related} />
            </section>
          )}
        </div>
      )}

      {results.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: page.heading,
            numberOfItems: pagination.total,
            itemListElement: results.map((card, i) => ({
              '@type': 'ListItem',
              position: first + i,
              name: card.name,
              url: absoluteUrl(`/institution/${card.slug}/`),
            })),
          }}
        />
      )}
    </Container>
  );
}
