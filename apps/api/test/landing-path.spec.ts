import { describe, expect, it } from 'vitest';
import { parseLandingPath } from '../src/catalog/landing-path';
import { lookup } from './fixtures';

const parse = (path: string) => parseLandingPath(path, lookup);

describe('parseLandingPath', () => {
  it('reads city and area pages', () => {
    expect(parse('/hyderabad/')).toMatchObject({ kind: 'city', city: { slug: 'hyderabad' } });
    expect(parse('/hyderabad/kukatpally/')).toMatchObject({ kind: 'area', area: { slug: 'kukatpally' } });
  });

  it('reads category pages across the city and within an area', () => {
    expect(parse('/hyderabad/schools/')).toMatchObject({ kind: 'listing', area: null, category: { slug: 'schools' }, board: null, page: 1 });
    expect(parse('/hyderabad/kukatpally/schools/')).toMatchObject({ kind: 'listing', area: { slug: 'kukatpally' }, category: { slug: 'schools' } });
  });

  it('reads board filters and page numbers', () => {
    expect(parse('/hyderabad/schools/cbse/')).toMatchObject({ kind: 'listing', board: { slug: 'cbse' }, page: 1 });
    expect(parse('/hyderabad/kukatpally/schools/cbse/page-3/')).toMatchObject({
      kind: 'listing',
      area: { slug: 'kukatpally' },
      board: { slug: 'cbse' },
      page: 3,
    });
  });

  it('redirects to the canonical form', () => {
    expect(parse('/Hyderabad/Kukatpally/')).toEqual({ kind: 'redirect', to: '/hyderabad/kukatpally/' });
    expect(parse('/hyderabad/schools/page-1/')).toEqual({ kind: 'redirect', to: '/hyderabad/schools/' });
  });

  it.each([
    '/',
    '/pune/',
    '/hyderabad/nowhere/',
    '/hyderabad/kukatpally/nowhere/',
    '/hyderabad/schools/nowhere/',
    '/hyderabad/schools/cbse/extra/',
    '/hyderabad/kukatpally/schools/cbse/extra/',
    '/hyderabad/page-2/',
    '/hyderabad/kukatpally/page-2/',
  ])('rejects %s', (path) => expect(parse(path)).toEqual({ kind: 'notFound' }));
});
