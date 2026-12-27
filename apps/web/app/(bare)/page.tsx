import { CategoryGrid } from '@/components/directory';
import { CheckCircleIcon, PhoneIcon, SearchIcon } from '@/components/icons';
import { IntentLink } from '@/components/intent-link';
import { SearchBox } from '@/components/search-box';
import { Container, SectionHeading } from '@/components/ui';
import { getHome, getHomeContent } from '@/lib/api';
import { site } from '@/lib/site';
import { formatCount, roundCount } from '@/lib/format';

export const revalidate = 3600;

const EVENT_CATEGORY_LABEL: Record<string, string> = {
  HACKATHON: 'Technology',
  COMPETITION: 'Competition',
  EXHIBITION: 'Exhibition',
  COLLEGE_FEST: 'College Fest',
  WORKSHOP: 'Workshop',
  SEMINAR: 'Seminar',
  OTHER: 'Event',
};

const ANNOUNCEMENT_TAG_BG: Record<string, string> = {
  EXAMS: 'bg-[#FFD08A]',
  ADMISSIONS: 'bg-[#CBE3E0]',
  SCHOLARSHIPS: 'bg-[#CBE3E0]',
  RESULTS: 'bg-[#CBE3E0]',
  DEADLINE: 'bg-[#CBE3E0]',
  NEW: 'bg-[#CBE3E0]',
  GENERAL: 'bg-bg-muted',
};

function formatEventDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export default async function HomePage() {
  const [home, content] = await Promise.all([getHome(), getHomeContent()]);
  const popular = [...home.categories].sort((a, b) => b.count - a.count).slice(0, 4);

  return (
    <>
      {/* ── S2: Hero ── */}
      <section className="bg-[#CBE3E0] relative z-[3]">
        <Container className="grid items-end gap-5 sm:grid-cols-2" style={{ padding: 0 }}>
          <div className="px-8 pb-24 pt-12 sm:pb-24 sm:pt-[50px]">
            <h1 className="text-[clamp(42px,5.5cqw,80px)] font-extrabold leading-[0.96] tracking-[-0.035em] text-ink">
              Find the Right Place to Learn
            </h1>
            <p className="mt-5 max-w-lg text-[15.5px] text-[#43605F]">
              {formatCount(home.totalListings, 'school, college and coaching centre', 'schools, colleges and coaching centres')}{' '}
              in {home.city.name}. Search and compare, then contact them directly.
            </p>
          </div>
          <div className="hidden h-[320px] sm:block" aria-hidden="true">
            <div className="h-full w-full bg-gradient-to-b from-[#CBE3E0] to-[#9CC7C2]" />
          </div>
        </Container>
      </section>

      {/* Floating search bar */}
      <Container className="relative z-[4] -mt-[62px] mb-[-74px]">
        <div className="rounded-[20px] bg-white p-4 shadow-[0_18px_50px_rgba(13,59,62,0.22)] sm:p-[18px]">
          <SearchBox size="lg" />
          {popular.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 pt-2.5">
                {popular.map((item) => (
                  <IntentLink key={item.slug} href={item.path} className="inline-flex min-h-[40px] items-center rounded-[20px] border border-[#A9C4C1] px-3.5 text-[15px] hover:bg-[#FFE9CB]">
                    {item.name}
                  </IntentLink>
                ))}
              </div>
            </div>
          )}
        </div>
      </Container>

      {/* ── S3: Carousel ── */}
      <section className="pt-0">
        <Container className="pt-[112px]">
          <div className="relative min-h-[520px] overflow-hidden rounded-[24px]">
            {content.banners.length > 0 && (
              <>
                <div className="absolute inset-0 bg-gradient-to-br from-brand to-[#2F7F80]" />
                <div className="relative z-10 flex min-h-[520px] items-center px-8 py-14 sm:px-[max(32px,calc((100%-1256px)/2))]">
                  <div className="rounded-[24px] bg-white p-9 shadow-[16px_16px_0_#FF9F1C] sm:max-w-[480px]">
                    <span className="inline-flex rounded-full bg-bg-muted px-3.5 py-1 text-caption font-bold text-[#43605F]">{content.banners[0].subtitle}</span>
                    <h2 className="mt-3 text-[52px] font-extrabold leading-[1] tracking-[-0.035em] text-ink">{content.banners[0].title}</h2>
                    <p className="mt-3 text-[15.5px] text-[#43605F]">{content.banners[0].description}</p>
                    {content.banners[0].ctaText && content.banners[0].ctaUrl && (
                      <IntentLink href={content.banners[0].ctaUrl} className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-[26px] bg-accent px-5 font-bold text-on-accent hover:brightness-95">
                        {content.banners[0].ctaText} <span aria-hidden="true">&rarr;</span>
                      </IntentLink>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </Container>
      </section>

      <Container>
        {/* ── S4: Categories ── */}
        <section id="categories" className="mt-[72px]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <SectionHeading>Browse Education Categories</SectionHeading>
            <IntentLink href={`/${site.defaultCity}/`} className="inline-flex min-h-[44px] items-center gap-1.5 font-bold text-brand">
              Search all <span aria-hidden="true">&rarr;</span>
            </IntentLink>
          </div>
          <CategoryGrid items={home.categories} />
        </section>

        {/* ── S6: Localities ── */}
        {home.areas.length > 0 && (
          <section id="localities" className="mt-[72px]">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
              <SectionHeading>Explore by Locality</SectionHeading>
            </div>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              {home.areas.map((area) => (
                <IntentLink key={area.slug} href={area.path} className="group overflow-hidden rounded-[18px] border border-[#BCD0CE] text-[15px] text-[#43605F] hover:border-brand">
                  <div className="h-24 bg-bg-subtle" />
                  <span className="flex items-center justify-between gap-2 p-3 sm:p-4">
                    <span>
                      <strong className="block text-[18px] font-extrabold text-ink" style={{ fontFamily: "'Red Hat Display', sans-serif" }}>{area.name}</strong>
                      <span>{roundCount(area.count)} places</span>
                    </span>
                  </span>
                </IntentLink>
              ))}
            </div>
          </section>
        )}

        {/* ── S5: Featured Institutions ── */}
        <section id="featured" className="mt-[72px]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <SectionHeading>Featured Institutions</SectionHeading>
            <IntentLink href={`/${site.defaultCity}/`} className="inline-flex min-h-[44px] items-center gap-1.5 font-bold text-brand">
              See all <span aria-hidden="true">&rarr;</span>
            </IntentLink>
          </div>
          <p className="mb-6 text-[15.5px] text-[#43605F]">Top-rated and verified institutions across {site.defaultCityName}.</p>
          <div className="grid gap-5 md:grid-cols-3">
            {content.featured.map((inst) => (
              <div key={inst.id} className="relative pb-0">
                <div className="h-[290px] overflow-hidden rounded-[22px] bg-bg-subtle" />
                <div className="relative mx-4 -mt-[92px] flex flex-col gap-1.5 rounded-[18px] bg-white p-5 shadow-[0_12px_34px_rgba(13,59,62,0.16)] text-[15.5px]">
                  <span className="absolute -top-4 left-[18px] rounded-[14px] bg-brand px-3.5 py-[5px] text-[13.5px] font-bold text-on-brand">
                    {inst.boards[0]?.board.shortName ?? inst.primaryCategory.singular}
                  </span>
                  <h3 className="text-[25px] font-extrabold tracking-[-0.02em] text-ink">{inst.name}</h3>
                  <p className="text-[#43605F]">{inst.primaryCategory.singular} &middot; {inst.area.name}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <IntentLink href={`/${site.defaultCity}/${inst.slug}/`} className="font-bold text-brand underline underline-offset-[5px]">View details</IntentLink>
                    <IntentLink href={`/${site.defaultCity}/${inst.slug}/`} className="inline-flex min-h-[46px] items-center rounded-[26px] bg-accent px-5 font-semibold text-on-accent">Enquire</IntentLink>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </Container>

      {/* ── S7: Events ── */}
      <section id="events" className="mt-[76px] bg-brand py-[72px] text-white">
        <Container>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <SectionHeading><span className="text-white">Upcoming Events &amp; Hackathons</span></SectionHeading>
          </div>
          <div className="mb-[22px] flex flex-wrap gap-2">
            <span className="inline-flex min-h-[44px] items-center rounded-[22px] border border-transparent bg-accent px-4 text-[15px] font-bold text-on-accent">All</span>
            {['Hackathons', 'Competitions', 'Exhibitions', 'College Fests'].map((f) => (
              <span key={f} className="inline-flex min-h-[44px] items-center rounded-[22px] border border-[#4E7F80] px-4 text-[15px]">{f}</span>
            ))}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {content.events.map((ev) => (
              <div key={ev.id} className="grid grid-cols-[150px_1fr] gap-[18px] overflow-hidden rounded-[20px] bg-white p-3 text-ink max-sm:grid-cols-1">
                <div className="relative min-h-[150px] overflow-hidden rounded-[14px] bg-bg-muted">
                  <span className="absolute left-2 top-2 rounded-[10px] bg-white px-2.5 py-1 text-[14px] font-bold">{formatEventDate(ev.startsAt)}</span>
                </div>
                <div className="flex flex-col gap-[5px] py-2 pr-2 max-sm:px-2 max-sm:pb-3">
                  <span className="text-caption font-bold text-[#43605F]">{EVENT_CATEGORY_LABEL[ev.category] ?? ev.category}</span>
                  <h3 className="text-[23px] font-extrabold tracking-[-0.02em]">{ev.title}</h3>
                  <IntentLink href={ev.ctaUrl ?? '#'} className="mt-auto font-bold underline underline-offset-[5px]">View details</IntentLink>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <Container>
        {/* ── S8: Announcements ── */}
        <section id="announcements" className="mt-[72px]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <SectionHeading>Education Announcements</SectionHeading>
          </div>
          <p className="mb-6 text-[15.5px] text-[#43605F]">Exam dates, admission deadlines and scholarship updates for {site.defaultCityName}.</p>
          <div className="grid gap-5 lg:grid-cols-[8fr_4fr]">
            <div className="overflow-hidden rounded-[22px] border border-[#BCD0CE] px-6">
              {content.announcements.map((ann, i) => (
                <IntentLink key={ann.id} href={ann.sourceUrl ?? '#'} className={`grid grid-cols-[auto_1fr_auto] items-center gap-[18px] py-[18px] text-[15.5px] max-sm:grid-cols-[1fr_auto] ${i < content.announcements.length - 1 ? 'border-b border-[#D7E3E1]' : ''}`}>
                  <span className={`min-w-[104px] rounded-[14px] px-3 py-[5px] text-center text-[14px] font-bold ${i === 0 ? ANNOUNCEMENT_TAG_BG.EXAMS : ANNOUNCEMENT_TAG_BG[ann.tag] ?? 'bg-[#CBE3E0]'}`}>{ann.tag.replace('_', ' ')}</span>
                  <span>
                    <strong className="text-[17.5px] text-ink">{ann.title}</strong>
                    {ann.body && <span className="mt-0.5 block text-[15px] text-[#43605F] max-sm:hidden">{ann.body}</span>}
                  </span>
                  <span className="font-bold text-brand">Read</span>
                </IntentLink>
              ))}
            </div>
            <div className="overflow-hidden rounded-[22px] bg-accent">
              <div className="flex flex-col gap-2.5 p-[26px]">
                <h3 className="text-[21px] font-extrabold tracking-[-0.02em] text-on-accent">Stay Updated</h3>
                <p className="text-[15px] text-on-accent/80">Get the latest education news, exam notifications and admission alerts for {site.defaultCityName}.</p>
                <IntentLink href="#" className="mt-2 inline-flex min-h-[46px] w-fit items-center rounded-[26px] bg-brand px-5 font-bold text-on-brand">
                  Learn more
                </IntentLink>
              </div>
              <div className="min-h-[110px] bg-accent/80" />
            </div>
          </div>
        </section>

        {/* ── S9: Special Offers ── */}
        <section id="offers" className="mt-[72px]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <SectionHeading>Special Offers &amp; Discounts</SectionHeading>
          </div>
          <div className="grid gap-[14px] md:grid-cols-3">
            {content.offers.map((offer) => (
              <div key={offer.id} className="grid grid-cols-[1fr_110px] overflow-hidden rounded-[22px] border-2 border-dashed border-brand text-[15.5px] max-sm:grid-cols-1">
                <div className="flex flex-col gap-[7px] p-6">
                  <h3 className="text-[21px] font-extrabold tracking-[-0.02em] text-ink">{offer.title}</h3>
                  <span className="text-[32px] font-extrabold leading-none tracking-[-0.04em] text-[#A53B0A]" style={{ fontFamily: "'Red Hat Display', sans-serif" }}>{offer.discount}</span>
                  <p className="text-[#43605F]">{offer.description}</p>
                  <IntentLink href={offer.ctaUrl ?? '#'} className="mt-1.5 font-bold underline underline-offset-[5px]">Enquire now</IntentLink>
                </div>
                <div className="bg-bg-subtle max-sm:order-first max-sm:h-28" />
              </div>
            ))}
          </div>
        </section>

        {/* ── S10: Recently Added ── */}
        <section id="recent" className="mt-[72px]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <SectionHeading>Recently Added Institutions</SectionHeading>
            <IntentLink href={`/${site.defaultCity}/`} className="inline-flex min-h-[44px] items-center gap-1.5 text-[15.5px] text-[#43605F]">
              View all <span aria-hidden="true">&rarr;</span>
            </IntentLink>
          </div>
          <div className="grid auto-cols-[calc((100%-42px)/4)] grid-flow-col gap-[14px] overflow-x-auto pb-3.5" style={{ scrollSnapType: 'x mandatory' }}>
            {content.recent.map((r) => (
              <IntentLink key={r.id} href={`/${site.defaultCity}/${r.slug}/`} className="flex flex-col gap-3 rounded-[18px] bg-[#EDF4F3] p-[18px] text-[15px] text-[#43605F]" style={{ scrollSnapAlign: 'start' }}>
                <span className="self-start rounded-[10px] bg-brand px-2.5 py-[3px] text-[13.5px] font-bold text-on-brand">{r.primaryCategory.singular}</span>
                <div className="h-[120px] overflow-hidden rounded-[12px] bg-bg-subtle" />
                <h3 className="text-[21px] font-extrabold tracking-[-0.02em] text-ink">{r.name}</h3>
                <span>{r.area.name}</span>
              </IntentLink>
            ))}
          </div>
        </section>

        {/* ── S11: Why Us ── */}
        <section id="why" className="mt-[72px]">
          <div className="mb-6">
            <SectionHeading>Why {site.name}?</SectionHeading>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <WhyCard icon={<SearchIcon width={28} height={28} />} title="Discover">
              Search across {roundCount(home.totalListings)} schools, colleges, coaching centres and more in one place.
            </WhyCard>
            <WhyCard icon={<CheckCircleIcon width={28} height={28} />} title="Compare">
              Compare fees, boards, facilities and ratings side by side before you decide.
            </WhyCard>
            <WhyCard icon={<PhoneIcon width={28} height={28} />} title="Connect">
              Call, WhatsApp or visit any institution directly — no sign-up, no middlemen.
            </WhyCard>
          </div>
        </section>

        {/* ── S12: CTA — Reach More Students ── */}
        <section id="list" className="mt-[72px] overflow-hidden rounded-[28px] bg-brand text-white">
          <div className="grid items-stretch sm:grid-cols-[7fr_5fr]">
            <div className="flex flex-col items-start gap-4 p-[54px] max-sm:p-[30px_22px]">
              <h2 className="text-[clamp(44px,5.4cqw,76px)] font-extrabold leading-[1.06] tracking-[-0.035em]">
                Reach More Students
              </h2>
              <p className="max-w-md text-[15.5px] text-white/85">
                Promote your institution and receive enquiries. Get featured on {site.name} and reach thousands of parents and students searching for education in {site.defaultCityName}.
              </p>
              <div className="mt-2 flex flex-wrap gap-2.5">
                <IntentLink href="#enquiry" className="inline-flex min-h-[46px] items-center gap-2 rounded-[26px] bg-accent px-5 font-bold text-on-accent hover:brightness-95">
                  Register Your Institution
                </IntentLink>
                <IntentLink href={`/${site.defaultCity}/`} className="inline-flex min-h-[46px] items-center gap-2 rounded-[26px] border border-current px-5 font-bold text-white">
                  Advertise With Us
                </IntentLink>
              </div>
            </div>
            <div className="hidden sm:block" aria-hidden="true">
              <div className="h-full min-h-[260px] bg-white/10" style={{ clipPath: 'ellipse(100% 110% at 100% 50%)' }} />
            </div>
          </div>
        </section>

        {/* ── S13: General Enquiry Form ── */}
        <section id="enquiry" className="mt-[72px]">
          <div className="grid overflow-hidden rounded-[28px] border border-[#BCD0CE] sm:grid-cols-[5fr_7fr]">
            <div className="flex flex-col gap-3 bg-[#CBE3E0] p-11 max-sm:p-7">
              <h2 className="text-[clamp(32px,3.4cqw,46px)] font-extrabold leading-[1.06] tracking-[-0.035em] text-ink">General Enquiry</h2>
              <p className="text-[15.5px] text-[#43605F]">
                Looking for a specific institution or service? Fill in this form and we&rsquo;ll get back to you.
              </p>
              <div className="mt-5 flex-1 min-h-[200px] rounded-[18px] bg-bg-subtle max-sm:min-h-[120px]" />
            </div>
            <div className="p-11 max-sm:p-7">
              <form className="grid grid-cols-2 gap-x-4 gap-y-5 text-[15px] font-semibold max-sm:grid-cols-1">
                <label className="flex flex-col gap-1.5">
                  Name <em className="text-[14px] font-semibold text-[#A62B12] not-italic">*</em>
                  <input type="text" required className="min-h-[48px] rounded-[14px] border border-[#7E9A98] bg-white px-3 outline-none focus:border-brand" />
                </label>
                <label className="flex flex-col gap-1.5">
                  Gmail or other email <em className="text-[14px] font-semibold text-[#A62B12] not-italic">*</em>
                  <input type="email" required className="min-h-[48px] rounded-[14px] border border-[#7E9A98] bg-white px-3 outline-none focus:border-brand" />
                </label>
                <label className="flex flex-col gap-1.5">
                  Phone
                  <input type="tel" className="min-h-[48px] rounded-[14px] border border-[#7E9A98] bg-white px-3 outline-none focus:border-brand" />
                </label>
                <label className="flex flex-col gap-1.5">
                  Category
                  <select className="min-h-[48px] rounded-[14px] border border-[#7E9A98] bg-white px-3 outline-none focus:border-brand">
                    <option value="">Select…</option>
                    <option>Schools</option>
                    <option>Colleges</option>
                    <option>Coaching</option>
                    <option>Training</option>
                    <option>Tutors</option>
                    <option>Hostels</option>
                    <option>Study Abroad</option>
                    <option>Other</option>
                  </select>
                </label>
                <label className="col-span-full flex flex-col gap-1.5">
                  Message
                  <textarea rows={4} className="rounded-[14px] border border-[#7E9A98] bg-white p-3 outline-none focus:border-brand" />
                </label>
                <div className="col-span-full my-2 flex items-start gap-2.5 text-[15px] font-normal">
                  <input type="checkbox" required className="mt-1 h-5 w-5 shrink-0" />
                  <span className="text-[14px] font-semibold text-[#A62B12]">I agree to the terms and conditions and privacy policy.</span>
                </div>
                <div className="col-span-full mt-3">
                  <button type="submit" className="inline-flex min-h-[46px] items-center rounded-[26px] bg-accent px-8 font-bold text-on-accent hover:brightness-95">
                    Send Enquiry
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>

        {/* ── Other Cities ── */}
        {home.cities.length > 1 && (
          <section aria-labelledby="cities" className="mt-[72px]">
            <SectionHeading id="cities">Other Cities</SectionHeading>
            <ul className="mt-5 flex flex-wrap gap-3">
              {home.cities
                .filter((city) => city.slug !== home.city.slug)
                .map((city) => (
                  <li key={city.slug}>
                    <IntentLink href={`/${city.slug}/`} className="font-semibold text-brand hover:underline">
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

function WhyCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[64px_1fr] gap-[18px] rounded-[22px] border border-[#BCD0CE] p-7 text-[16px]">
      <i className="flex h-16 w-16 items-center justify-center rounded-full bg-accent">
        <span className="text-on-accent">{icon}</span>
      </i>
      <div>
        <h3 className="mb-[5px] text-[27px] font-extrabold tracking-[-0.02em] text-ink">{title}</h3>
        <p className="text-[#43605F]">{children}</p>
      </div>
    </div>
  );
}
