import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Facet, SearchResponse, Suggestion, SuggestResponse } from '@search100/contracts';
import { ALL_TAG } from '@search100/contracts/cache-tags';
import { roundKm } from '../common/geo';
import { sha256 } from '../common/ids';
import { lowerFirst, normalizeQuery } from '../common/text';
import { CatalogReader, liveListings } from '../catalog/catalog-reader';
import { PAGE_SIZE } from '../catalog/catalog.service';
import { CacheService } from '../core/cache.service';
import { PrismaService } from '../core/prisma.service';
import { TaxonomyService } from '../core/taxonomy.service';
import type { AreaT, BoardT, CategoryT, CityT } from '../core/taxonomy.types';
import {
  buildVocabularyIndex,
  fullTextTerms,
  interpret,
  type VocabularyIndex,
} from './query-interpreter';

export interface SearchParams {
  q: string;
  city?: string;
  area?: string;
  category?: string;
  board?: string;
  page: number;
  /** Rounded to about 1 km before it reaches here. Never stored or logged. */
  near?: { lat: number; lng: number };
}

const SEARCH_TTL_SECONDS = 300;
const SUGGEST_TTL_SECONDS = 600;
/** About 30 km around the visitor for "near me". */
const NEAR_BOX_DEGREES = 0.3;

interface Resolved {
  city: CityT;
  area: AreaT | null;
  category: CategoryT | null;
  board: BoardT | null;
  words: string[];
}

/**
 * Search on MySQL FULLTEXT for now. Everything outside this class talks to
 * SearchService only, so OpenSearch can replace the queries later without
 * touching the web app or the page endpoints.
 */
