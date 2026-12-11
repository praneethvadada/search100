'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BuildingIcon, HomeIcon, PlusIcon, SearchIcon, UserIcon } from './icons';

export interface NavItem {
  href: string;
  label: string;
  icon: 'home' | 'search' | 'plus' | 'user' | 'building';
  /** Things waiting, shown as a small number. */
  count?: number;
}

const ICONS = {
  home: HomeIcon,
  search: SearchIcon,
  plus: PlusIcon,
  user: UserIcon,
  building: BuildingIcon,
};

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="overflow-x-auto px-2 pb-2 lg:px-3 lg:py-2">
      <ul className="flex gap-1 lg:flex-col">
        {items.map((item) => {
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = ICONS[item.icon];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-9 items-center gap-2.5 rounded-md px-3 text-body-sm whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-brand-soft font-semibold text-brand'
                    : 'text-ink-muted hover:bg-bg-muted hover:text-ink'
                }`}
              >
                <Icon width={17} height={17} />
                {item.label}
                {item.count ? (
                  <span className="ml-auto rounded-full bg-accent px-1.5 text-caption font-semibold text-on-accent tabular-nums">
                    {item.count > 99 ? '99+' : item.count}
                    <span className="sr-only"> waiting</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
