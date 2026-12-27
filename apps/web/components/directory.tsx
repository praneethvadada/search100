import type { AreaCount, CategoryCount, Facet } from '@search100/contracts';
import { themeStyle } from '@/lib/category-theme';
import { formatCount, roundCount } from '@/lib/format';
import { categoryIcon } from './icons';
import { IntentLink } from './intent-link';

export function CategoryGrid({
  items,
  raised = false,
}: {
  items: CategoryCount[];
  raised?: boolean;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((item, i) => {
        const Icon = categoryIcon(item.slug);
        const warm = i % 3 === 0;
        return (
          <li key={item.slug} style={themeStyle(item.slug)}>
            <IntentLink
              href={item.path}
              className={`group grid min-h-[132px] grid-cols-[1fr_104px] items-stretch overflow-hidden rounded-[18px] text-[15px] transition-shadow hover:shadow-[inset_0_0_0_3px_var(--color-brand)] max-sm:grid-cols-1 max-sm:min-h-0 ${warm ? 'bg-accent-soft' : 'bg-bg-subtle'}`}
            >
              <span className="flex flex-col justify-center gap-1 p-4 sm:p-5">
                <span className="block text-heading-3 text-ink">{item.name}</span>
                <span className="block text-ink-muted">
                  {formatCount(item.count, 'place')}
                </span>
              </span>
              <span className="hidden items-center justify-center sm:flex" aria-hidden="true">
                <Icon width={32} height={32} className="text-(--cat) opacity-40" />
              </span>
            </IntentLink>
          </li>
        );
      })}
    </ul>
  );
}

export function AreaList({ items }: { items: AreaCount[] }) {
  return (
    <ul className="mt-4 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((item) => (
        <li key={item.slug} className="border-b border-line">
          <IntentLink
            href={item.path}
            className="flex items-baseline justify-between gap-2 py-2.5 text-body-sm hover:text-brand"
          >
            <span className="truncate font-semibold">{item.name}</span>
            <span className="shrink-0 text-caption text-ink-subtle">
              {item.distanceKm != null ? `${item.distanceKm} km · ` : ''}
              {roundCount(item.count)}
            </span>
          </IntentLink>
        </li>
      ))}
    </ul>
  );
}

/** Compact list for sidebars: "Preschools 4". */
export function LinkList({ items }: { items: (AreaCount | CategoryCount)[] }) {
  return (
    <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
      {items.map((item) => (
        <li key={item.path}>
          <IntentLink
            href={item.path}
            className="flex items-baseline justify-between gap-3 px-3 py-2.5 text-body-sm hover:bg-bg-subtle hover:text-brand"
          >
            <span className="truncate">{item.name}</span>
            <span className="shrink-0 text-caption text-ink-subtle">
              {'distanceKm' in item && item.distanceKm != null ? `${item.distanceKm} km · ` : ''}
              {roundCount(item.count)}
            </span>
          </IntentLink>
        </li>
      ))}
    </ul>
  );
}

const chip =
  'inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-body-sm font-semibold whitespace-nowrap transition-colors';

/** Filter chips. The first chip clears the filter. */
export function FacetChips({
  label,
  allLabel,
  allHref,
  items,
}: {
  label: string;
  allLabel: string;
  allHref: string;
  items: Facet[];
}) {
  const anySelected = items.some((item) => item.selected);
  return (
    <nav
      aria-label={label}
      className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex gap-2 sm:flex-wrap">
        <li>
          <Chip href={allHref} selected={!anySelected}>
            {allLabel}
          </Chip>
        </li>
        {items.map((item) => (
          <li key={item.value}>
            <Chip href={item.href} selected={Boolean(item.selected)}>
              {item.label}
              <span className={item.selected ? 'text-on-brand/80' : 'text-ink-subtle'}>
                {roundCount(item.count)}
              </span>
            </Chip>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Chip({
  href,
  selected,
  children,
}: {
  href: string;
  selected: boolean;
  children: React.ReactNode;
}) {
  return (
    <IntentLink
      href={href}
      aria-current={selected ? 'page' : undefined}
      className={`${chip} ${selected ? 'border-brand bg-brand text-on-brand' : 'border-line bg-bg text-ink hover:border-line-strong'}`}
    >
      {children}
    </IntentLink>
  );
}
