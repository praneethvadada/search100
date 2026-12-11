import { NextResponse, type NextRequest } from 'next/server';

/**
 * Lower-case every page URL before the page cache is consulted.
 *
 * The cache stores pages as files named after the URL. On a case-insensitive
 * disk (the macOS default) /Hyderabad/Uppal/ and /hyderabad/uppal/ share a
 * file, so a cached "redirect to lower case" would answer the lower-case URL
 * too and send it to itself forever. Redirecting here, before the cache, keeps
 * every cache entry lower-case on any disk, and saves the API call.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (!/[A-Z]/.test(pathname)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = pathname.toLowerCase();
  url.search = search;
  return NextResponse.redirect(url, 308);
}

export const config = {
  // Pages only: skip build assets, API routes and files with an extension.
  matcher: ['/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)'],
};
