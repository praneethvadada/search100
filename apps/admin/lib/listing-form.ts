import type { AdminInstitutionDetail, AdminOptions, AttributeValue, FeePeriod } from '@search100/contracts';

/**
 * The listing editor keeps every field as the text the person typed, and only
 * turns it into the API's shape on save. These helpers are pure so they can be
 * tested without a browser.
 */

export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'youtube', 'linkedin', 'x'] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

export const FEE_PERIODS: { value: FeePeriod; label: string }[] = [
  { value: 'YEAR', label: 'a year' },
  { value: 'TERM', label: 'a term' },
  { value: 'MONTH', label: 'a month' },
  { value: 'COURSE', label: 'for the course' },
];

export const OWNERSHIP_TYPES = [
  { value: 'PRIVATE', label: 'Private' },
  { value: 'GOVERNMENT', label: 'Government' },
  { value: 'AIDED', label: 'Government-aided' },
  { value: 'TRUST', label: 'Trust or society' },
  { value: 'OTHER', label: 'Other' },
] as const;

export type AttributeDefinition = AdminOptions['categories'][number]['attributes'][number];

export interface CourseRow {
  key: string;
  courseId: string;
  feeMin: string;
  feeMax: string;
  feePeriod: string;
  durationMonths: string;
  seats: string;
}

export interface HoursRow {
  key: string;
  days: string;
  hours: string;
}

export interface ListingForm {
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  establishedYear: string;
  ownershipType: string;
  primaryCategoryId: string;
  extraCategoryIds: number[];
  cityId: string;
  areaId: string;
  localityId: string;
  addressLine: string;
  pinCode: string;
  /** "17.4948, 78.3996", as copied from a map. */
  coordinates: string;
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  social: Record<SocialNetwork, string>;
  feeMin: string;
  feeMax: string;
  feePeriod: string;
  admissionsOpen: boolean;
  admissionsCloseOn: string;
  boardIds: number[];
  facilityIds: number[];
  /** Keyed by attribute id. Booleans are "yes" / "no" / "" while editing. */
  attributes: Record<string, string | string[]>;
  courses: CourseRow[];
  hours: HoursRow[];
  dataSource: string;
}

let keySeed = 0;
export const rowKey = () => `row-${(keySeed += 1)}`;

const text = (value: string | number | null | undefined) => (value === null || value === undefined ? '' : String(value));

export function toForm(listing: AdminInstitutionDetail | null, options: AdminOptions): ListingForm {
  const firstCity = options.cities[0];
  if (!listing) {
    return {
      name: '',
      slug: '',
      shortDescription: '',
      description: '',
      establishedYear: '',
      ownershipType: '',
      primaryCategoryId: '',
      extraCategoryIds: [],
      cityId: text(firstCity?.id),
      areaId: '',
      localityId: '',
      addressLine: '',
      pinCode: '',
      coordinates: '',
      phone: '',
      whatsapp: '',
      email: '',
      website: '',
      social: { facebook: '', instagram: '', youtube: '', linkedin: '', x: '' },
      feeMin: '',
      feeMax: '',
      feePeriod: 'YEAR',
      admissionsOpen: false,
      admissionsCloseOn: '',
      boardIds: [],
      facilityIds: [],
      attributes: {},
      courses: [],
      hours: [],
      dataSource: '',
    };
  }
  const attributes: ListingForm['attributes'] = {};
  for (const [id, value] of Object.entries(listing.attributes)) {
    attributes[id] = Array.isArray(value) ? value : typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(value);
  }
  return {
    name: listing.name,
    slug: listing.slug,
    shortDescription: text(listing.shortDescription),
    description: text(listing.description),
    establishedYear: text(listing.establishedYear),
    ownershipType: text(listing.ownershipType),
    primaryCategoryId: text(listing.primaryCategoryId),
    extraCategoryIds: listing.categoryIds.filter((id) => id !== listing.primaryCategoryId),
    cityId: text(listing.cityId),
    areaId: text(listing.areaId),
    localityId: text(listing.localityId),
    addressLine: listing.addressLine,
    pinCode: text(listing.pinCode),
    coordinates: listing.latitude !== null && listing.longitude !== null ? `${listing.latitude}, ${listing.longitude}` : '',
    phone: text(listing.phone),
    whatsapp: text(listing.whatsapp),
    email: text(listing.email),
    website: text(listing.website),
    social: Object.fromEntries(SOCIAL_NETWORKS.map((n) => [n, listing.socialLinks[n] ?? ''])) as Record<SocialNetwork, string>,
    feeMin: text(listing.feeMin),
    feeMax: text(listing.feeMax),
    feePeriod: listing.feePeriod ?? 'YEAR',
    admissionsOpen: listing.admissionsOpen,
    admissionsCloseOn: text(listing.admissionsCloseOn),
    boardIds: listing.boardIds,
    facilityIds: listing.facilityIds,
    attributes,
    courses: listing.courses.map((c) => ({
      key: rowKey(),
      courseId: text(c.courseId),
      feeMin: text(c.feeMin),
      feeMax: text(c.feeMax),
      feePeriod: c.feePeriod ?? 'YEAR',
      durationMonths: text(c.durationMonths),
      seats: text(c.seats),
    })),
    hours: Object.entries(listing.openingHours).map(([days, hours]) => ({ key: rowKey(), days, hours })),
    dataSource: text(listing.dataSource),
  };
}

