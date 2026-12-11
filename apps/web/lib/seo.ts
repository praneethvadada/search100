import type { SeoInfo } from '@search100/contracts';
import type { Metadata } from 'next';

/** Page metadata from the API's SEO block. Thin pages stay out of the index but keep their links followed. */
export function seoMetadata(seo: SeoInfo): Metadata {
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonicalPath },
    robots: seo.indexable ? undefined : { index: false, follow: true },
    openGraph: { title: seo.title, description: seo.description, url: seo.canonicalPath, type: 'website' },
  };
}
