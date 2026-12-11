import type { InstitutionPage, InstitutionProfile } from '@search100/contracts';
import type { Metadata } from 'next';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import {
  ChatIcon,
  CheckCircleIcon,
  ClockIcon,
  DirectionsIcon,
  GlobeIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
} from '@/components/icons';
import { IntentLink } from '@/components/intent-link';
import { JsonLd } from '@/components/json-ld';
import { ListingCard } from '@/components/listing-card';
import { Monogram, Picture, VideoPlayer } from '@/components/media';
import { MapPanel } from '@/components/map-panel';
import { Breadcrumbs } from '@/components/navigation';
import { ActionLink, Container, SectionHeading } from '@/components/ui';
import { getProfile } from '@/lib/api';
import { categoryTheme, themeStyle } from '@/lib/category-theme';
import { feeRange, formatDate, formatPhone, lowerFirst, sortOpeningHours } from '@/lib/format';
import { directionsHref, hostOf, telHref, whatsappHref } from '@/lib/links';
import { seoMetadata } from '@/lib/seo';
import { absoluteUrl, site } from '@/lib/site';

export const revalidate = 86400;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

const SLUG = /^[a-zA-Z0-9-]{1,160}$/;

async function load(params: Props['params']) {
  const { slug } = await params;
  return SLUG.test(slug) ? getProfile(slug) : ({ type: 'notFound' } as const);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load(params);
  if (page.type === 'notFound') return { title: 'Page not found' };
  if (page.type !== 'institution') return {};
  const cover = page.profile.media.cover ?? page.profile.media.logo;
  return {
    ...seoMetadata(page.seo),
    openGraph: {
      title: page.seo.title,
      description: page.seo.description,
      url: page.seo.canonicalPath,
      type: 'website',
      ...(cover
        ? {
            images: [
              { url: mediaUrl(cover.key, cover.widths), width: cover.width, height: cover.height },
            ],
          }
        : {}),
    },
  };
}

function mediaUrl(key: string, widths: number[]) {
  const width = widths.includes(1280) ? 1280 : widths[widths.length - 1];
  return `${site.mediaUrl}/${key.replace(/\.[^./]+$/, '')}.${width}.webp`;
}

export default async function InstitutionRoute({ params }: Props) {
  const page = await load(params);
  if (page.type === 'redirect')
    return page.permanent ? permanentRedirect(page.to) : redirect(page.to);
  if (page.type === 'notFound') return notFound();
  return <Profile page={page} />;
}