@Injectable()
export class SearchService {
  private vocabulary?: { version: number; index: VocabularyIndex };

  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: CatalogReader,
    private readonly taxonomy: TaxonomyService,
    private readonly cache: CacheService,
  ) {}

  async search(params: SearchParams): Promise<SearchResponse | null> {
    const resolved = this.resolve(params);
    if (!resolved) return null;
    const key = `search:${sha256(
      JSON.stringify([
        normalizeQuery(params.q),
        resolved.city.slug,
        params.area ?? '',
        params.category ?? '',
        params.board ?? '',
        params.page,
        params.near ?? null,
      ]),
    )}`;
    const response = await this.cache.getOrSet(
      key,
      { ttlSeconds: SEARCH_TTL_SECONDS, tags: [ALL_TAG] },
      () => this.run(params, resolved),
    );
    if (params.page === 1 && normalizeQuery(params.q)) this.logDemand(params.q, resolved, response.total);
    return response;
  }

  async suggest(q: string, citySlug?: string): Promise<SuggestResponse> {
    const text = normalizeQuery(q);
    const city = (citySlug && this.taxonomy.city(citySlug)) || this.taxonomy.defaultCity();
    if (text.length < 2 || !city) return { groups: [] };
    return this.cache.getOrSet(
      `suggest:${city.slug}:${text}`,
      { ttlSeconds: SUGGEST_TTL_SECONDS, tags: [ALL_TAG] },
      () => this.buildSuggestions(text, city),
    );
  }

  // ───────────────────────── search ─────────────────────────

  private resolve(params: SearchParams): Resolved | null {
    const meaning = interpret(params.q, this.index());
    const city =
      meaning.city ??
      (params.city ? this.taxonomy.city(params.city) : undefined) ??
      this.taxonomy.defaultCity();
    if (!city) return null;
    const area =
      (params.area ? this.taxonomy.area(city.id, params.area) : undefined) ??
      (meaning.area && meaning.area.cityId === city.id ? meaning.area : null);
    return {
      city,
      area,
      category: (params.category ? this.taxonomy.category(params.category) : undefined) ?? meaning.category,
      board: (params.board ? this.taxonomy.board(params.board) : undefined) ?? meaning.board,
      words: meaning.words,
    };
  }

  private async run(params: SearchParams, r: Resolved): Promise<SearchResponse> {
    const { city, area, category, board, words } = r;
    const near = params.near ?? null;
    const distance = near
      ? Prisma.sql`ST_Distance_Sphere(POINT(i.longitude, i.latitude), POINT(${near.lng}, ${near.lat}))`
      : null;
    const place = near
      ? Prisma.sql`AND i.latitude BETWEEN ${near.lat - NEAR_BOX_DEGREES} AND ${near.lat + NEAR_BOX_DEGREES}
          AND i.longitude BETWEEN ${near.lng - NEAR_BOX_DEGREES} AND ${near.lng + NEAR_BOX_DEGREES}`
      : Prisma.sql`AND i.cityId = ${city.id} ${area ? Prisma.sql`AND i.areaId = ${area.id}` : Prisma.empty}`;
    const categoryJoin = category
      ? Prisma.sql`JOIN institution_categories ic ON ic.institutionId = i.id AND ic.categoryId = ${category.id}`
      : Prisma.empty;
    const boardJoin = board
      ? Prisma.sql`JOIN institution_boards ib ON ib.institutionId = i.id AND ib.boardId = ${board.id}`
      : Prisma.empty;

    // Every word must match; if nothing does, accept listings matching any word.
    let terms: string | null = null;
    let total = 0;
    for (const requireAll of [true, false]) {
      terms = fullTextTerms(words, requireAll);
      const rows = await this.prisma.$queryRaw<{ c: bigint }[]>`
        SELECT COUNT(*) AS c FROM institutions i ${categoryJoin} ${boardJoin}
        WHERE ${liveListings()} ${place} ${this.textFilter(terms)}`;
      total = Number(rows[0]?.c ?? 0);
      if (total > 0 || !terms) break;
    }

    const textFilter = this.textFilter(terms);
    const order = distance
      ? Prisma.sql`(i.latitude IS NULL), ${distance} ASC, i.id`
      : terms
        ? Prisma.sql`MATCH(i.name, i.shortDescription) AGAINST (${terms} IN BOOLEAN MODE) DESC, i.rankScore DESC, i.id`
        : Prisma.sql`i.rankScore DESC, i.id`;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const page = Math.min(params.page, totalPages);

    const [rows, categoryRows, boardRows] = await Promise.all([
      this.prisma.$queryRaw<{ id: number; meters: number | null }[]>`
        SELECT i.id, ${distance ?? Prisma.sql`NULL`} AS meters
        FROM institutions i ${categoryJoin} ${boardJoin}
        WHERE ${liveListings()} ${place} ${textFilter}
        ORDER BY ${order}
        LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
      this.prisma.$queryRaw<{ id: number; c: bigint }[]>`
        SELECT cat.categoryId AS id, COUNT(*) AS c
        FROM institutions i JOIN institution_categories cat ON cat.institutionId = i.id ${boardJoin}
        WHERE ${liveListings()} ${place} ${textFilter}
        GROUP BY cat.categoryId`,
      this.prisma.$queryRaw<{ id: number; c: bigint }[]>`
        SELECT bb.boardId AS id, COUNT(*) AS c
        FROM institutions i JOIN institution_boards bb ON bb.institutionId = i.id ${categoryJoin}
        WHERE ${liveListings()} ${place} ${textFilter}
        GROUP BY bb.boardId`,
    ]);

    const meters = new Map(rows.map((row) => [row.id, row.meters]));
    const results = (await this.reader.cards(rows.map((row) => row.id))).map((card) => {
      const m = meters.get(card.id);
      return m === null || m === undefined ? card : { ...card, distanceKm: roundKm(Number(m) / 1000) };
    });

    const href = (change: Partial<Record<'category' | 'board', string | null>>) => {
      const query = new URLSearchParams();
      if (params.q.trim()) query.set('q', params.q.trim());
      if (city.slug !== this.taxonomy.defaultCity()?.slug) query.set('city', city.slug);
      if (area) query.set('area', area.slug);
      const categorySlug = 'category' in change ? change.category : category?.slug;
      const boardSlug = 'board' in change ? change.board : board?.slug;
      if (categorySlug) query.set('category', categorySlug);
      if (boardSlug) query.set('board', boardSlug);
      if (near) query.set('near', `${near.lat},${near.lng}`);
      const qs = query.toString();
      return `/search/${qs ? `?${qs}` : ''}`;
    };

    const categoryFacets: Facet[] = categoryRows
      .map((row) => ({ category: this.taxonomy.categoryById(Number(row.id)), count: Number(row.c) }))
      .filter((f): f is { category: CategoryT; count: number } => f.category !== undefined)
      .sort((a, b) => b.count - a.count || a.category.sortOrder - b.category.sortOrder)
      .slice(0, 12)
      .map(({ category: c, count }) => ({
        value: c.slug,
        label: c.name,
        count,
        selected: category?.id === c.id,
        href: href({ category: category?.id === c.id ? null : c.slug }),
      }));
    const boardFacets: Facet[] = boardRows
      .map((row) => ({ board: this.taxonomy.boardById(Number(row.id)), count: Number(row.c) }))
      .filter((f): f is { board: BoardT; count: number } => f.board !== undefined)
      .sort((a, b) => a.board.sortOrder - b.board.sortOrder)
      .map(({ board: b, count }) => ({
        value: b.slug,
        label: b.shortName,
        count,
        selected: board?.id === b.id,
        href: href({ board: board?.id === b.id ? null : b.slug }),
      }));

    const what = category
      ? `${board ? `${board.shortName} ` : ''}${board ? lowerFirst(category.name) : category.name}`
      : board
        ? `${board.shortName} institutions`
        : null;
    const text = words.join(' ');
    let interpreted = what ?? (text ? `“${text}”` : 'Everything');
    if (what && text) interpreted += ` matching “${text}”`;
    interpreted += near ? ' near you' : ` in ${area ? `${area.name}, ` : ''}${city.name}`;

    // Send people to a directory page only when it matches the query exactly and has results.
    let landingPath: string | null = null;
    if (total > 0 && !text && !near) {
      if (category) {
        landingPath = `/${city.slug}/${area ? `${area.slug}/` : ''}${category.slug}/${board ? `${board.slug}/` : ''}`;
      } else if (area && !board) {
        landingPath = `/${city.slug}/${area.slug}/`;
      }
    }

    return {
      query: {
        q: params.q.trim(),
        city: { name: city.name, slug: city.slug },
        area: area ? { name: area.name, slug: area.slug } : null,
        category: category ? { name: category.name, slug: category.slug } : null,
        board: board ? { name: board.shortName, slug: board.slug } : null,
        near: near !== null,
      },
      interpreted,
      results,
      total,
      page,
      pageSize: PAGE_SIZE,
      totalPages,
      filters: { boards: boardFacets, categories: categoryFacets },
      landingPath,
    };
  }

  private textFilter(terms: string | null): Prisma.Sql {
    return terms
      ? Prisma.sql`AND MATCH(i.name, i.shortDescription) AGAINST (${terms} IN BOOLEAN MODE)`
      : Prisma.empty;
  }

  /** Records what people look for, to find gaps in coverage. No IP, location or visitor ID. */
  private logDemand(q: string, r: Resolved, resultCount: number): void {
    void this.prisma.searchLog
      .create({
        data: {
          query: normalizeQuery(q).slice(0, 200),
          cityId: r.city.id,
          areaId: r.area?.id ?? null,
          categoryId: r.category?.id ?? null,
          resultCount,
        },
      })
      .catch(() => undefined);
  }

  // ───────────────────────── suggestions ─────────────────────────

  private async buildSuggestions(text: string, city: CityT): Promise<SuggestResponse> {
    const matches = (phrase: string) => {
      const p = normalizeQuery(phrase);
      return p.startsWith(text) || p.includes(` ${text}`);
    };

    const categories: Suggestion[] = this.taxonomy.categories
      .filter((c) => [c.name, c.singular, ...c.keywords].some(matches))
      .slice(0, 4)
      .map((c) => ({ kind: 'category', label: c.name, detail: city.name, href: `/${city.slug}/${c.slug}/` }));

    const areas: Suggestion[] = this.taxonomy
      .areasOf(city.id)
      .filter((a) => matches(a.name))
      .slice(0, 4)
      .map((a) => ({ kind: 'area', label: a.name, detail: city.name, href: `/${city.slug}/${a.slug}/` }));

    // "schools kuk" -> "Schools in Kukatpally"
    const meaning = interpret(text, this.index());
    if (meaning.category && meaning.words.length) {
      const rest = meaning.words.join(' ');
      for (const area of this.taxonomy.areasOf(city.id)) {
        if (normalizeQuery(area.name).startsWith(rest) && categories.length < 6) {
          categories.unshift({
            kind: 'category',
            label: `${meaning.category.name} in ${area.name}`,
            detail: city.name,
            href: `/${city.slug}/${area.slug}/${meaning.category.slug}/`,
          });
        }
      }
    }

    const terms = fullTextTerms(text.split(' '), true);
    const institutions: Suggestion[] = terms
      ? (
          await this.prisma.$queryRaw<{ slug: string; name: string; category: string; area: string }[]>`
            SELECT i.slug, i.name, c.singular AS category, a.name AS area
            FROM institutions i
            JOIN categories c ON c.id = i.primaryCategoryId
            JOIN areas a ON a.id = i.areaId
            WHERE i.cityId = ${city.id} AND ${liveListings()}
              AND MATCH(i.name, i.shortDescription) AGAINST (${terms} IN BOOLEAN MODE)
            ORDER BY i.rankScore DESC
            LIMIT 6`
        ).map((row) => ({
          kind: 'institution' as const,
          label: row.name,
          detail: `${row.category} · ${row.area}`,
          href: `/institution/${row.slug}/`,
        }))
      : [];

    const groups = [
      { label: 'Categories', items: categories.slice(0, 6) },
      { label: 'Areas', items: areas },
      { label: 'Institutions', items: institutions },
    ].filter((g) => g.items.length > 0);
    return { groups };
  }

  private index(): VocabularyIndex {
    if (!this.vocabulary || this.vocabulary.version !== this.taxonomy.version) {
      this.vocabulary = {
        version: this.taxonomy.version,
        index: buildVocabularyIndex({
          cities: this.taxonomy.cities,
          areas: this.taxonomy.allAreas,
          categories: this.taxonomy.categories,
          boards: this.taxonomy.boards,
        }),
      };
    }
    return this.vocabulary.index;
  }
}
