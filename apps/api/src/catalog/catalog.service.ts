import { Injectable } from '@nestjs/common';
import type {
  AreaCount,
  AreaPage,
  CategoryCount,
  CityPage,
  Crumb,
  DirectoryPage,
  Facet,
  HomePage,
  InstitutionPageResult,
  InstitutionProfile,
  ListingPage,
  NotFoundPage,
  SeoInfo,
  SitemapEntry,
} from '@search100/contracts';
import { ALL_TAG, SITEMAP_TAG, normalizePath, pageTags } from '@search100/contracts/cache-tags';
import { distanceKm, roundKm } from '../common/geo';
import { lowerFirst, pluralize } from '../common/text';
import { env, includeSampleListings } from '../config/env';
import { CacheService } from '../core/cache.service';
import { PrismaService } from '../core/prisma.service';
import { TaxonomyService } from '../core/taxonomy.service';
import type { AreaT, CityT } from '../core/taxonomy.types';
import { CatalogReader, liveListings } from './catalog-reader';
import { parseLandingPath, type ParsedLanding } from './landing-path';

/** Page payloads stay in Redis for an hour at most; changes clear them sooner by tag. */
const PAGE_TTL_SECONDS = 3600;
export const PAGE_SIZE = 20;
const SITEMAP_PROFILE_LIMIT = 45_000;

type ListingTarget = Extract<ParsedLanding, { kind: 'listing' }>;

const ref = (place: { name: string; slug: string }) => ({ name: place.name, slug: place.slug });

/**
 * Builds one complete payload per public page, so the web app makes a single
 * request per page. Every payload is cached in Redis with the page's tags.
 */
