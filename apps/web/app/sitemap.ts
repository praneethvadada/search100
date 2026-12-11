import type { MetadataRoute } from 'next';
import { getSitemap } from '@/lib/api';
import { absoluteUrl } from '@/lib/site';

// Refreshed when any listing changes (tag "sitemap"), and at least every 6 hours.
export const revalidate = 21600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = await getSitemap();
  return entries.map((entry) => ({
    url: absoluteUrl(entry.path),
    ...(entry.lastModified ? { lastModified: entry.lastModified } : {}),
  }));
}
