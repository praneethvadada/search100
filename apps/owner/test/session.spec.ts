import { describe, expect, it } from 'vitest';
import { needsRefresh, safeNextPath, secondsLeft } from '../lib/session';

const token = (exp: number) =>
  `x.${Buffer.from(JSON.stringify({ sub: 1, exp })).toString('base64url')}.sig`;

describe('access token timing', () => {
  const now = Date.UTC(2026, 11, 11, 10, 0, 0);
  const nowSeconds = now / 1000;

  it('reads the expiry from the token', () => {
    expect(secondsLeft(token(nowSeconds + 300), now)).toBe(300);
    expect(secondsLeft('not-a-token', now)).toBe(0);
  });

  it('refreshes in the last minute, and when there is no token', () => {
    expect(needsRefresh(token(nowSeconds + 300), now)).toBe(false);
    expect(needsRefresh(token(nowSeconds + 45), now)).toBe(true);
    expect(needsRefresh(undefined, now)).toBe(true);
  });
});

describe('safeNextPath', () => {
  it('keeps paths on this site', () => {
    expect(safeNextPath('/listings/4?created=1')).toBe('/listings/4?created=1');
  });

  it('refuses other sites and loops', () => {
    for (const bad of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      'listings',
      '/login?next=/',
      '/session-ended',
      null,
      undefined,
      '',
    ]) {
      expect(safeNextPath(bad)).toBe('/');
    }
  });
});