@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: CatalogReader,
    private readonly taxonomy: TaxonomyService,
    private readonly cache: CacheService,
  ) {}

  async home(citySlug?: string): Promise<HomePage | null> {
    const city = citySlug ? this.taxonomy.city(citySlug) : this.taxonomy.defaultCity();
    if (!city) return null;
    return this.cache.getOrSet(
      `page:home:${city.slug}`,
      { ttlSeconds: PAGE_TTL_SECONDS, tags: pageTags('/') },
      async () => {
        const scope = { cityId: city.id };
        const [categoryCounts, areaCounts, cityCounts] = await Promise.all([
          this.reader.categoryCounts(scope),
          this.reader.areaCounts(scope),
          this.reader.cityCounts(),
        ]);
        return {
          city: ref(city),
          cities: this.taxonomy.cities.map((c) => ({ ...ref(c), count: cityCounts.get(c.id) ?? 0 })),
          categories: this.categoryList(city, null, categoryCounts),
          areas: this.areaList(city, null, areaCounts).slice(0, 12),
          totalListings: cityCounts.get(city.id) ?? 0,
        };
      },
    );
  }

  async landing(rawPath: string): Promise<DirectoryPage> {
    const path = normalizePath(rawPath);
    const raw = rawPath.split('?')[0];
    if (raw !== raw.toLowerCase()) return { type: 'redirect', to: path, permanent: true };
    return this.cache.getOrSet(
      `page:landing:${path}`,
      { ttlSeconds: PAGE_TTL_SECONDS, tags: pageTags(path) },
      () => this.buildLanding(path),
    );
  }

  async profile(slugInput: string): Promise<InstitutionPageResult> {
    const slug = slugInput.toLowerCase();
    if (slug !== slugInput) return { type: 'redirect', to: `/institution/${slug}/`, permanent: true };
    const path = `/institution/${slug}/`;
    return this.cache.getOrSet(
      `page:profile:${slug}`,
      { ttlSeconds: PAGE_TTL_SECONDS, tags: pageTags(path) },
      () => this.buildProfile(slug, path),
    );
  }

  async sitemap(): Promise<SitemapEntry[]> {
    return this.cache.getOrSet(
      'page:sitemap',
      { ttlSeconds: 6 * 3600, tags: [ALL_TAG, SITEMAP_TAG] },
      () => this.buildSitemap(),
    );
  }

  // ───────────────────────── landing pages ─────────────────────────

  private async buildLanding(path: string): Promise<DirectoryPage> {
    const redirect = await this.prisma.redirect.findUnique({ where: { fromPath: path } });
    if (redirect) {
      return { type: 'redirect', to: redirect.toPath, permanent: redirect.statusCode !== 302 };
    }
    const target = parseLandingPath(path, this.taxonomy);
    switch (target.kind) {
      case 'notFound':
        return { type: 'notFound' };
      case 'redirect':
        return { type: 'redirect', to: target.to, permanent: true };
      case 'city':
        return this.cityPage(target.city, path);
      case 'area':
        return this.areaPage(target.city, target.area, path);
      case 'listing':
        return this.listingPage(target, path);
    }
  }

  private async cityPage(city: CityT, path: string): Promise<CityPage> {
    const scope = { cityId: city.id };
    const [categoryCounts, areaCounts, total] = await Promise.all([
      this.reader.categoryCounts(scope),
      this.reader.areaCounts(scope),
      this.reader.count(scope),
    ]);
    const areas = this.areaList(city, null, areaCounts);
    const page = await this.withOverrides(path, {
      seo: {
        title: `Schools, colleges and coaching centres in ${city.name}`,
        description: `Browse ${pluralize(total, 'listing')} across ${pluralize(areas.length, 'area')} of ${city.name}: schools, colleges, coaching centres and more. Compare fees and admissions, then call or WhatsApp directly.`,
        canonicalPath: path,
        indexable: total >= env().MIN_LISTINGS_FOR_INDEX,
      },
      intro: `Find schools, colleges, coaching centres, hostels and bookstores in ${city.name}. Pick a category or an area to see every listing with fees, admissions and contact details.`,
    });
    return {
      type: 'city',
      city: ref(city),
      heading: `Schools, colleges and coaching in ${city.name}`,
      breadcrumbs: [
        { label: 'Home', path: '/' },
        { label: city.name, path: null },
      ],
      categories: this.categoryList(city, null, categoryCounts),
      areas,
      ...page,
    };
  }

  private async areaPage(city: CityT, area: AreaT, path: string): Promise<AreaPage> {
    const [categoryCounts, areaCounts, total] = await Promise.all([
      this.reader.categoryCounts({ cityId: city.id, areaId: area.id }),
      this.reader.areaCounts({ cityId: city.id }),
      this.reader.count({ cityId: city.id, areaId: area.id }),
    ]);
    const place = `${area.name}, ${city.name}`;
    const page = await this.withOverrides(path, {
      seo: {
        title: `Schools, colleges and coaching in ${place}`,
        description: `${pluralize(total, 'listing')} in ${place}: schools, colleges, coaching centres and more, with fees, admissions and contact details.`,
        canonicalPath: path,
        indexable: total >= env().MIN_LISTINGS_FOR_INDEX,
      },
      intro: `Everything listed in ${area.name}. Choose a category to compare fees and admissions, or look at nearby areas.`,
    });
    return {
      type: 'area',
      city: ref(city),
      area: ref(area),
      heading: `Schools, colleges and coaching in ${area.name}`,
      breadcrumbs: [
        { label: 'Home', path: '/' },
        { label: city.name, path: `/${city.slug}/` },
        { label: area.name, path: null },
      ],
      categories: this.categoryList(city, area, categoryCounts),
      nearbyAreas: this.nearbyAreas(city, area, areaCounts, null),
      ...page,
    };
  }

  private async listingPage(target: ListingTarget, path: string): Promise<ListingPage | NotFoundPage> {
    const { city, area, category, board, page } = target;
    const scope = {
      cityId: city.id,
      areaId: area?.id ?? null,
      categoryId: category.id,
      boardId: board?.id ?? null,
    };
    const [{ ids, total }, boardCounts, areaCounts, relatedCounts] = await Promise.all([
      this.reader.page(scope, page, PAGE_SIZE),
      this.reader.boardCounts(scope),
      this.reader.areaCounts({ cityId: city.id, categoryId: category.id }),
      this.reader.categoryCounts({ cityId: city.id, areaId: area?.id ?? null }),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (page > totalPages) return { type: 'notFound' };
    const results = await this.reader.cards(ids);

    const placePrefix = `/${city.slug}/${area ? `${area.slug}/` : ''}`;
    const categoryPath = `${placePrefix}${category.slug}/`;
    const basePath = board ? `${categoryPath}${board.slug}/` : categoryPath;
    const place = area ? `${area.name}, ${city.name}` : city.name;
    const what = board ? `${board.shortName} ${lowerFirst(category.name)}` : category.name;
    const heading = `${what} in ${place}`;
    const countText = pluralize(total, lowerFirst(category.singular), lowerFirst(category.name));

    const boards: Facet[] = this.taxonomy.boards
      .filter((b) => (boardCounts.get(b.id) ?? 0) > 0)
      .map((b) => ({
        value: b.slug,
        label: b.shortName,
        count: boardCounts.get(b.id) ?? 0,
        href: board?.id === b.id ? categoryPath : `${categoryPath}${b.slug}/`,
        selected: board?.id === b.id,
      }));

    const breadcrumbs: Crumb[] = [
      { label: 'Home', path: '/' },
      { label: city.name, path: `/${city.slug}/` },
    ];
    if (area) breadcrumbs.push({ label: area.name, path: `/${city.slug}/${area.slug}/` });
    breadcrumbs.push({ label: category.name, path: board || page > 1 ? categoryPath : null });
    if (board) breadcrumbs.push({ label: board.shortName, path: page > 1 ? basePath : null });

    const overridden = await this.withOverrides(path, {
      seo: {
        title: page > 1 ? `${heading} (page ${page})` : heading,
        description:
          total > 0
            ? `Compare ${countText} in ${place}: ${board ? '' : 'boards, '}fees, admissions and contact details. Call or WhatsApp them directly.`
            : `No ${lowerFirst(what)} are listed in ${place} yet. See nearby areas and related categories.`,
        canonicalPath: path,
        indexable: total >= env().MIN_LISTINGS_FOR_INDEX,
      },
      intro:
        total > 0
          ? `${countText.charAt(0).toUpperCase()}${countText.slice(1)} in ${place}, verified listings first. Call, WhatsApp or get directions straight from the list.`
          : null,
    });

    return {
      type: 'listing',
      city: ref(city),
      area: area ? ref(area) : null,
      category: { name: category.name, singular: category.singular, slug: category.slug },
      heading,
      breadcrumbs,
      results,
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages,
        prevPath: page > 2 ? `${basePath}page-${page - 1}/` : page === 2 ? basePath : null,
        nextPath: page < totalPages ? `${basePath}page-${page + 1}/` : null,
      },
      filters: { boards },
      areas: area
        ? this.nearbyAreas(city, area, areaCounts, category.slug)
        : this.areaList(city, category.slug, areaCounts),
      related: this.categoryList(city, area, relatedCounts).filter((c) => c.slug !== category.slug),
      ...overridden,
    };
  }

  // ───────────────────────── profile pages ─────────────────────────

  private async buildProfile(slug: string, path: string): Promise<InstitutionPageResult> {
    const row = await this.prisma.institution.findFirst({
      where: {
        slug,
        publicationStatus: 'PUBLISHED',
        deletedAt: null,
        ...(includeSampleListings() ? {} : { isSample: false }),
      },
      select: {
        id: true,
        cityId: true,
        primaryCategoryId: true,
        latitude: true,
        longitude: true,
        snapshot: { select: { profile: true } },
      },
    });
    if (!row?.snapshot) {
      const redirect = await this.prisma.redirect.findUnique({ where: { fromPath: path } });
      return redirect ? { type: 'redirect', to: redirect.toPath, permanent: true } : { type: 'notFound' };
    }

    const profile = row.snapshot.profile as unknown as InstitutionProfile;
    const nearbyIds = await this.reader.nearbyIds(
      {
        id: row.id,
        cityId: row.cityId,
        primaryCategoryId: row.primaryCategoryId,
        lat: row.latitude === null ? null : Number(row.latitude),
        lng: row.longitude === null ? null : Number(row.longitude),
      },
      6,
    );
    const nearby = await this.reader.cards(nearbyIds);
    const { card } = profile;
    const placeText = `${card.locality ? `${card.locality}, ` : ''}${card.area.name}, ${card.city.name}`;
    const page = await this.withOverrides(path, {
      seo: {
        title: `${card.name}, ${card.area.name}: fees and admissions`,
        description:
          profile.shortDescription ??
          `${card.categoryLabel} in ${placeText}. See fees, admissions and facilities, then call, WhatsApp or get directions.`,
        canonicalPath: path,
        indexable: true,
      },
      intro: null,
    });
    return {
      type: 'institution',
      profile,
      nearby,
      breadcrumbs: [
        { label: 'Home', path: '/' },
        { label: card.city.name, path: `/${card.city.slug}/` },
        { label: card.area.name, path: `/${card.city.slug}/${card.area.slug}/` },
        {
          label: profile.primaryCategory.name,
          path: `/${card.city.slug}/${card.area.slug}/${profile.primaryCategory.slug}/`,
        },
        { label: card.name, path: null },
      ],
      seo: page.seo,
    };
  }

  // ───────────────────────── sitemap ─────────────────────────

  private async buildSitemap(): Promise<SitemapEntry[]> {
    const min = Math.max(1, env().MIN_LISTINGS_FOR_INDEX);
    const live = liveListings();
    const [profiles, areaRows, categoryRows, boardRows, excluded] = await Promise.all([
      this.prisma.$queryRaw<{ slug: string; m: Date }[]>`
        SELECT i.slug, i.updatedAt AS m FROM institutions i WHERE ${live}
        ORDER BY i.id LIMIT ${SITEMAP_PROFILE_LIMIT}`,
      this.prisma.$queryRaw<{ cityId: number; areaId: number; c: bigint; m: Date }[]>`
        SELECT i.cityId, i.areaId, COUNT(*) AS c, MAX(i.updatedAt) AS m
        FROM institutions i WHERE ${live} GROUP BY i.cityId, i.areaId`,
      this.prisma.$queryRaw<{ cityId: number; areaId: number; categoryId: number; c: bigint; m: Date }[]>`
        SELECT i.cityId, i.areaId, ic.categoryId, COUNT(*) AS c, MAX(i.updatedAt) AS m
        FROM institutions i JOIN institution_categories ic ON ic.institutionId = i.id
        WHERE ${live} GROUP BY i.cityId, i.areaId, ic.categoryId`,
      this.prisma.$queryRaw<
        { cityId: number; areaId: number; categoryId: number; boardId: number; c: bigint; m: Date }[]
      >`
        SELECT i.cityId, i.areaId, ic.categoryId, ib.boardId, COUNT(*) AS c, MAX(i.updatedAt) AS m
        FROM institutions i
        JOIN institution_categories ic ON ic.institutionId = i.id
        JOIN institution_boards ib ON ib.institutionId = i.id
        WHERE ${live} GROUP BY i.cityId, i.areaId, ic.categoryId, ib.boardId`,
      this.prisma.seoOverride.findMany({ where: { includeInSitemap: false }, select: { path: true } }),
    ]);

    // Each listing sits in exactly one area, so city totals are sums over areas.
    const totals = new Map<string, { count: number; modified: Date }>();
    const add = (path: string, count: number, modified: Date) => {
      const current = totals.get(path);
      if (!current) totals.set(path, { count, modified });
      else {
        current.count += count;
        if (modified > current.modified) current.modified = modified;
      }
    };
    for (const r of areaRows) {
      const city = this.taxonomy.cityById(r.cityId);
      const area = this.taxonomy.areaById(r.areaId);
      if (!city || !area) continue;
      add(`/${city.slug}/`, Number(r.c), r.m);
      add(`/${city.slug}/${area.slug}/`, Number(r.c), r.m);
    }
    for (const r of categoryRows) {
      const city = this.taxonomy.cityById(r.cityId);
      const area = this.taxonomy.areaById(r.areaId);
      const category = this.taxonomy.categoryById(r.categoryId);
      if (!city || !area || !category) continue;
      add(`/${city.slug}/${category.slug}/`, Number(r.c), r.m);
      add(`/${city.slug}/${area.slug}/${category.slug}/`, Number(r.c), r.m);
    }
    for (const r of boardRows) {
      const city = this.taxonomy.cityById(r.cityId);
      const area = this.taxonomy.areaById(r.areaId);
      const category = this.taxonomy.categoryById(r.categoryId);
      const board = this.taxonomy.boardById(r.boardId);
      if (!city || !area || !category || !board) continue;
      add(`/${city.slug}/${category.slug}/${board.slug}/`, Number(r.c), r.m);
      add(`/${city.slug}/${area.slug}/${category.slug}/${board.slug}/`, Number(r.c), r.m);
    }

    const skip = new Set(excluded.map((e) => e.path));
    const newest = profiles.reduce<Date | null>((max, p) => (!max || p.m > max ? p.m : max), null);
    const entries: SitemapEntry[] = [{ path: '/', lastModified: newest?.toISOString() ?? null }];
    for (const [path, t] of totals) {
      if (t.count >= min && !skip.has(path)) {
        entries.push({ path, lastModified: t.modified.toISOString() });
      }
    }
    for (const p of profiles) {
      const path = `/institution/${p.slug}/`;
      if (!skip.has(path)) entries.push({ path, lastModified: p.m.toISOString() });
    }
    return entries;
  }

  // ───────────────────────── helpers ─────────────────────────

  private categoryList(city: CityT, area: AreaT | null, counts: Map<number, number>): CategoryCount[] {
    const prefix = `/${city.slug}/${area ? `${area.slug}/` : ''}`;
    return this.taxonomy.categories
      .filter((c) => (counts.get(c.id) ?? 0) > 0)
      .map((c) => ({ name: c.name, slug: c.slug, count: counts.get(c.id) ?? 0, path: `${prefix}${c.slug}/` }));
  }

  /** Areas with listings, most listings first. */
  private areaList(city: CityT, categorySlug: string | null, counts: Map<number, number>): AreaCount[] {
    return this.taxonomy
      .areasOf(city.id)
      .filter((a) => (counts.get(a.id) ?? 0) > 0)
      .map((a) => ({
        name: a.name,
        slug: a.slug,
        count: counts.get(a.id) ?? 0,
        path: `/${city.slug}/${a.slug}/${categorySlug ? `${categorySlug}/` : ''}`,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  /** The closest other areas that have listings, nearest first. */
  private nearbyAreas(
    city: CityT,
    origin: AreaT,
    counts: Map<number, number>,
    categorySlug: string | null,
  ): AreaCount[] {
    return this.taxonomy
      .areasOf(city.id)
      .filter((a) => a.id !== origin.id && (counts.get(a.id) ?? 0) > 0)
      .map((a) => ({
        name: a.name,
        slug: a.slug,
        count: counts.get(a.id) ?? 0,
        path: `/${city.slug}/${a.slug}/${categorySlug ? `${categorySlug}/` : ''}`,
        distanceKm: roundKm(distanceKm(origin.lat, origin.lng, a.lat, a.lng)),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 8);
  }

  /** Applies any SEO override an admin saved for this exact path. */
  private async withOverrides(
    path: string,
    defaults: { seo: SeoInfo; intro: string | null },
  ): Promise<{ seo: SeoInfo; intro: string | null }> {
    const override = await this.prisma.seoOverride.findUnique({ where: { path } });
    if (!override) return defaults;
    return {
      seo: {
        title: override.title ?? defaults.seo.title,
        description: override.description ?? defaults.seo.description,
        canonicalPath: override.canonicalPath ?? defaults.seo.canonicalPath,
        indexable: override.robots ? override.robots === 'INDEX_FOLLOW' : defaults.seo.indexable,
      },
      intro: override.intro ?? defaults.intro,
    };
  }
}
