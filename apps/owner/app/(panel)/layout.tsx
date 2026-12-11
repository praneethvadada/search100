import type { ReactNode } from 'react';
import { SignOutIcon } from '@/components/icons';
import { Wordmark } from '@/components/logo';
import { NavLinks, type NavItem } from '@/components/nav-links';
import { signOut } from '@/lib/actions';
import { getMe } from '@/lib/api';

const ITEMS: NavItem[] = [
  { href: '/', label: 'Your listings', icon: 'home' },
  { href: '/claim', label: 'Find your listing', icon: 'search' },
  { href: '/listings/new', label: 'Add a new listing', icon: 'plus' },
  { href: '/account', label: 'Account', icon: 'user' },
];

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const me = await getMe();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-brand px-4 py-2 text-on-brand focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 z-30 border-b border-line bg-bg lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex h-14 items-center justify-between gap-3 px-4 lg:h-16 lg:px-5">
          <Wordmark />
          <form action={signOut} className="lg:hidden">
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-label text-ink-muted hover:bg-bg-muted"
            >
              <SignOutIcon width={16} height={16} />
              Sign out
            </button>
          </form>
        </div>
        <NavLinks items={ITEMS} />
        <div className="mt-auto hidden border-t border-line px-5 py-4 lg:block">
          <p className="truncate text-body-sm font-semibold text-ink">{me.name}</p>
          <p className="truncate text-caption text-ink-subtle">{me.email}</p>
          <form action={signOut} className="mt-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 text-label text-ink-muted hover:text-ink"
            >
              <SignOutIcon width={16} height={16} />
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main id="main" className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-page">{children}</div>
      </main>
    </div>
  );
}
