import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/auth/password';
import { computeRankScore, type RankInput } from '../src/catalog/rank-score';
import { lowerFirst, normalizeQuery, slugify } from '../src/common/text';

describe('passwords', () => {
  it('verifies the right password and rejects others', async () => {
    const stored = await hashPassword('correct horse battery staple');
    expect(stored.startsWith('scrypt$32768$8$1$')).toBe(true);
    expect(await verifyPassword('correct horse battery staple', stored)).toBe(true);
    expect(await verifyPassword('Correct horse battery staple', stored)).toBe(false);
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });
});

describe('rank score', () => {
  const bare: RankInput = {
    verificationStatus: 'UNVERIFIED',
    phone: null,
    whatsapp: null,
    website: null,
    shortDescription: null,
    description: null,
    feeMin: null,
    feeMax: null,
    admissionsOpen: false,
    lastCheckedAt: null,
    media: [],
    facilities: [],
    courses: [],
  };

  it('scores an empty listing zero', () => {
    expect(computeRankScore(bare)).toBe(0);
  });

  it('puts verified, complete, recently checked listings first', () => {
    const now = new Date('2026-12-01');
    const complete: RankInput = {
      ...bare,
      verificationStatus: 'VERIFIED',
      phone: '+914000000100',
      whatsapp: '+914000000100',
      website: 'https://example.test',
      description: 'x'.repeat(250),
      feeMin: 50000,
      feeMax: 80000,
      lastCheckedAt: new Date('2026-11-20'),
      media: [{ kind: 'COVER' }, { kind: 'GALLERY' }, { kind: 'GALLERY' }, { kind: 'GALLERY' }],
      facilities: [1, 2, 3],
      courses: [1],
    };
    expect(computeRankScore(complete, now)).toBe(105);
    expect(computeRankScore({ ...complete, verificationStatus: 'UNVERIFIED' }, now)).toBe(75);
    expect(computeRankScore({ ...complete, lastCheckedAt: new Date('2025-01-01') }, now)).toBe(95);
  });
});

describe('text helpers', () => {
  it('slugifies names', () => {
    expect(slugify('St. Ann’s High School & Junior College, Kukatpally')).toBe('st-ann-s-high-school-and-junior-college-kukatpally');
  });

  it('keeps acronyms when lower-casing the first letter', () => {
    expect(lowerFirst('Schools')).toBe('schools');
    expect(lowerFirst('MBA colleges')).toBe('MBA colleges');
  });

  it('normalises queries but keeps b.tech and +2', () => {
    expect(normalizeQuery('  B.Tech,  colleges!! (Hyd) ')).toBe('b.tech colleges hyd');
    expect(normalizeQuery('+2 colleges...')).toBe('+2 colleges');
  });
});
