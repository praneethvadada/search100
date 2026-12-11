import { CategoryGrid } from '@/components/directory';
import { CheckCircleIcon, PhoneIcon, ShieldIcon } from '@/components/icons';
import { IntentLink } from '@/components/intent-link';
import { SearchBox } from '@/components/search-box';
import { Container, SectionHeading } from '@/components/ui';
import { getHome } from '@/lib/api';
import { formatCount, roundCount } from '@/lib/format';

export const revalidate = 3600;

export default async function HomePage() {
  const home = await getHome();
  const popular = [...home.categories].sort((a, b) => b.count - a.count).slice(0, 4);

  return (
    <>
      <section className="bg-brand text-white">
        <Container className="pt-10 pb-24 sm:pt-16 sm:pb-28">
          <h1 className="max-w-3xl text-heading-1 sm:text-display">
            Find a great place to learn, close to home.
          </h1>
          <p className="mt-4 max-w-2xl text-title font-normal text-white/85">
            {formatCount(
              home.totalListings,
              'school, college and coaching centre',
              'schools, colleges and coaching centres',
            )}{' '}
            in {home.city.name}, each one checked by a real person. No sign-up, ever.
          </p>
          <div className="mt-8 max-w-2xl">
            <SearchBox size="lg" />
          </div>
          {popular.length > 0 && (
            <ul className="mt-5 flex flex-wrap items-center gap-2 text-body-sm">
              <li className="mr-1 text-white/80">Popular:</li>
              {popular.map((item) => (
                <li key={item.slug}>
                  <IntentLink
                    href={item.path}
                    className="inline-flex rounded-full bg-white/15 px-3.5 py-1.5 font-semibold text-white hover:bg-white/25"
                  >
                    {item.name}
                  </IntentLink>
                </li>
              ))}
            </ul>
          )}
        </Container>
      </section>

      <Container>
        <section aria-label="Categories" className="-mt-14">
          <CategoryGrid items={home.categories} raised />
        </section>

        {home.areas.length > 0 && (
          <section aria-labelledby="areas" className="mt-16">
            <SectionHeading id="areas">Pick your area</SectionHeading>
            <ul className="mt-5 flex flex-wrap gap-2.5">
              {home.areas.map((area) => (
                <li key={area.slug}>
                  <IntentLink
                    href={area.path}
                    className="inline-flex items-baseline gap-2 rounded-full bg-bg-muted px-4 py-2.5 text-body-sm font-semibold text-ink hover:bg-brand-soft hover:text-brand"
                  >
                    {area.name}
                    <span className="text-caption text-ink-subtle">{roundCount(area.count)}</span>
                  </IntentLink>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Why use this site" className="mt-16 grid gap-4 md:grid-cols-3">
          <Pledge
            icon={<CheckCircleIcon width={22} height={22} />}
            tone="bg-brand-soft"
            title="Checked by people"
          >
            Our team calls every place and confirms boards, fees and timings before it goes live.
          </Pledge>
          <Pledge
            icon={<PhoneIcon width={22} height={22} />}
            tone="bg-accent-soft"
            title="Talk to them directly"
          >
            Call, WhatsApp or get directions from the listing. No middlemen and no forms.
          </Pledge>
          <Pledge
            icon={<ShieldIcon width={22} height={22} />}
            tone="bg-success-soft"
            title="Private by design"
          >
            No accounts, no tracking cookies. We never ask for your name or number.
          </Pledge>
        </section>

        {home.cities.length > 1 && (
          <section aria-labelledby="cities" className="mt-16">
            <SectionHeading id="cities">Other cities</SectionHeading>
            <ul className="mt-4 flex flex-wrap gap-3">
              {home.cities
                .filter((city) => city.slug !== home.city.slug)
                .map((city) => (
                  <li key={city.slug}>
                    <IntentLink
                      href={`/${city.slug}/`}
                      className="font-semibold text-brand hover:underline"
                    >
                      {city.name}
                    </IntentLink>{' '}
                    <span className="text-caption text-ink-subtle">{roundCount(city.count)}</span>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}

function Pledge({
  icon,
  tone,
  title,
  children,
}: {
  icon: React.ReactNode;
  tone: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex gap-4 rounded-xl p-6 ${tone}`}>
      <span className="mt-0.5 shrink-0 text-ink">{icon}</span>
      <div>
        <h2 className="text-title text-ink">{title}</h2>
        <p className="mt-1 text-body-sm text-ink-muted">{children}</p>
      </div>
    </div>
  );
}
