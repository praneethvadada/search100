import { normalizeQuery } from '../common/text';
import type { AreaT, BoardT, CategoryT, CityT } from '../core/taxonomy.types';

export interface Vocabulary {
  cities: CityT[];
  areas: AreaT[];
  categories: CategoryT[];
  boards: BoardT[];
}

type Entry =
  | { kind: 'city'; value: CityT }
  | { kind: 'area'; value: AreaT }
  | { kind: 'category'; value: CategoryT }
  | { kind: 'board'; value: BoardT };

export type VocabularyIndex = Map<string, Entry>;

export interface Interpretation {
  /** Words that were not a place, category or board: searched in listing names. */
  words: string[];
  city: CityT | null;
  area: AreaT | null;
  category: CategoryT | null;
  board: BoardT | null;
}

/** Shorthand people type, mapped to words the vocabulary knows. */
const SYNONYMS: Record<string, string> = {
  hyd: 'hyderabad',
  hyderbad: 'hyderabad',
  engg: 'engineering',
  clg: 'college',
  clgs: 'colleges',
  btech: 'b.tech',
  inter: 'intermediate',
  '+2': 'intermediate',
  tution: 'tuition',
  tutions: 'tuition',
  tuitions: 'tuition',
  coachings: 'coaching',
  hostal: 'hostel',
};

const STOP_WORDS = new Set([
  'in', 'near', 'nearby', 'around', 'at', 'best', 'top', 'good', 'me', 'my', 'the', 'for', 'and',
  'of', 'a', 'an', 'with', 'list',
]);

const MAX_PHRASE_WORDS = 5;

export function buildVocabularyIndex(vocabulary: Vocabulary): VocabularyIndex {
  const index: VocabularyIndex = new Map();
  const add = (phrase: string, entry: Entry) => {
    const key = normalizeQuery(phrase);
    if (key && !index.has(key)) index.set(key, entry);
  };
  for (const value of vocabulary.boards) {
    for (const p of [value.shortName, value.name, value.slug.replace(/-/g, ' ')]) add(p, { kind: 'board', value });
  }
  for (const value of vocabulary.categories) {
    for (const p of [value.name, value.singular, value.slug.replace(/-/g, ' '), ...value.keywords]) {
      add(p, { kind: 'category', value });
    }
  }
  for (const value of vocabulary.areas) {
    for (const p of [value.name, value.slug.replace(/-/g, ' ')]) add(p, { kind: 'area', value });
  }
  for (const value of vocabulary.cities) {
    for (const p of [value.name, value.slug.replace(/-/g, ' ')]) add(p, { kind: 'city', value });
  }
  return index;
}

/**
 * Reads "cbse schools in kukatpally" as board CBSE, category Schools, area
 * Kukatpally. Longest phrases win; whatever is left is searched as text.
 */
export function interpret(query: string, index: VocabularyIndex): Interpretation {
  const tokens = normalizeQuery(query)
    .split(' ')
    .filter(Boolean)
    .map((t) => SYNONYMS[t] ?? t);
  const result: Interpretation = { words: [], city: null, area: null, category: null, board: null };

  let i = 0;
  while (i < tokens.length) {
    let consumed = 0;
    for (let n = Math.min(MAX_PHRASE_WORDS, tokens.length - i); n >= 1 && !consumed; n--) {
      const entry = index.get(tokens.slice(i, i + n).join(' '));
      if (entry && assign(result, entry)) consumed = n;
    }
    if (consumed) {
      i += consumed;
    } else {
      if (!STOP_WORDS.has(tokens[i])) result.words.push(tokens[i]);
      i++;
    }
  }
  return result;
}

function assign(result: Interpretation, entry: Entry): boolean {
  switch (entry.kind) {
    case 'city':
      if (result.city) return false;
      result.city = entry.value;
      return true;
    case 'area':
      if (result.area) return false;
      result.area = entry.value;
      return true;
    case 'category':
      if (result.category) return false;
      result.category = entry.value;
      return true;
    case 'board':
      if (result.board) return false;
      result.board = entry.value;
      return true;
  }
}

/**
 * MySQL boolean-mode terms. Every word must match as a prefix, and a simple
 * plural is reduced so "colleges" also finds "College".
 */
export function fullTextTerms(words: string[], requireAll: boolean): string | null {
  const terms = words
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((w) => w.length >= 2)
    .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .map((w) => `${requireAll ? '+' : ''}${w}*`);
  return terms.length ? terms.join(' ') : null;
}
