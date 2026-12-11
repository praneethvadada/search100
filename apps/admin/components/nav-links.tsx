'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HomeIcon, ListIcon, UserIcon, UsersIcon } from './icons';

export interface NavItem {
  href: string;
  label: string;
  icon: 'home' | 'list' | 'users' | 'user';
}

const ICONS = { home: HomeIcon, list: ListIcon, users: UsersIcon, user: UserIcon };

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="overflow-x-auto px-2 pb-2 lg:px-3 lg:py-2">
      <ul className="flex gap-1 lg:flex-col">
        {items.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = ICONS[item.icon];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-9 items-center gap-2.5 rounded-md px-3 text-body-sm whitespace-nowrap transition-colors ${
                  active ? 'bg-brand-soft font-semibold text-brand' : 'text-ink-muted hover:bg-bg-muted hover:text-ink'
                }`}
              >
                <Icon width={17} height={17} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