function Profile({ page }: { page: InstitutionPage }) {
  const { profile } = page;
  const { card, contact, address, media } = profile;
  const fullAddress = [address.line, address.city, address.pinCode].filter(Boolean).join(', ');
  const directions = directionsHref(card.lat, card.lng, `${card.name}, ${fullAddress}`);

  const highlights = profile.facts
    .filter((fact) => fact.label !== 'Type')
    .slice(0, card.fees ? 3 : 4);
  const point =
    card.lat !== null && card.lng !== null
      ? [
          {
            id: card.id,
            name: card.name,
            lat: card.lat,
            lng: card.lng,
            directionsHref: directions,
            color: categoryTheme(profile.primaryCategory.slug).strong,
            label: card.initials.slice(0, 1),
          },
        ]
      : [];

  return (
    <div style={themeStyle(profile.primaryCategory.slug)}>
      <section className="bg-(--cat) text-white">
        <Container className="pt-5 pb-8 sm:pb-10">
          <Breadcrumbs items={page.breadcrumbs} onColor />
          <header className="mt-6 flex flex-wrap items-center gap-5 sm:gap-6">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-white sm:h-26 sm:w-26">
              {media.logo ? (
                <Picture
                  image={media.logo}
                  sizes="104px"
                  priority
                  className="h-full w-full object-contain p-1.5"
                />
              ) : (
                <Monogram
                  initials={card.initials}
                  className="h-full w-full bg-white! text-heading-1"
                />
              )}
            </div>
            <div className="min-w-0 flex-1 basis-80">
              <h1 className="text-heading-1 sm:text-display">{card.name}</h1>
              <ul className="mt-3 flex flex-wrap gap-2 text-body-sm font-semibold">
                <li className="rounded-full bg-white/15 px-3 py-1">
                  {profile.primaryCategory.singular} in {address.area}
                </li>
                {card.tags.map((tag) => (
                  <li key={tag} className="rounded-full bg-white/15 px-3 py-1">
                    {tag}
                  </li>
                ))}
                {profile.admissions.open && (
                  <li className="rounded-full bg-white px-3 py-1 text-success">
                    Admissions open
                    {profile.admissions.closesOn &&
                      ` till ${formatDate(profile.admissions.closesOn)}`}
                  </li>
                )}
                {card.verified && (
                  <li className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-ink">
                    <CheckCircleIcon width={15} height={15} className="text-(--cat)" />
                    Checked by our team
                  </li>
                )}
              </ul>
            </div>
          </header>

          <div className="mt-8 grid grid-cols-2 gap-2.5 max-sm:hidden lg:grid-cols-4">
            {contact.phone && (
              <ActionLink href={telHref(contact.phone)} variant="light" size="lg">
                <PhoneIcon width={18} height={18} />
                Call {formatPhone(contact.phone)}
              </ActionLink>
            )}
            {contact.whatsapp && (
              <ActionLink href={whatsappHref(contact.whatsapp)} variant="glass" size="lg" newTab>
                <ChatIcon width={18} height={18} />
                WhatsApp
              </ActionLink>
            )}
            <ActionLink href={directions} variant="glass" size="lg" newTab>
              <DirectionsIcon width={18} height={18} />
              Directions
            </ActionLink>
            {contact.website && (
              <ActionLink href={contact.website} variant="glass" size="lg" newTab>
                <GlobeIcon width={18} height={18} />
                Website
              </ActionLink>
            )}
          </div>
        </Container>
      </section>

      <Container className="py-8 pb-28 sm:pb-8">
        {(card.fees || highlights.length > 0) && (
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {card.fees && (
              <div className="rounded-xl bg-(--cat-soft) p-5">
                <dt className="text-body-sm text-ink-muted">Fees</dt>
                <dd className="mt-1 text-heading-3 text-ink">{feeRange(card.fees)}</dd>
              </div>
            )}
            {highlights.map((fact) => (
              <div key={fact.label} className="rounded-xl bg-(--cat-soft) p-5">
                <dt className="text-body-sm text-ink-muted">{fact.label}</dt>
                <dd className="mt-1 text-heading-3 text-ink">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {card.fees && (
          <p className="mt-2 text-caption text-ink-subtle">
            Fees are indicative. Confirm the current amount with the institution.
          </p>
        )}

        {media.cover && (
          <div className="mt-8 overflow-hidden rounded-2xl">
            <Picture
              image={media.cover}
              sizes="(min-width: 1200px) 1168px, 100vw"
              priority
              className="aspect-cover h-auto w-full object-cover"
            />
          </div>
        )}

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-10">
            {(profile.description ?? profile.shortDescription) && (
              <section aria-labelledby="about">
                <SectionHeading id="about">About</SectionHeading>
                <div className="mt-3 max-w-reading space-y-3 text-body text-ink">
                  {(profile.description ?? profile.shortDescription ?? '')
                    .split(/\n{2,}/)
                    .map((paragraph, i) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                </div>
              </section>
            )}

            <Fees profile={profile} />

            {profile.facilities.length > 0 && (
              <section aria-labelledby="facilities">
                <SectionHeading id="facilities">Facilities</SectionHeading>
                <ul className="mt-4 flex flex-wrap gap-2.5">
                  {profile.facilities.map((facility) => (
                    <li
                      key={facility}
                      className="inline-flex items-center gap-2 rounded-lg bg-bg-muted px-4 py-2.5 text-body-sm font-semibold text-ink"
                    >
                      <CheckCircleIcon width={16} height={16} className="shrink-0 text-(--cat)" />
                      {facility}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {media.gallery.length > 0 && (
              <section aria-labelledby="photos">
                <SectionHeading id="photos">Photos</SectionHeading>
                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {media.gallery.map((image) => (
                    <li key={image.key} className="overflow-hidden rounded-xl">
                      <Picture
                        image={image}
                        sizes="(min-width: 640px) 33vw, 50vw"
                        className="aspect-gallery h-auto w-full object-cover"
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {media.videos.length > 0 && (
              <section aria-labelledby="videos">
                <SectionHeading id="videos">
                  {media.videos.length > 1 ? 'Videos' : 'Video'}
                </SectionHeading>
                <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                  {media.videos.map((video) => (
                    <li key={video.src}>
                      <VideoPlayer video={video} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="space-y-6">
            {point.length > 0 && (
              <MapPanel
                points={point}
                label={`Map showing ${card.name}`}
                className="aspect-gallery"
              />
            )}
            <section aria-labelledby="contact" className="rounded-xl border border-line p-5">
              <h2 id="contact" className="text-heading-3 text-ink">
                Contact and address
              </h2>
              <dl className="mt-3 space-y-3 text-body-sm">
                <ContactRow icon={<MapPinIcon width={16} height={16} />} label="Address">
                  {fullAddress}
                  <br />
                  <a
                    href={directions}
                    target="_blank"
                    rel="noopener"
                    className="font-semibold text-(--cat) hover:underline"
                  >
                    Get directions
                  </a>
                </ContactRow>
                {contact.phone && (
                  <ContactRow icon={<PhoneIcon width={16} height={16} />} label="Phone">
                    <a href={telHref(contact.phone)} className="text-(--cat) hover:underline">
                      {formatPhone(contact.phone)}
                    </a>
                  </ContactRow>
                )}
                {contact.email && (
                  <ContactRow icon={<MailIcon width={16} height={16} />} label="Email">
                    <a
                      href={`mailto:${contact.email}`}
                      className="break-all text-(--cat) hover:underline"
                    >
                      {contact.email}
                    </a>
                  </ContactRow>
                )}
                {contact.website && (
                  <ContactRow icon={<GlobeIcon width={16} height={16} />} label="Website">
                    <a
                      href={contact.website}
                      target="_blank"
                      rel="noopener nofollow"
                      className="break-all text-(--cat) hover:underline"
                    >
                      {hostOf(contact.website)}
                    </a>
                  </ContactRow>
                )}
                {profile.openingHours && Object.keys(profile.openingHours).length > 0 && (
                  <ContactRow icon={<ClockIcon width={16} height={16} />} label="Hours">
                    <ul>
                      {sortOpeningHours(profile.openingHours).map(([days, hours]) => (
                        <li key={days}>
                          <span className="text-ink-muted">{days}:</span> {hours}
                        </li>
                      ))}
                    </ul>
                  </ContactRow>
                )}
              </dl>
              {Object.keys(contact.social).length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-3 border-t border-line pt-3 text-body-sm">
                  {Object.entries(contact.social).map(([network, url]) => (
                    <li key={network}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener nofollow"
                        className="font-semibold text-(--cat) capitalize hover:underline"
                      >
                        {network}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {profile.facts.length > 0 && (
              <section aria-labelledby="facts" className="rounded-xl border border-line p-5">
                <h2 id="facts" className="text-heading-3 text-ink">
                  Key facts
                </h2>
                <dl className="mt-3 divide-y divide-line text-body-sm">
                  {profile.facts.map((fact) => (
                    <div key={fact.label} className="flex justify-between gap-4 py-2">
                      <dt className="text-ink-muted">{fact.label}</dt>
                      <dd className="text-right font-semibold text-ink">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <Verification profile={profile} />

            {site.ownerUrl && (
              <p className="px-1 text-body-sm text-ink-muted">
                Run {card.name}?{' '}
                <a
                  href={`${site.ownerUrl}/claim?q=${encodeURIComponent(card.name)}`}
                  rel="nofollow"
                  className="font-semibold text-(--cat) hover:underline"
                >
                  Update this listing
                </a>
              </p>
            )}
          </aside>
        </div>

        {page.nearby.length > 0 && (
          <section aria-labelledby="nearby" className="mt-14">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <SectionHeading id="nearby">
                More {lowerFirst(profile.primaryCategory.name)} near {address.area}
              </SectionHeading>
              <IntentLink
                href={`/${card.city.slug}/${card.area.slug}/${profile.primaryCategory.slug}/`}
                className="text-body-sm font-semibold text-(--cat) hover:underline"
              >
                See all in {address.area}
              </IntentLink>
            </div>
            <ul className="mt-4 grid gap-4 lg:grid-cols-2">
              {page.nearby.map((nearby) => (
                <li key={nearby.id}>
                  <ListingCard card={nearby} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>

      {/* Phones: the three actions people come for stay within thumb reach. */}
      <nav
        aria-label="Contact"
        className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-line bg-bg/95 p-3 backdrop-blur sm:hidden"
      >
        {contact.phone && (
          <ActionLink
            href={telHref(contact.phone)}
            variant="primary"
            size="md"
            className="flex-1 bg-(--cat)! hover:brightness-95"
          >
            <PhoneIcon width={16} height={16} />
            Call
          </ActionLink>
        )}
        {contact.whatsapp && (
          <ActionLink href={whatsappHref(contact.whatsapp)} size="md" newTab className="flex-1">
            <ChatIcon width={16} height={16} />
            WhatsApp
          </ActionLink>
        )}
        <ActionLink href={directions} size="md" newTab className="flex-1">
          <DirectionsIcon width={16} height={16} />
          Directions
        </ActionLink>
      </nav>

      <JsonLd data={structuredData(page)} />
    </div>
  );
}

function ContactRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <dt className="mt-0.5 shrink-0 text-ink-subtle">
        {icon}
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  );
}

function Fees({ profile }: { profile: InstitutionProfile }) {
  const fees = profile.card.fees;
  const courses = profile.courses;
  // Without a course list, the fee tile at the top already says it all.
  if (courses.length === 0) return null;
  return (
    <section aria-labelledby="fees">
      <SectionHeading id="fees">{courses.length > 0 ? 'Courses and fees' : 'Fees'}</SectionHeading>
      {fees && <p className="mt-3 text-title text-ink">{feeRange(fees)}</p>}
      {courses.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-body-sm">
            <thead className="bg-bg-subtle text-label text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Course
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Duration
                </th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  Fees
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {courses.map((course) => (
                <tr key={course.slug}>
                  <th scope="row" className="px-4 py-2.5 font-semibold text-ink">
                    {course.name}
                  </th>
                  <td className="px-4 py-2.5 text-ink-muted">
                    {course.durationMonths ? duration(course.durationMonths) : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-ink">
                    {course.fees ? feeRange(course.fees) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-caption text-ink-subtle">
        Fees are indicative. Confirm the current amount with the institution.
      </p>
    </section>
  );
}

function duration(months: number): string {
  if (months % 12 === 0) return `${months / 12} year${months === 12 ? '' : 's'}`;
  return `${months} month${months === 1 ? '' : 's'}`;
}

function Verification({ profile }: { profile: InstitutionProfile }) {
  const { verified, verifiedAt, lastCheckedAt } = profile.verification;
  return (
    <section
      aria-label="About this listing"
      className="rounded-xl bg-(--cat-soft) p-5 text-body-sm text-ink-muted"
    >
      {verified ? (
        <p className="flex gap-2">
          <CheckCircleIcon width={16} height={16} className="mt-0.5 shrink-0 text-(--cat)" />
          <span>
            Our team verified this listing{verifiedAt ? ` on ${formatDate(verifiedAt)}` : ''}.
            {lastCheckedAt && verifiedAt !== lastCheckedAt
              ? ` Details last checked ${formatDate(lastCheckedAt)}.`
              : ''}
          </span>
        </p>
      ) : (
        <p>
          Not yet verified by our team
          {lastCheckedAt ? `; details last checked ${formatDate(lastCheckedAt)}` : ''}. Please
          confirm with the institution before you visit.
        </p>
      )}
    </section>
  );
}

function structuredData(page: InstitutionPage) {
  const { profile } = page;
  const { card, contact, address, media } = profile;
  const image = media.cover ?? media.logo;
  const sameAs = [contact.website, ...Object.values(contact.social)].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': profile.schemaType,
    '@id': `${absoluteUrl(page.seo.canonicalPath)}#organization`,
    name: card.name,
    url: absoluteUrl(page.seo.canonicalPath),
    ...(profile.shortDescription ? { description: profile.shortDescription } : {}),
    ...(contact.phone ? { telephone: contact.phone } : {}),
    ...(contact.email ? { email: contact.email } : {}),
    ...(image ? { image: mediaUrl(image.key, image.widths) } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: address.line,
      addressLocality: address.city,
      addressRegion: address.state,
      ...(address.pinCode ? { postalCode: address.pinCode } : {}),
      addressCountry: 'IN',
    },
    ...(card.lat !== null && card.lng !== null
      ? { geo: { '@type': 'GeoCoordinates', latitude: card.lat, longitude: card.lng } }
      : {}),
  };
}
