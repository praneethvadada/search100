import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, REFRESH_COOKIE, expiredCookieOptions } from '@/lib/session';

/** The API refused the session (signed out elsewhere, switched off): clear it and sign in again. */
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/login?ended=1', request.url), 303);
  response.cookies.set(ACCESS_COOKIE, '', expiredCookieOptions);
  response.cookies.set(REFRESH_COOKIE, '', expiredCookieOptions);
  response.headers.set('cache-control', 'private, no-store');
  return response;
}
