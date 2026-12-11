import { NextResponse, type NextRequest } from 'next/server';
import { config as settings, originOf, secureCookies } from './lib/config';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  expiredCookieOptions,
  needsRefresh,
  refreshSession,
  isPublicPath,
  safeNextPath,
  sessionCookies,
} from './lib/session';

/**
 * Runs before every page and server action:
 * - keeps the session fresh, swapping the refresh token for new tokens shortly
 *   before the access token expires, so pages and actions always have a valid one;
 * - sends people without a session to /login, and signed-in people away from it;
 * - sets a Content-Security-Policy with a per-request nonce.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // Clears a session the API refused; it must run without a refresh first.
  if (pathname === '/session-ended') return NextResponse.next();
  const onLogin = isPublicPath(pathname);
  const forwardedFor = request.headers.get('x-forwarded-for');

  let signedIn = !needsRefresh(request.cookies.get(ACCESS_COOKIE)?.value);
  let refreshed: ReturnType<typeof sessionCookies> | null = null;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!signedIn && refreshToken) {
    const tokens = await refreshSession(refreshToken, forwardedFor);
    if (tokens) {
      refreshed = sessionCookies(tokens);
      // Make the new tokens visible to the page or action rendering this request.
      for (const cookie of refreshed) request.cookies.set(cookie.name, cookie.value);
      signedIn = true;
    }
  }

  // A server action from a page whose session has ended runs anyway: its API
  // call fails and the action itself sends the person to the sign-in page.
  const isAction = request.method === 'POST' && request.headers.has('next-action');

  let response: NextResponse;
  if (!signedIn && !onLogin && !isAction) {
    // A signed-out visit to the home page goes to sign-in without a ?next= on it.
    const login = new URL('/login', request.url);
    const next = safeNextPath(pathname + search);
    if (next !== '/') login.searchParams.set('next', next);
    response = NextResponse.redirect(login, 303);
  } else if (signedIn && onLogin) {
    response = NextResponse.redirect(
      new URL(safeNextPath(request.nextUrl.searchParams.get('next')), request.url),
      303,
    );
  } else {
    const nonce = btoa(crypto.randomUUID());
    const csp = contentSecurityPolicy(nonce);
    const headers = new Headers(request.headers);
    headers.set('x-nonce', nonce);
    headers.set('content-security-policy', csp);
    response = NextResponse.next({ request: { headers } });
    response.headers.set('content-security-policy', csp);
  }

  if (refreshed) {
    for (const cookie of refreshed) response.cookies.set(cookie.name, cookie.value, cookie.options);
  } else if (!signedIn && (refreshToken || request.cookies.has(ACCESS_COOKIE))) {
    response.cookies.set(ACCESS_COOKIE, '', expiredCookieOptions);
    response.cookies.set(REFRESH_COOKIE, '', expiredCookieOptions);
  }
  response.headers.set('cache-control', 'private, no-store');
  return response;
}

function contentSecurityPolicy(nonce: string): string {
  const dev = process.env.NODE_ENV !== 'production';
  const media = originOf(settings.mediaCdnUrl);
  return [
    "default-src 'self'",
    // 'strict-dynamic' lets Next's own scripts load the code-split chunks they need.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${media}`,
    `media-src 'self' blob: ${media}`,
    // Browsers upload photos and videos straight to the S3 uploads bucket.
    `connect-src 'self' ${originOf(settings.uploadOrigin)}${dev ? ' ws:' : ''}`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(secureCookies ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|icon.svg|robots.txt).*)'],
};
