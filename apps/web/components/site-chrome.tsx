import { site } from '@/lib/site';
import { LogoMark, ShieldIcon } from './icons';
import { IntentLink } from './intent-link';
import { SearchBox } from './search-box';
import { Container } from './ui';

export function SiteHeader({ withSearch = true, tone = 'light' }: { withSearch?: boolean; tone?: 'light' | 'brand' }) {
  const onBrand = tone === 'brand';
  return (
    <header className={onBrand ? 'bg-brand text-white' : 'border-b border-line bg-bg'}>
      <Container className="flex flex-wrap items-center gap-x-6 gap-y-3 py-3">
        <IntentLink
          href="/"
          className={`flex items-center gap-2 rounded-md text-heading-3 font-extrabold ${onBrand ? 'text-white' : 'text-ink'}`}
          aria-label={`${site.name} home`}
        >
          <LogoMark className="h-9 w-9" />
          <span>{site.name}</span>
        </IntentLink>
        {withSearch && (
          <div className="order-last w-full md:order-none md:w-auto md:max-w-xl md:flex-1">
            <SearchBox />
          </div>
        )}
        <nav aria-label="Main" className="ml-auto flex flex-wrap gap-1 text-body-sm font-semibold">
          {NAV.map((item) => (
            <IntentLink
              key={item.href}
              href={item.href}
              className={`rounded-full px-3.5 py-2 max-sm:hidden ${onBrand ? 'text-white hover:bg-white/15' : 'text-ink-muted hover:bg-brand-soft hover:text-brand'}`}
            >
              {item.label}
            </IntentLink>
          ))}
          <IntentLink
            href={`/${site.defaultCity}/`}
            className={`rounded-full px-3.5 py-2 ${onBrand ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-brand-soft text-brand hover:bg-bg-muted'}`}
          >
            {site.defaultCityName}
          </IntentLink>
        </nav>
      </Container>
    </header>
  );
}

const NAV = [
  { label: 'Schools', href: `/${site.defaultCity}/schools/` },
  { label: 'Colleges', href: `/${site.defaultCity}/junior-colleges/` },
  { label: 'Coaching', href: `/${site.defaultCity}/coaching-centres/` },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-bg-subtle">
      <Container className={`grid gap-8 py-10 ${site.ownerUrl ? 'md:grid-cols-[1.2fr_1fr_1fr]' : 'md:grid-cols-[1.2fr_1fr]'}`}>
        <div>
          <IntentLink href="/" className="flex items-center gap-2 text-heading-3 text-ink">
            <LogoMark className="h-7 w-7" />
            <span>{site.name}</span>
          </IntentLink>
          <p className="mt-3 max-w-md text-body-sm text-ink-muted">
            A directory of schools, colleges, coaching centres and more in {site.defaultCityName}. Our team adds and
            checks every listing. Contact any institution directly: we never stand in between.
          </p>
        </div>
        {site.ownerUrl && (
          <div className="rounded-xl bg-bg p-5 shadow-sm">
            <p className="text-label text-ink">For institutions</p>
            <p className="mt-2 text-body-sm text-ink-muted">
              Run a school, college or coaching centre? List it free, or keep your listing&rsquo;s photos, fees and
              admissions up to date.
            </p>
            <a href={`${site.ownerUrl}/register`} className="mt-3 inline-block text-body-sm font-semibold text-brand hover:underline">
              List your institution
            </a>
          </div>
        )}
        <div className="rounded-xl bg-bg p-5 shadow-sm">
          <p className="flex items-center gap-2 text-label text-ink">
            <ShieldIcon width={16} height={16} className="text-brand" />
            Your privacy
          </p>
          <p className="mt-2 text-body-sm text-ink-muted">
            No sign-up, no tracking cookies and no forms. We don&rsquo;t ask for your name, number or email, and
            &ldquo;near me&rdquo; searches are rounded to about a kilometre and never saved.
          </p>
        </div>
      </Container>
      <Container className="border-t border-line py-4 text-caption text-ink-subtle">
        Fees and admission dates change. Confirm them with the institution before you decide.
      </Container>
    </footer>
  );
}
