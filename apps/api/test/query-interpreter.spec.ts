import { describe, expect, it } from 'vitest';
import { buildVocabularyIndex, fullTextTerms, interpret } from '../src/search/query-interpreter';
import { areas, boards, categories, hyderabad } from './fixtures';

const index = buildVocabularyIndex({ cities: [hyderabad], areas, categories, boards });
const read = (q: string) => {
  const r = interpret(q, index);
  return {
    words: r.words,
    city: r.city?.slug ?? null,
    area: r.area?.slug ?? null,
    category: r.category?.slug ?? null,
    board: r.board?.slug ?? null,
  };
};

describe('interpret', () => {
  it('finds board, category and area in a natural query', () => {
    expect(read('Best CBSE schools in Kukatpally')).toEqual({
      words: [],
      city: null,
      area: 'kukatpally',
      category: 'schools',
      board: 'cbse',
    });
  });

  it('understands shorthand', () => {
    expect(read('engg clg madhapur')).toMatchObject({ category: 'engineering-colleges', area: 'madhapur', words: [] });
    expect(read('inter colleges hyd')).toMatchObject({ category: 'junior-colleges', city: 'hyderabad' });
    expect(read('+2 colleges')).toMatchObject({ category: 'junior-colleges' });
  });

  it('prefers the longest phrase', () => {
    expect(read('iit jee coaching')).toMatchObject({ category: 'jee-coaching' });
    expect(read('state board schools banjara hills')).toMatchObject({
      board: 'state-board',
      category: 'schools',
      area: 'banjara-hills',
    });
  });

  it('keeps unknown words as text and drops filler words', () => {
    expect(read('lakeview school near me')).toEqual({
      words: ['lakeview'],
      city: null,
      area: null,
      category: 'schools',
      board: null,
    });
  });
});

describe('fullTextTerms', () => {
  it('requires every word as a prefix and reduces simple plurals', () => {
    expect(fullTextTerms(['colleges', 'lake'], true)).toBe('+college* +lake*');
    expect(fullTextTerms(['colleges', 'lake'], false)).toBe('college* lake*');
  });

  it('strips characters that have meaning in boolean mode', () => {
    expect(fullTextTerms(['"sunrise"', '-x', '(a)'], true)).toBe('+sunrise*');
    expect(fullTextTerms([], true)).toBeNull();
  });
});
