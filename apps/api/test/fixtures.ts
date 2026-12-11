import type { AreaT, BoardT, CategoryT, CityT, SlugLookup } from '../src/core/taxonomy.types';

export const hyderabad: CityT = {
  id: 1,
  name: 'Hyderabad',
  slug: 'hyderabad',
  stateName: 'Telangana',
  countryName: 'India',
  lat: 17.385,
  lng: 78.4867,
  sortOrder: 0,
};

export const areas: AreaT[] = [
  { id: 1, cityId: 1, name: 'Kukatpally', slug: 'kukatpally', lat: 17.4948, lng: 78.3996 },
  { id: 2, cityId: 1, name: 'Madhapur', slug: 'madhapur', lat: 17.4483, lng: 78.3915 },
  { id: 3, cityId: 1, name: 'Banjara Hills', slug: 'banjara-hills', lat: 17.4156, lng: 78.4347 },
];

export const categories: CategoryT[] = [
  { id: 1, parentId: null, name: 'Schools', singular: 'School', slug: 'schools', keywords: ['high school'], sortOrder: 10 },
  { id: 2, parentId: null, name: 'Engineering colleges', singular: 'Engineering college', slug: 'engineering-colleges', keywords: ['engineering', 'b.tech'], sortOrder: 20 },
  { id: 3, parentId: null, name: 'Coaching centres', singular: 'Coaching centre', slug: 'coaching-centres', keywords: ['coaching'], sortOrder: 30 },
  { id: 4, parentId: 3, name: 'JEE coaching centres', singular: 'JEE coaching centre', slug: 'jee-coaching', keywords: ['jee', 'iit jee'], sortOrder: 40 },
  { id: 5, parentId: null, name: 'Junior colleges', singular: 'Junior college', slug: 'junior-colleges', keywords: ['intermediate'], sortOrder: 50 },
];

export const boards: BoardT[] = [
  { id: 1, name: 'Central Board of Secondary Education', shortName: 'CBSE', slug: 'cbse', sortOrder: 0 },
  { id: 2, name: 'Telangana State Board', shortName: 'State board', slug: 'state-board', sortOrder: 1 },
];

export const lookup: SlugLookup = {
  city: (slug) => (slug === hyderabad.slug ? hyderabad : undefined),
  area: (cityId, slug) => areas.find((a) => a.cityId === cityId && a.slug === slug),
  category: (slug) => categories.find((c) => c.slug === slug),
  board: (slug) => boards.find((b) => b.slug === slug),
};