/** The primary and extra categories plus all their parents: the categories the listing appears under. */
export function listingCategoryIds(form: Pick<ListingForm, 'primaryCategoryId' | 'extraCategoryIds'>, options: AdminOptions): number[] {
  const byId = new Map(options.categories.map((c) => [c.id, c]));
  const chosen = [Number(form.primaryCategoryId), ...form.extraCategoryIds].filter((id) => byId.has(id));
  const all = new Set<number>();
  for (const id of chosen) {
    let current = byId.get(id);
    while (current && !all.has(current.id)) {
      all.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
  }
  return [...all];
}

/** Attribute fields for the listing's categories, without duplicates. */
export function attributeDefinitions(categoryIds: number[], options: AdminOptions): AttributeDefinition[] {
  const seen = new Set<number>();
  const out: AttributeDefinition[] = [];
  for (const category of options.categories) {
    if (!categoryIds.includes(category.id)) continue;
    for (const attribute of category.attributes) {
      if (seen.has(attribute.id)) continue;
      seen.add(attribute.id);
      out.push(attribute);
    }
  }
  return out;
}

export type FieldErrors = Record<string, string>;

/** "1,20,000" or "₹ 120000" → 120000. Empty → null. Anything else → NaN. */
export function parseAmount(value: string): number | null {
  const cleaned = value.replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  return /^\d+$/.test(cleaned) ? Number(cleaned) : Number.NaN;
}

function parseWhole(value: string): number | null {
  const cleaned = value.trim();
  if (!cleaned) return null;
  return /^\d+$/.test(cleaned) ? Number(cleaned) : Number.NaN;
}

/** "17.4948, 78.3996" (or with a space only) → [17.4948, 78.3996]. */
export function parseCoordinates(value: string): [number, number] | null | 'invalid' {
  const cleaned = value.trim();
  if (!cleaned) return null;
  const match = /^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(cleaned);
  if (!match) return 'invalid';
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return 'invalid';
  return [lat, lng];
}

/** Adds https:// when someone types "example.com". */
export function normaliseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const orNull = (value: string) => (value.trim() ? value.trim() : null);

/**
 * Builds the API body. Returns field errors instead when something cannot be
 * read (a fee with letters, a map pin that is not two numbers); everything
 * else is checked by the API, whose messages land on the same fields.
 */
export function toPayload(
  form: ListingForm,
  options: AdminOptions,
): { payload: Record<string, unknown>; errors: null } | { payload: null; errors: FieldErrors } {
  const errors: FieldErrors = {};

  if (!form.primaryCategoryId) errors.primaryCategoryId = 'Choose what kind of institution this is.';
  if (!form.areaId) errors.areaId = 'Choose the area.';

  const number = (key: string, value: string, parse: (v: string) => number | null, message: string) => {
    const parsed = parse(value);
    if (parsed !== null && Number.isNaN(parsed)) errors[key] = message;
    return parsed !== null && !Number.isNaN(parsed) ? parsed : null;
  };

  const feeMin = number('feeMin', form.feeMin, parseAmount, 'Use rupees in digits, like 85000.');
  const feeMax = number('feeMax', form.feeMax, parseAmount, 'Use rupees in digits, like 120000.');
  const establishedYear = number('establishedYear', form.establishedYear, parseWhole, 'Use a year, like 1998.');

  const coordinates = parseCoordinates(form.coordinates);
  if (coordinates === 'invalid') errors.coordinates = 'Paste two numbers, latitude then longitude, like 17.4948, 78.3996.';

  const categoryIds = listingCategoryIds(form, options);
  const attributes: Record<string, AttributeValue> = {};
  for (const definition of attributeDefinitions(categoryIds, options)) {
    const raw = form.attributes[String(definition.id)];
    if (raw === undefined || raw === '' || (Array.isArray(raw) && raw.length === 0)) continue;
    const key = String(definition.id);
    if (definition.type === 'BOOLEAN') attributes[key] = raw === 'yes';
    else if (definition.type === 'NUMBER') {
      const value = Number(String(raw).replace(/,/g, '').trim());
      if (Number.isFinite(value)) attributes[key] = value;
      else errors[`attributes.${key}`] = `${definition.label}: use a number.`;
    } else if (definition.type === 'MULTI_SELECT') attributes[key] = Array.isArray(raw) ? raw : [raw];
    else attributes[key] = Array.isArray(raw) ? raw.join(', ') : raw.trim();
  }

  const courses = form.courses
    .filter((row) => row.courseId)
    .map((row, index) => ({
      courseId: Number(row.courseId),
      feeMin: number(`courses.${index}.feeMin`, row.feeMin, parseAmount, 'Digits only.'),
      feeMax: number(`courses.${index}.feeMax`, row.feeMax, parseAmount, 'Digits only.'),
      feePeriod: row.feeMin || row.feeMax ? row.feePeriod || 'YEAR' : null,
      durationMonths: number(`courses.${index}.durationMonths`, row.durationMonths, parseWhole, 'Whole months.'),
      seats: number(`courses.${index}.seats`, row.seats, parseWhole, 'Digits only.'),
    }));

  const hours = form.hours.filter((row) => row.days.trim() && row.hours.trim());
  const social = Object.fromEntries(
    SOCIAL_NETWORKS.filter((n) => form.social[n].trim()).map((n) => [n, normaliseUrl(form.social[n])]),
  );

  if (Object.keys(errors).length) return { payload: null, errors };

  const payload: Record<string, unknown> = {
    name: form.name.trim(),
    shortDescription: orNull(form.shortDescription),
    description: orNull(form.description),
    establishedYear,
    ownershipType: form.ownershipType || null,
    primaryCategoryId: Number(form.primaryCategoryId),
    categoryIds: form.extraCategoryIds.filter((id) => id !== Number(form.primaryCategoryId)),
    areaId: Number(form.areaId),
    localityId: form.localityId ? Number(form.localityId) : null,
    addressLine: form.addressLine.trim(),
    pinCode: orNull(form.pinCode),
    latitude: coordinates && coordinates !== 'invalid' ? coordinates[0] : null,
    longitude: coordinates && coordinates !== 'invalid' ? coordinates[1] : null,
    phone: orNull(form.phone),
    whatsapp: orNull(form.whatsapp),
    email: orNull(form.email),
    website: orNull(normaliseUrl(form.website)),
    socialLinks: Object.keys(social).length ? social : null,
    feeMin,
    feeMax,
    feePeriod: feeMin !== null || feeMax !== null ? form.feePeriod || 'YEAR' : null,
    admissionsOpen: form.admissionsOpen,
    admissionsCloseOn: form.admissionsOpen && form.admissionsCloseOn ? form.admissionsCloseOn : null,
    boardIds: form.boardIds,
    facilityIds: form.facilityIds,
    attributes,
    courses,
    openingHours: hours.length ? Object.fromEntries(hours.map((row) => [row.days.trim(), row.hours.trim()])) : null,
    dataSource: orNull(form.dataSource),
  };
  // Left empty, a new listing gets its web address from its name and area,
  // and an existing one keeps the address it has.
  const slug = form.slug.trim();
  if (slug) payload.slug = slug;
  return { payload, errors: null };
}

/** Maps API field paths to the editor's field names. */
export function errorsFromIssues(issues: { path: string; message: string }[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    let key = issue.path || '_form';
    if (key === 'latitude' || key === 'longitude') key = 'coordinates';
    if (key.startsWith('socialLinks.')) key = `social.${key.slice('socialLinks.'.length)}`;
    if (key.startsWith('openingHours')) key = 'hours';
    errors[key] ??= friendlyMessage(issue.message);
  }
  return errors;
}

function friendlyMessage(message: string): string {
  if (message === 'Invalid url') return 'Enter a full web address, like https://example.com.';
  if (message === 'Invalid email') return 'Enter an email address, like office@example.com.';
  if (/^String must contain at least (\d+) character/.test(message)) return `Use at least ${/\d+/.exec(message)![0]} characters.`;
  if (/^String must contain at most (\d+) character/.test(message)) return `Use at most ${/\d+/.exec(message)![0]} characters.`;
  if (message === 'Required') return 'Fill this in.';
  if (message === 'feeMin must not exceed feeMax') return 'The lower fee is more than the upper fee.';
  return message;
}

/** The form without row keys, for telling whether anything changed. */
export function snapshot(form: ListingForm): string {
  return JSON.stringify({
    ...form,
    courses: form.courses.map(({ key: _key, ...row }) => row),
    hours: form.hours.map(({ key: _key, ...row }) => row),
  });
}
