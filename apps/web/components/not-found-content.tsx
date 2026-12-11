import { site } from '@/lib/site';
import { SearchBox } from './search-box';
import { Container, TextLink } from './ui';

export function NotFoundContent() {
  return (
    <Container className="py-16">
      <p className="text-label text-brand">Page not found</p>
      <h1 className="mt-2 text-heading-1 text-ink">We couldn&rsquo;t find that page</h1>
      <p className="mt-3 max-w-reading text-body text-ink-muted">
        The link may be old, or the listing may no longer be public. Search for what you need instead.
      </p>
      <div className="mt-6 max-w-2xl">
        <SearchBox size="lg" />
      </div>
      <p className="mt-6 text-body">
        <TextLink href={`/${site.defaultCity}/`}>Browse everything in {site.defaultCityName}</TextLink>
      </p>
    </Container>
  );
}
