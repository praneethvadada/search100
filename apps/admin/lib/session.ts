import type { AuthTokens } from '@search100/contracts';
import { config, secureCookies } from './config';

/**
 * The session lives in two httpOnly cookies on the admin's own origin. Page
 * JavaScript never sees a token; the admin server sends the access token to
 * the API on the browser's behalf.
 */
export const ACCESS_COOKIE = secureCookies ? '__Host-admin_access' : 'admin_access';
export const REFRESH_COOKIE = secureCookies ? '__Host-admin_refresh' : 'admin_refresh';

const REFRESH_DAYS = 30;
/** Refresh a little before expiry so a request never starts with a dying token. */
const REFRESH_MARGIN_SECONDS = 60;

export interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax';
  path: '/';
  maxAge: number;
}

const base = { httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/' } as const;

export function sessionCookies(tokens: AuthTokens): { name: string; value: string; options: CookieOptions }[] {
  return [
    { name: ACCESS_COOKIE, value: tokens.accessToken, options: { ...base, maxAge: tokens.accessTokenExpiresIn } },
    { name: REFRESH_COOKIE, value: tokens.refreshToken, options: { ...base, maxAge: REFRESH_DAYS * 24 * 3600 } },
  ];
}

export const expiredCookieOptions: CookieOptions = { ...base, maxAge: 0 };

/** Seconds until the access token expires, from its own claims. Not a signature check: the API does that. */
export function secondsLeft(accessToken: string, now = Date.now()): number {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString('utf8')) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp - Math.floor(now / 1000) : 0;
  } catch {
    return 0;
  }
}

export function needsRefresh(accessToken: string | undefined, now = Date.now()): boolean {
  return !accessToken || secondsLeft(accessToken, now) <= REFRESH_MARGIN_SECONDS;
}

/** Swaps a refresh token for new tokens. Null when the session has ended. */
export async function refreshSession(refreshToken: string, forwardedFor: string | null): Promise<AuthTokens | null> {
  try {
    const response = await fetch(`${config.apiUrl}/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(forwardedFor ? { 'x-forwarded-for': forwardedFor } : {}) },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? ((await response.json()) as AuthTokens) : null;
  } catch {
    return null;
  }
}

/** Only same-site paths, so the sign-in page cannot be used to send people elsewhere. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/';
  if (value.startsWith('/login') || value.startsWith('/session-ended')) return '/';
  return value;
}
