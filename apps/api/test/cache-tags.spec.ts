import { describe, expect, it } from 'vitest';
import { listingChangeTags, normalizePath, pageTags } from '@search100/contracts/cache-tags';

const kukatpallySchool = {
  slug: 'lakeview-public-school-kukatpally',
  citySlug: 'hyderabad',
  areaSlug: 'kukatpally',
  categorySlugs: ['schools'],
};

/** True when revalidating `changed` would refresh the page at `path`. */
const refreshes = (changed: string[], path: string) => pageTags(path).some((t) => changed.includes(t));

describe('normalizePath', () => {
  it('lower-cases, drops the query and adds slashes', () => {
    expect(normalizePath('Hyderabad/Schools?page=2')).toBe('/hyderabad/schools/');
    expect(normalizePath('/')).toBe('/');
  });
});

describe('listing change tags', () => {
  const changed = listingChangeTags([kukatpallySchool]);

  it.each([
    '/',
    '/hyderabad/',
    '/hyderabad/kukatpally/',
    '/hyderabad/kukatpally/schools/',
    '/hyderabad/kukatpally/schools/cbse/',
    '/hyderabad/kukatpally/schools/cbse/page-2/',
    '/hyderabad/kukatpally/coaching-centres/',
    '/hyderabad/schools/',
    '/hyderabad/schools/page-3/',
    '/institution/lakeview-public-school-kukatpally/',
  ])('refreshes %s', (path) => expect(refreshes(changed, path)).toBe(true));

  it.each([
    '/hyderabad/madhapur/',
    '/hyderabad/madhapur/schools/',
    '/hyderabad/coaching-centres/',
    '/institution/another-school-madhapur/',
  ])('leaves %s alone', (path) => expect(refreshes(changed, path)).toBe(false));

  it('refreshes both the old and new place when a listing moves', () => {
    const moved = listingChangeTags([kukatpallySchool, { ...kukatpallySchool, areaSlug: 'madhapur' }]);
    expect(refreshes(moved, '/hyderabad/kukatpally/schools/')).toBe(true);
    expect(refreshes(moved, '/hyderabad/madhapur/schools/')).toBe(true);
  });

  it('ignores missing locators (a listing that was never public)', () => {
    expect(listingChangeTags([null, kukatpallySchool])).toEqual(changed);
  });
});
