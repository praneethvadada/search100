import { site } from '@/lib/site';
import { LogoMark } from './icons';
import { IntentLink } from './intent-link';
import { SearchBox } from './search-box';
import { Container } from './ui';

export function SiteHeader({ withSearch = true, tone = 'light' }: { withSearch?: boolean; tone?: 'light' | 'brand' }) {
  const onBrand = tone === 'brand';
  return (
    <header className="sticky top-0 z-20 bg-white shadow-[0_1px_0_var(--color-line)]">
      <div className="bg-brand text-white max-lg:hidden">
        <Container className="flex items-center justify-between gap-4 py-2 text-body-sm">
          <span>Search and compare schools, colleges and coaching centres across {site.defaultCityName}</span>
          <div className="flex items-center gap-5">
            {site.ownerUrl && (
              <a href={`${site.ownerUrl}/register`} className="inline-flex items-center hover:underline">
                List your institution
              </a>
            )}
          </div>
        </Container>
      </div>
      <Container className="grid grid-cols-[auto_1fr_auto] items-center gap-7 py-3 max-lg:grid-cols-[1fr_auto]">
        <IntentLink
          href="/"
          className="flex items-center gap-2.5 text-[20px] font-bold text-ink"
          aria-label={`${site.name} home`}
        >
          <LogoMark className="h-20 w-20" />
          <span>
            <span className="text-brand">Hyderabad</span>
            <span className="text-accent">edu</span>
            <span className="text-brand">.in</span>
          </span>
        </IntentLink>
        {withSearch && (
          <div className="max-lg:hidden">
            <SearchBox />
          </div>
        )}
        <nav aria-label="Main" className="flex items-center gap-2 text-body-sm font-semibold">
          <IntentLink
            href={`/${site.defaultCity}/`}
            className="rounded-full bg-accent px-5 py-2.5 font-bold text-on-accent hover:brightness-95"
          >
            Explore {site.defaultCityName}
          </IntentLink>
        </nav>
      </Container>
      <Container className="flex items-center gap-2 overflow-x-auto pb-3 text-[15.5px] font-semibold max-lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {NAV.map((item) => (
          <IntentLink
            key={item.href}
            href={item.href}
            className="rounded-full px-4 py-2 text-ink-muted hover:bg-bg-subtle"
          >
            {item.label}
          </IntentLink>
        ))}
      </Container>
    </header>
  );
}

const NAV = [
  { label: 'Schools', href: `/${site.defaultCity}/schools/` },
  { label: 'Colleges', href: `/${site.defaultCity}/junior-colleges/` },
  { label: 'Coaching', href: `/${site.defaultCity}/coaching-centres/` },
  { label: 'Preschools', href: `/${site.defaultCity}/preschools/` },
  { label: 'Hostels', href: `/${site.defaultCity}/hostels/` },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 bg-bg-subtle">
      <Container className="grid gap-8 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <IntentLink href="/" className="flex items-center gap-2.5 text-heading-3 text-ink">
            <LogoMark className="h-16 w-16" />
            <span>
              <span className="text-brand">Hyderabad</span>
              <span className="text-accent">edu</span>
              <span className="text-brand">.in</span>
            </span>
          </IntentLink>
          <p className="mt-4 max-w-sm text-body-sm text-ink-muted">
            Search and compare schools, colleges, coaching centres, tutors, hostels and study abroad consultants
            across {site.defaultCityName}.
          </p>
        </div>
        <div>
          <p className="text-label font-extrabold text-ink">Categories</p>
          <ul className="mt-3 flex flex-col gap-2 text-body-sm text-ink-muted">
            <li><IntentLink href={`/${site.defaultCity}/schools/`} className="hover:text-brand">Schools</IntentLink></li>
            <li><IntentLink href={`/${site.defaultCity}/junior-colleges/`} className="hover:text-brand">Colleges</IntentLink></li>
            <li><IntentLink href={`/${site.defaultCity}/coaching-centres/`} className="hover:text-brand">Coaching Centres</IntentLink></li>
            <li><IntentLink href={`/${site.defaultCity}/preschools/`} className="hover:text-brand">Preschools</IntentLink></li>
          </ul>
        </div>
        <div>
          <p className="text-label font-extrabold text-ink">Quick Links</p>
          <ul className="mt-3 flex flex-col gap-2 text-body-sm text-ink-muted">
            <li><IntentLink href="/" className="hover:text-brand">Home</IntentLink></li>
            <li><IntentLink href={`/${site.defaultCity}/`} className="hover:text-brand">Browse All</IntentLink></li>
            {site.ownerUrl && (
              <li><a href={`${site.ownerUrl}/register`} className="hover:text-brand">List Your Institution</a></li>
            )}
          </ul>
        </div>
        <div>
          <p className="text-label font-extrabold text-ink">Contact</p>
          <ul className="mt-3 flex flex-col gap-2 text-body-sm text-ink-muted">
            <li>Hyderabad, Telangana</li>
            <li>info@hyderabadedu.in</li>
          </ul>
        </div>
      </Container>
      <Container className="border-t border-line py-4 text-caption text-ink-subtle">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>&copy; {new Date().getFullYear()} Hyderabadedu.in. All rights reserved.</span>
          <span>Fees and admission dates change. Confirm them with the institution before you decide.</span>
        </div>
      </Container>
    </footer>
  );
}
