import type { AreaT, BoardT, CategoryT, CityT, SlugLookup } from '../core/taxonomy.types';

export type ParsedLanding =
  | { kind: 'city'; city: CityT }
  | { kind: 'area'; city: CityT; area: AreaT }
  | {
      kind: 'listing';
      city: CityT;
      area: AreaT | null;
      category: CategoryT;
      board: BoardT | null;
      page: number;
    }
  | { kind: 'redirect'; to: string }
  | { kind: 'notFound' };

const NOT_FOUND: ParsedLanding = { kind: 'notFound' };
const PAGE_SEGMENT = /^page-(\d{1,4})$/;

/**
 * Landing page URLs:
 *   /{city}/                              city
 *   /{city}/{area}/                       area
 *   /{city}/{category}/[{board}/]         category across the city
 *   /{city}/{area}/{category}/[{board}/]  category in one area
 * Listing pages may end in page-N/ (N >= 2). Area and category slugs never
 * collide, so the second segment is unambiguous.
 */
export function parseLandingPath(path: string, lookup: SlugLookup): ParsedLanding {
  const segments = path.split('?')[0].split('/').filter(Boolean);
  const lower = segments.map((s) => s.toLowerCase());
  if (lower.some((s, i) => s !== segments[i])) return { kind: 'redirect', to: toPath(lower) };

  let page = 1;
  const pageMatch = PAGE_SEGMENT.exec(lower[lower.length - 1] ?? '');
  if (pageMatch) {
    page = Number(pageMatch[1]);
    lower.pop();
    if (page < 2) return { kind: 'redirect', to: toPath(lower) };
  }

  const [citySlug, second, third, fourth, ...rest] = lower;
  if (!citySlug || rest.length) return NOT_FOUND;
  const city = lookup.city(citySlug);
  if (!city) return NOT_FOUND;
  if (!second) return page === 1 ? { kind: 'city', city } : NOT_FOUND;

  const area = lookup.area(city.id, second);
  if (area) {
    if (!third) return page === 1 ? { kind: 'area', city, area } : NOT_FOUND;
    const category = lookup.category(third);
    if (!category) return NOT_FOUND;
    const board = fourth ? lookup.board(fourth) : null;
    if (board === undefined) return NOT_FOUND;
    return { kind: 'listing', city, area, category, board, page };
  }

  const category = lookup.category(second);
  if (!category || fourth) return NOT_FOUND;
  const board = third ? lookup.board(third) : null;
  if (board === undefined) return NOT_FOUND;
  return { kind: 'listing', city, area: null, category, board, page };
}

export function toPath(segments: string[]): string {
  return segments.length ? `/${segments.join('/')}/` : '/';
}
