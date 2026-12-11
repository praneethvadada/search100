// In-memory copies of the small, rarely changing tables: cities, areas,
// categories and boards. Page and search code resolve slugs from these
// without a database query.

export interface CityT {
  id: number;
  name: string;
  slug: string;
  stateName: string;
  countryName: string;
  lat: number;
  lng: number;
  sortOrder: number;
}

export interface AreaT {
  id: number;
  cityId: number;
  name: string;
  slug: string;
  lat: number;
  lng: number;
}

export interface CategoryT {
  id: number;
  parentId: number | null;
  name: string;
  singular: string;
  slug: string;
  keywords: string[];
  sortOrder: number;
}

export interface BoardT {
  id: number;
  name: string;
  shortName: string;
  slug: string;
  sortOrder: number;
}

/** The lookups that URL parsing needs. TaxonomyService implements it; tests use a stub. */
export interface SlugLookup {
  city(slug: string): CityT | undefined;
  area(cityId: number, slug: string): AreaT | undefined;
  category(slug: string): CategoryT | undefined;
  board(slug: string): BoardT | undefined;
}
