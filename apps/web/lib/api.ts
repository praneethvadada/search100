import type {
  DirectoryPage,
  HomePage,
  InstitutionPageResult,
  SearchResponse,
  SitemapEntry,
} from '@search100/contracts';
import { ALL_TAG, SITEMAP_TAG, pageTags } from '@search100/contracts/cache-tags';
import { cache } from 'react';

const API_URL = (process.env.API_URL ?? 'http://127.0.0.1:4100').replace(/\/$/, '');
const TIMEOUT_MS = 8000;

type Caching = { tags: string[]; revalidate: number } | 'no-store';

async function getJson<T>(path: string, caching: Caching): Promise<T> {
  const response = await fetch(`${API_URL}/v1${path}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...(caching === 'no-store'
      ? { cache: 'no-store' as const }
      : { next: { revalidate: caching.revalidate, tags: caching.tags } }),
  });
  if (!response.ok) throw new Error(`API returned ${response.status} for ${path}`);
  return (await response.json()) as T;
}

const DEMO_HOME: HomePage = {
  city: { name: 'Hyderabad', slug: 'hyderabad' },
  cities: [
    { name: 'Hyderabad', slug: 'hyderabad', count: 2480 },
    { name: 'Secunderabad', slug: 'secunderabad', count: 620 },
    { name: 'Warangal', slug: 'warangal', count: 310 },
  ],
  categories: [
    { name: 'Schools', slug: 'schools', count: 1240, path: '/hyderabad/schools/' },
    { name: 'Junior Colleges', slug: 'junior-colleges', count: 380, path: '/hyderabad/junior-colleges/' },
    { name: 'Coaching Centres', slug: 'coaching-centres', count: 520, path: '/hyderabad/coaching-centres/' },
    { name: 'Preschools', slug: 'preschools', count: 190, path: '/hyderabad/preschools/' },
    { name: 'Degree Colleges', slug: 'degree-colleges', count: 160, path: '/hyderabad/degree-colleges/' },
    { name: 'Computer Training', slug: 'computer-training', count: 95, path: '/hyderabad/computer-training/' },
    { name: 'Language Institutes', slug: 'language-institutes', count: 72, path: '/hyderabad/language-institutes/' },
    { name: 'Hostels', slug: 'hostels', count: 85, path: '/hyderabad/hostels/' },
  ],
  areas: [
    { name: 'Kukatpally', slug: 'kukatpally', count: 180, path: '/hyderabad/kukatpally/' },
    { name: 'Madhapur', slug: 'madhapur', count: 145, path: '/hyderabad/madhapur/' },
    { name: 'Ameerpet', slug: 'ameerpet', count: 210, path: '/hyderabad/ameerpet/' },
    { name: 'Dilsukhnagar', slug: 'dilsukhnagar', count: 165, path: '/hyderabad/dilsukhnagar/' },
    { name: 'Begumpet', slug: 'begumpet', count: 120, path: '/hyderabad/begumpet/' },
    { name: 'Mehdipatnam', slug: 'mehdipatnam', count: 135, path: '/hyderabad/mehdipatnam/' },
    { name: 'Uppal', slug: 'uppal', count: 98, path: '/hyderabad/uppal/' },
    { name: 'Miyapur', slug: 'miyapur', count: 110, path: '/hyderabad/miyapur/' },
    { name: 'LB Nagar', slug: 'lb-nagar', count: 95, path: '/hyderabad/lb-nagar/' },
    { name: 'Tarnaka', slug: 'tarnaka', count: 88, path: '/hyderabad/tarnaka/' },
    { name: 'Secunderabad', slug: 'secunderabad', count: 175, path: '/hyderabad/secunderabad/' },
    { name: 'Himayatnagar', slug: 'himayatnagar', count: 72, path: '/hyderabad/himayatnagar/' },
  ],
  totalListings: 2480,
};

async function tryGetHome(): Promise<HomePage> {
  try {
    return await getJson('/pages/home/', { tags: pageTags('/'), revalidate: 3600 });
  } catch {
    return DEMO_HOME;
  }
}

export const getHome = cache(tryGetHome);

export const getLanding = cache(
  (path: string): Promise<DirectoryPage> =>
    getJson(`/pages/landing/?path=${encodeURIComponent(path)}`, { tags: pageTags(path), revalidate: 3600 }),
);

export const getProfile = cache(
  (slug: string): Promise<InstitutionPageResult> =>
    getJson(`/pages/profile/${encodeURIComponent(slug)}/`, {
      tags: pageTags(`/institution/${slug}/`),
      revalidate: 86_400,
    }),
);

export function getSitemap(): Promise<SitemapEntry[]> {
  return getJson('/sitemap/', { tags: [ALL_TAG, SITEMAP_TAG], revalidate: 21_600 });
}

/** Not kept in the page cache: the API caches searches in Redis, and keeping every query here would grow without limit. */
export function search(query: URLSearchParams): Promise<SearchResponse> {
  return getJson(`/search/?${query.toString()}`, 'no-store');
}

// ── Home page content types ──

export interface Banner {
  id: number;
  title: string;
  subtitle: string | null;
  description: string | null;
  ctaText: string | null;
  ctaUrl: string | null;
  imageKey: string | null;
}

export interface EventItem {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  category: string;
  venue: string | null;
  imageKey: string | null;
  ctaUrl: string | null;
  startsAt: string;
}

export interface Announcement {
  id: number;
  title: string;
  slug: string;
  body: string | null;
  tag: string;
  sourceUrl: string | null;
}

export interface Offer {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  discount: string;
  imageKey: string | null;
  ctaUrl: string | null;
}

export interface FeaturedInstitution {
  id: number;
  name: string;
  slug: string;
  shortDescription: string | null;
  primaryCategory: { name: string; singular: string };
  area: { name: string };
  boards: { board: { shortName: string } }[];
  media: { storageKey: string; variants: unknown }[];
}

export interface RecentInstitution {
  id: number;
  name: string;
  slug: string;
  primaryCategory: { name: string; singular: string };
  area: { name: string };
  media: { storageKey: string; variants: unknown }[];
}

export interface HomeContent {
  banners: Banner[];
  events: EventItem[];
  announcements: Announcement[];
  offers: Offer[];
  featured: FeaturedInstitution[];
  recent: RecentInstitution[];
}

const DEMO_CONTENT: HomeContent = {
  banners: [
    { id: 1, title: 'Discover Your Future', subtitle: 'Admissions 2027\u201328', description: 'Explore top colleges and universities accepting applications now across Hyderabad.', ctaText: 'Explore Now', ctaUrl: '/hyderabad/junior-colleges/', imageKey: null },
    { id: 2, title: 'Hyderabad\u2019s Engineering Colleges', subtitle: 'Engineering', description: 'Compare fee structures, placements and campus facilities of the best engineering colleges.', ctaText: 'Compare colleges', ctaUrl: '/hyderabad/degree-colleges/', imageKey: null },
    { id: 3, title: 'The Right School for Your Child', subtitle: 'Schools', description: 'CBSE, ICSE, State Board and IB schools \u2014 filter by area, fees and facilities.', ctaText: 'Find schools', ctaUrl: '/hyderabad/schools/', imageKey: null },
    { id: 4, title: 'Upgrade Your Career', subtitle: 'Training', description: 'IT training, language courses and professional certifications from verified institutes.', ctaText: 'Browse courses', ctaUrl: '/hyderabad/computer-training/', imageKey: null },
    { id: 5, title: 'Get Ready for the Big Exam', subtitle: 'Coaching', description: 'JEE, NEET, CLAT and competitive exam coaching centres with proven track records.', ctaText: 'Find coaching', ctaUrl: '/hyderabad/coaching-centres/', imageKey: null },
  ],
  events: [
    { id: 1, title: 'Hackathon 2027', slug: 'hackathon-2027', description: 'A 48-hour hackathon open to college students and professionals. Build solutions for education, healthcare and smart-city challenges.', category: 'HACKATHON', venue: 'HICC, Madhapur', imageKey: null, ctaUrl: '#', startsAt: '2027-01-15' },
    { id: 2, title: 'Inter-School Coding Competition', slug: 'coding-competition', description: 'Students from classes 8\u201312 compete in algorithmic problem-solving and app development across three rounds.', category: 'COMPETITION', venue: 'Gachibowli Indoor Stadium', imageKey: null, ctaUrl: '#', startsAt: '2027-01-22' },
    { id: 3, title: 'Science Exhibition \u2014 Birla Centre', slug: 'science-exhibition', description: 'Working models, robotics demos and poster presentations by school students from across Telangana.', category: 'EXHIBITION', venue: 'Birla Science Museum, Naubat Pahad', imageKey: null, ctaUrl: '#', startsAt: '2027-02-05' },
    { id: 4, title: 'OU Engineering College Fest', slug: 'ou-college-fest', description: 'Annual technical and cultural fest with paper presentations, coding contests, workshops and live performances.', category: 'COLLEGE_FEST', venue: 'Osmania University Campus', imageKey: null, ctaUrl: '#', startsAt: '2027-02-12' },
  ],
  announcements: [
    { id: 1, title: 'Entrance examination notifications', slug: 'entrance-exams', body: 'TS EAMCET, ECET and ICET exam dates released for 2027. Check eligibility and apply before the deadline.', tag: 'EXAMS', sourceUrl: null },
    { id: 2, title: 'Scholarship and admission announcements', slug: 'scholarships', body: 'Telangana State scholarships for minority and BC students \u2014 last date to apply is 28 February.', tag: 'ADMISSIONS', sourceUrl: null },
    { id: 3, title: 'Admissions open 2027\u201328', slug: 'admissions-open', body: 'Over 150 schools and colleges in Hyderabad have opened admissions for the new academic year.', tag: 'NEW', sourceUrl: null },
    { id: 4, title: 'Application deadline approaching', slug: 'application-deadline', body: 'CBSE board registration for private candidates closes on 15 January. Submit forms now.', tag: 'DEADLINE', sourceUrl: null },
  ],
  offers: [
    { id: 1, title: 'Technical Training', slug: 'tech-training', description: 'Get 20\u2009% off on full-stack development and data-science courses at selected institutes.', discount: '20% off', imageKey: null, ctaUrl: null },
    { id: 2, title: 'School Admissions', slug: 'school-admissions', description: 'Registration-fee waiver for early-bird admissions at partner schools this January.', discount: 'Fee waiver', imageKey: null, ctaUrl: null },
    { id: 3, title: 'IELTS Coaching', slug: 'ielts-coaching', description: 'Save \u20B92,000 on IELTS and TOEFL preparation batches starting in February.', discount: '\u20B92,000 off', imageKey: null, ctaUrl: null },
  ],
  featured: [
    { id: 1, name: 'Delhi Public School, Miyapur', slug: 'dps-miyapur', shortDescription: 'CBSE school with smart classrooms, sports academy and 98% board-exam pass rate. Classes nursery through XII.', primaryCategory: { name: 'Schools', singular: 'School' }, area: { name: 'Miyapur' }, boards: [{ board: { shortName: 'CBSE' } }], media: [] },
    { id: 2, name: 'Narayana Junior College', slug: 'narayana-jr', shortDescription: 'Top-ranked intermediate college for MPC and BiPC streams. Integrated IIT-JEE and NEET coaching with hostel facility.', primaryCategory: { name: 'Junior Colleges', singular: 'Junior College' }, area: { name: 'Ameerpet' }, boards: [{ board: { shortName: 'Intermediate' } }], media: [] },
    { id: 3, name: 'TIME Institute', slug: 'time-institute', shortDescription: 'Established coaching centre for CAT, GRE, GMAT and bank exams. Weekend and weekday batches with online test series.', primaryCategory: { name: 'Coaching Centres', singular: 'Coaching Centre' }, area: { name: 'Kukatpally' }, boards: [{ board: { shortName: 'CAT / GRE' } }], media: [] },
  ],
  recent: [
    { id: 1, name: 'Oakridge International School', slug: 'oakridge', primaryCategory: { name: 'Schools', singular: 'School' }, area: { name: 'Gachibowli' }, media: [] },
    { id: 2, name: 'Sri Chaitanya College', slug: 'sri-chaitanya', primaryCategory: { name: 'Junior Colleges', singular: 'Junior College' }, area: { name: 'Madhapur' }, media: [] },
    { id: 3, name: 'Brilliant Tutorials', slug: 'brilliant', primaryCategory: { name: 'Coaching Centres', singular: 'Coaching Centre' }, area: { name: 'Dilsukhnagar' }, media: [] },
    { id: 4, name: 'NIIT Technologies', slug: 'niit', primaryCategory: { name: 'Computer Training', singular: 'IT Training' }, area: { name: 'Ameerpet' }, media: [] },
    { id: 5, name: 'Expert English Academy', slug: 'expert-english', primaryCategory: { name: 'Language Institutes', singular: 'Language Institute' }, area: { name: 'Himayatnagar' }, media: [] },
    { id: 6, name: 'Hyderabad Study Hostel', slug: 'hyd-hostel', primaryCategory: { name: 'Hostels', singular: 'Hostel' }, area: { name: 'Tarnaka' }, media: [] },
    { id: 7, name: 'Global Study Consultants', slug: 'global-study', primaryCategory: { name: 'Study Abroad', singular: 'Study Abroad' }, area: { name: 'Begumpet' }, media: [] },
    { id: 8, name: 'CMR Law College', slug: 'cmr-law', primaryCategory: { name: 'Law Colleges', singular: 'Law College' }, area: { name: 'Medchal' }, media: [] },
  ],
};

async function tryGetHomeContent(): Promise<HomeContent> {
  try {
    return await getJson('/pages/home-content/', { tags: pageTags('/'), revalidate: 3600 });
  } catch {
    return DEMO_CONTENT;
  }
}

export const getHomeContent = cache(tryGetHomeContent);

export async function submitEnquiry(data: { name: string; email: string; phone?: string; category?: string; message?: string }) {
  const response = await fetch(`${API_URL}/v1/enquiries`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Failed to submit enquiry');
  return response.json();
}
