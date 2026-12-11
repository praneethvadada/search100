import type {
  DirectoryPage,
  HomePage,
  InstitutionPageResult,
  SearchResponse,
  SitemapEntry,
} from '@search100/contracts';
import { ALL_TAG, SITEMAP_TAG, pageTags } from '@search100/contracts/cache-tags';
import { cache } from 'react';

const API_URL = (process.env.API_URL ?? 'http://127.0.0.1:4100').replace(/\/$/, '');
const TIMEOUT_MS = 8000;

type Caching = { tags: string[]; revalidate: number } | 'no-store';

async function getJson<T>(path: string, caching: Caching): Promise<T> {
  const response = await fetch(`${API_URL}/v1${path}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...(caching === 'no-store'
      ? { cache: 'no-store' as const }
      : { next: { revalidate: caching.revalidate, tags: caching.tags } }),
  });
  if (!response.ok) throw new Error(`API returned ${response.status} for ${path}`);
  return (await response.json()) as T;
}

// One request per page. Each response carries the page's cache tags, so a
// change refreshes exactly the pages it affects, within seconds. The time
// limits below are only a safety net.
//
// `cache` shares one request between generateMetadata and the page. (Next's
// own de-duplication switches off for fetches that carry a timeout signal.)

export const getHome = cache(
  (): Promise<HomePage> => getJson('/pages/home/', { tags: pageTags('/'), revalidate: 3600 }),
);

export const getLanding = cache(
  (path: string): Promise<DirectoryPage> =>
    getJson(`/pages/landing/?path=${encodeURIComponent(path)}`, { tags: pageTags(path), revalidate: 3600 }),
);

export const getProfile = cache(
  (slug: string): Promise<InstitutionPageResult> =>
    getJson(`/pages/profile/${encodeURIComponent(slug)}/`, {
      tags: pageTags(`/institution/${slug}/`),
      revalidate: 86_400,
    }),
);

export function getSitemap(): Promise<SitemapEntry[]> {
  return getJson('/sitemap/', { tags: [ALL_TAG, SITEMAP_TAG], revalidate: 21_600 });
}

/** Not kept in the page cache: the API caches searches in Redis, and keeping every query here would grow without limit. */
export function search(query: URLSearchParams): Promise<SearchResponse> {
  return getJson(`/search/?${query.toString()}`, 'no-store');
}
