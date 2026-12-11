// Shared API payload types between @search100/api and @search100/web.
// Declaration file only: nothing here exists at runtime.

export type FeePeriod = 'YEAR' | 'TERM' | 'MONTH' | 'COURSE';
export type SchemaOrgType =
  | 'School'
  | 'Preschool'
  | 'CollegeOrUniversity'
  | 'EducationalOrganization'
  | 'LocalBusiness';

export interface PlaceRef {
  name: string;
  slug: string;
}

/** A breadcrumb step. `path` is null for the current page. */
export interface Crumb {
  label: string;
  path: string | null;
}

/** An image stored in S3 and served through the media CDN in fixed renditions. */
export interface MediaImage {
  /** Public key prefix of the renditions, which are `<key>.<width>.<avif|webp>`, e.g. "img/01j…". */
  key: string;
  width: number;
  height: number;
  /** Dominant colour shown while the image loads, e.g. "#d9e4df". */
  color: string | null;
  alt: string;
  /** Widths that exist as renditions. */
  widths: number[];
}

/** A video file served as uploaded, with a poster frame when the worker could make one. */
export interface MediaVideo {
  /** Public key of the file, e.g. "vid/01j….mp4". */
  src: string;
  type: 'video/mp4' | 'video/webm';
  poster: MediaImage | null;
  title: string;
  width: number | null;
  height: number | null;
  durationSec: number | null;
}

export interface Fees {
  min: number | null;
  max: number | null;
  period: FeePeriod;
}

/** Everything a ListingCard shows. Built when a listing is saved, read as one key. */
export interface ListingCard {
  id: number;
  slug: string;
  name: string;
  verified: boolean;
  /** Singular label of the primary category, e.g. "School". */
  categoryLabel: string;
  city: PlaceRef;
  area: PlaceRef;
  locality: string | null;
  lat: number | null;
  lng: number | null;
  /** At most three short tags: board, classes, medium, or top courses. */
  tags: string[];
  fees: Fees | null;
  admissionsOpen: boolean;
  /** Only present when ratings come from a real source. */
  rating: { average: number; count: number } | null;
  contact: { phone: string | null; whatsapp: string | null; website: string | null };
  image: MediaImage | null;
  /** Monogram fallback when there is no photo, e.g. "LP". */
  initials: string;
  /** Set per request when the visitor shares a location. */
  distanceKm?: number | null;
  sponsored?: boolean;
}

export interface ProfileFact {
  label: string;
  value: string;
}

export interface InstitutionProfile {
  card: ListingCard;
  schemaType: SchemaOrgType;
  primaryCategory: { name: string; singular: string; slug: string };
  categories: { name: string; slug: string }[];
  shortDescription: string | null;
  description: string | null;
  address: {
    line: string;
    locality: string | null;
    area: string;
    city: string;
    state: string;
    pinCode: string | null;
    country: string;
  };
  contact: {
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
    website: string | null;
    social: Record<string, string>;
  };
  /** Key facts such as board, classes, medium, established year, ownership. */
  facts: ProfileFact[];
  boards: string[];
  courses: { name: string; slug: string; fees: Fees | null; durationMonths: number | null }[];
  facilities: string[];
  admissions: { open: boolean; closesOn: string | null };
  media: { logo: MediaImage | null; cover: MediaImage | null; gallery: MediaImage[]; videos: MediaVideo[] };
  openingHours: Record<string, string> | null;
  verification: { verified: boolean; verifiedAt: string | null; lastCheckedAt: string | null };
  updatedAt: string;
}

export interface SeoInfo {
  title: string;
  description: string;
  canonicalPath: string;
  indexable: boolean;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  prevPath: string | null;
  nextPath: string | null;
}

export interface Facet {
  value: string;
  label: string;
  count: number;
  href: string;
  selected?: boolean;
}

export interface CategoryCount {
  name: string;
  slug: string;
  count: number;
  path: string;
}

export interface AreaCount {
  name: string;
  slug: string;
  count: number;
  path: string;
  distanceKm?: number;
}

// ───────── Page payloads (one request per page) ─────────

export interface HomePage {
  city: PlaceRef;
  cities: (PlaceRef & { count: number })[];
  categories: CategoryCount[];
  areas: AreaCount[];
  totalListings: number;
}

interface DirectoryBase {
  breadcrumbs: Crumb[];
  seo: SeoInfo;
  heading: string;
  intro: string | null;
}

export interface CityPage extends DirectoryBase {
  type: 'city';
  city: PlaceRef;
  categories: CategoryCount[];
  areas: AreaCount[];
}

export interface AreaPage extends DirectoryBase {
  type: 'area';
  city: PlaceRef;
  area: PlaceRef;
  categories: CategoryCount[];
  nearbyAreas: AreaCount[];
}

