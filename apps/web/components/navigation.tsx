import type { Crumb, Pagination as PaginationInfo } from '@search100/contracts';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/site';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';
import { IntentLink } from './intent-link';
import { JsonLd } from './json-ld';

export function Breadcrumbs({ items, onColor = false }: { items: Crumb[]; onColor?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className={`text-body-sm ${onColor ? 'text-white/85' : 'text-ink-muted'}`}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`} className="flex items-center gap-1">
            {i > 0 && <ChevronRightIcon width={14} height={14} className={onColor ? 'text-white/70' : 'text-ink-subtle'} />}
            {item.path ? (
              <IntentLink href={item.path} className={onColor ? 'hover:text-white hover:underline' : 'hover:text-brand hover:underline'}>
                {item.label}
              </IntentLink>
            ) : (
              <span aria-current="page" className={onColor ? 'font-semibold text-white' : 'text-ink'}>
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: items.map((item, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: item.label,
            ...(item.path ? { item: absoluteUrl(item.path) } : {}),
          })),
        }}
      />
    </nav>
  );
}

/** Page numbers around the current page, with gaps: 1 … 4 5 6 … 12 */
function pageWindow(current: number, total: number): (number | null)[] {
  const pages = [...new Set([1, current - 1, current, current + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out: (number | null)[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

export function Pagination({ info, hrefFor }: { info: PaginationInfo; hrefFor: (page: number) => string }) {
  if (info.totalPages <= 1) return null;
  const linkClass =
    'inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-md border border-line px-3 text-body-sm hover:border-line-strong hover:bg-bg-subtle';
  return (
    <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {info.page > 1 && (
        <IntentLink href={hrefFor(info.page - 1)} rel="prev" className={linkClass}>
          <ChevronLeftIcon width={16} height={16} />
          Previous
        </IntentLink>
      )}
      {pageWindow(info.page, info.totalPages).map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className="px-1 text-ink-subtle">
            …
          </span>
        ) : p === info.page ? (
          <span key={p} aria-current="page" className={`${linkClass} border-brand bg-brand text-on-brand hover:bg-brand`}>
            {p}
          </span>
        ) : (
          <IntentLink key={p} href={hrefFor(p)} className={linkClass}>
            {p}
          </IntentLink>
        ),
      )}
      {info.page < info.totalPages && (
        <Link href={hrefFor(info.page + 1)} rel="next" className={linkClass}>
          Next
          <ChevronRightIcon width={16} height={16} />
        </Link>
      )}
    </nav>
  );
}