export interface ListingPage extends DirectoryBase {
  type: 'listing';
  city: PlaceRef;
  area: PlaceRef | null;
  category: { name: string; singular: string; slug: string };
  results: ListingCard[];
  pagination: Pagination;
  filters: { boards: Facet[] };
  /** City pages: areas with listings. Area pages: nearby areas. */
  areas: AreaCount[];
  /** Other categories in the same place. */
  related: CategoryCount[];
}

export interface RedirectPage {
  type: 'redirect';
  to: string;
  permanent: boolean;
}

export interface NotFoundPage {
  type: 'notFound';
}

export type DirectoryPage = CityPage | AreaPage | ListingPage | RedirectPage | NotFoundPage;

export interface InstitutionPage {
  type: 'institution';
  profile: InstitutionProfile;
  breadcrumbs: Crumb[];
  seo: SeoInfo;
  nearby: ListingCard[];
}

export type InstitutionPageResult = InstitutionPage | RedirectPage | NotFoundPage;

// ───────── Search ─────────

export interface SearchResponse {
  query: {
    q: string;
    city: PlaceRef | null;
    area: PlaceRef | null;
    category: PlaceRef | null;
    board: PlaceRef | null;
    near: boolean;
  };
  /** Plain-language reading of the query, e.g. "CBSE schools in Kukatpally". */
  interpreted: string | null;
  results: ListingCard[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  filters: { boards: Facet[]; categories: Facet[] };
  /** The indexable landing page this query maps to, if there is one. */
  landingPath: string | null;
}

export interface Suggestion {
  kind: 'category' | 'area' | 'institution';
  label: string;
  detail: string | null;
  href: string;
}

export interface SuggestResponse {
  groups: { label: string; items: Suggestion[] }[];
}

// ───────── SEO ─────────

export interface SitemapEntry {
  path: string;
  lastModified: string | null;
}

// ───────── Admin ─────────

export type PublicationStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'SUSPENDED' | 'ARCHIVED';
export type VerificationStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface AdminInstitutionRow {
  id: number;
  publicId: string;
  slug: string;
  name: string;
  category: string;
  area: string;
  city: string;
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  isSample: boolean;
  updatedAt: string;
  /** Set when an owner sent the listing in from the owner panel. */
  submittedAt: string | null;
}

export type MediaKind = 'LOGO' | 'COVER' | 'GALLERY' | 'VIDEO';
export type MediaStatus = 'UPLOADING' | 'PROCESSING' | 'READY' | 'FAILED';

/** A photo or video as the admin panel sees it. */
export interface AdminMedia {
  id: number;
  kind: MediaKind;
  status: MediaStatus;
  /** Small preview from the media CDN once ready. */
  thumbnailUrl: string | null;
  /** The largest rendition, or the video file. */
  url: string | null;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  alt: string | null;
  originalName: string | null;
  byteSize: number | null;
  failureReason: string | null;
  createdAt: string;
}

/** Where the browser sends one file. The URL accepts only this type and size. */
export interface UploadTicket {
  media: AdminMedia;
  upload: { url: string; method: 'PUT'; headers: Record<string, string>; expiresAt: string };
}

export type OwnershipType = 'PRIVATE' | 'GOVERNMENT' | 'AIDED' | 'TRUST' | 'OTHER';
export type AttributeType = 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'SELECT' | 'MULTI_SELECT';
export type AttributeValue = string | number | boolean | string[];

/** Everything the listing editor's dropdowns and checkboxes offer. */
export interface AdminOptions {
  cities: { id: number; name: string; areas: { id: number; name: string; localities: { id: number; name: string }[] }[] }[];
  categories: {
    id: number;
    parentId: number | null;
    name: string;
    singular: string;
    attributes: {
      id: number;
      key: string;
      label: string;
      type: AttributeType;
      options: { value: string; label: string }[];
      unit: string | null;
      isRequired: boolean;
    }[];
  }[];
  boards: { id: number; name: string; shortName: string }[];
  facilities: { id: number; name: string }[];
  courses: { id: number; name: string; kind: string }[];
}

export interface AdminCourseRow {
  courseId: number;
  feeMin: number | null;
  feeMax: number | null;
  feePeriod: FeePeriod | null;
  durationMonths: number | null;
  seats: number | null;
}

export interface AdminActivity {
  id: string;
  action: string;
  at: string;
  actor: string | null;
  /** Set on the dashboard, where entries come from many listings. */
  listing: { id: number; name: string } | null;
  changes: unknown;
}

/** One listing as the editor loads and saves it. */
export interface AdminInstitutionDetail {
  id: number;
  publicId: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  establishedYear: number | null;
  ownershipType: OwnershipType | null;
  primaryCategoryId: number;
  /** Extra categories chosen by an editor. Parents of every category are added automatically. */
  categoryIds: number[];
  cityId: number;
  areaId: number;
  localityId: number | null;
  pinCode: string | null;
  addressLine: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  socialLinks: Record<string, string>;
  openingHours: Record<string, string>;
  feeMin: number | null;
  feeMax: number | null;
  feePeriod: FeePeriod | null;
  admissionsOpen: boolean;
  admissionsCloseOn: string | null;
  boardIds: number[];
  facilityIds: number[];
  /** Keyed by attribute id. */
  attributes: Record<string, AttributeValue>;
  courses: AdminCourseRow[];
  dataSource: string | null;
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  lastCheckedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isSample: boolean;
  /** Public profile URL path while published. */
  publicPath: string | null;
  media: AdminMedia[];
  activity: AdminActivity[];
  /** Owner-panel accounts that manage this listing. */
  owners: { userId: number; name: string; email: string; phone: string | null; role: OwnerRole }[];
  /** Set when an owner sent the listing in for review. */
  submittedAt: string | null;
  /** Last change an owner made from the owner panel. */
  ownerUpdatedAt: string | null;
}

export interface AdminOverview {
  counts: {
    total: number;
    published: number;
    draft: number;
    unpublished: number;
    verified: number;
    /** Published, but not checked in the last 180 days. */
    stale: number;
    /** Published without a cover or gallery photo. */
    withoutPhotos: number;
  };
  recent: AdminActivity[];
  /** Waiting for staff: ownership claims, and new listings owners sent in. */
  requests: { claims: number; submissions: number };
  /** Background work: page refreshes and photo processing waiting or failing. */
  queue: { pending: number; failing: number; oldestPendingSeconds: number | null };
}

export interface AdminRole {
  key: string;
  name: string;
  description: string | null;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  roles: string[];
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminTeam {
  users: AdminUser[];
  roles: AdminRole[];
}

export interface CreatedAdminUser {
  user: AdminUser;
  /** Shown once to the person who created the account. */
  temporaryPassword: string;
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export interface AuthTokens {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
}

export interface CurrentUser {
  id: number;
  email: string;
  name: string;
  kind: 'ADMIN' | 'MERCHANT';
  permissions: string[];
}

// ── Owner panel ──

export type OwnerRole = 'OWNER' | 'MANAGER';
export type ClaimStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';

export interface OwnerAccount {
  name: string;
  email: string;
  phone: string | null;
  businessName: string;
}

/** A listing in the owner's dashboard. */
export interface OwnerListingRow {
  id: number;
  name: string;
  category: string;
  area: string;
  role: OwnerRole;
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  submittedAt: string | null;
  publicPath: string | null;
  thumbnailUrl: string | null;
  updatedAt: string;
}

export interface OwnerClaim {
  id: number;
  status: ClaimStatus;
  role: OwnerRole;
  note: string | null;
  /** Staff's reason when they turned it down. */
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  listing: { id: number; name: string; area: string; category: string; publicPath: string | null };
}

export interface OwnerOverview {
  account: OwnerAccount;
  listings: OwnerListingRow[];
  claims: OwnerClaim[];
}

/** A published listing an owner can ask to manage. */
export interface ClaimableListing {
  id: number;
  name: string;
  area: string;
  category: string;
  publicPath: string;
  /** Someone already manages it (another manager can still ask). */
  managed: boolean;
  /** This owner's own relation to it. */
  yours: 'MANAGING' | 'PENDING' | null;
}

/** One listing as the owner panel loads and saves it. */
export interface OwnerListingDetail
  extends Omit<AdminInstitutionDetail, 'activity' | 'dataSource' | 'isSample' | 'lastCheckedAt' | 'owners' | 'ownerUpdatedAt'> {
  role: OwnerRole;
  /**
   * Name, category and address can be changed only before the listing first goes live.
   * After that they decide the page's address on the site, so staff change them.
   */
  canEditBasics: boolean;
}

// ── Admin: owner requests and accounts ──

export interface AdminClaim {
  id: number;
  status: ClaimStatus;
  role: OwnerRole;
  note: string | null;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  reviewer: string | null;
  listing: {
    id: number;
    name: string;
    area: string;
    category: string;
    /** The listing's public number: call it to check the claim. */
    phone: string | null;
    publicPath: string | null;
    /** How many accounts already manage it. */
    owners: number;
  };
  claimant: { userId: number; name: string; email: string; phone: string | null; businessName: string };
}

export interface AdminOwner {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  businessName: string;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  listings: { id: number; name: string; role: OwnerRole }[];
  pendingClaims: number;
}

export interface AdminRequests {
  claims: AdminClaim[];
  /** New listings owners sent in, waiting for a first check and publication. */
  submissions: AdminInstitutionRow[];
}
