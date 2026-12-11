import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  InstitutionProfile,
  ListingCard,
  MediaImage,
  MediaVideo,
  ProfileFact,
  SchemaOrgType,
} from '@search100/contracts';
import type { ListingLocator } from '@search100/contracts/cache-tags';
import { parseVariants } from '../media/media-rules';
import { computeRankScore } from './rank-score';

/** Everything a snapshot needs, loaded in one query. */
export const snapshotInclude = {
  primaryCategory: true,
  categories: { include: { category: true } },
  city: { include: { state: { include: { country: true } } } },
  area: true,
  locality: true,
  boards: { include: { board: true }, orderBy: { board: { sortOrder: 'asc' } } },
  courses: { include: { course: true }, orderBy: { course: { name: 'asc' } } },
  facilities: { include: { facility: true }, orderBy: { facility: { name: 'asc' } } },
  media: { where: { status: 'READY' }, orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }] },
  attributeValues: {
    include: { attribute: true },
    orderBy: { attribute: { sortOrder: 'asc' } },
  },
} satisfies Prisma.InstitutionInclude;

export type SnapshotSource = Prisma.InstitutionGetPayload<{ include: typeof snapshotInclude }>;

const SCHEMA_TYPES: Record<string, SchemaOrgType> = {
  SCHOOL: 'School',
  PRESCHOOL: 'Preschool',
  COLLEGE_OR_UNIVERSITY: 'CollegeOrUniversity',
  LOCAL_BUSINESS: 'LocalBusiness',
  EDUCATIONAL_ORGANIZATION: 'EducationalOrganization',
};

const OWNERSHIP: Record<string, string> = {
  PRIVATE: 'Private',
  GOVERNMENT: 'Government',
  AIDED: 'Government-aided',
  TRUST: 'Trust or society',
  OTHER: 'Other',
};

const MINOR_WORDS = new Set(['the', 'of', 'and', 'for', 'a', 'an', 'at', 'in']);

/** Relations needed to say where a listing appears publicly. */
export const locatorInclude = {
  city: { select: { slug: true } },
  area: { select: { slug: true } },
  categories: { select: { category: { select: { slug: true } } } },
} satisfies Prisma.InstitutionInclude;

export function locatorOf(source: {
  slug: string;
  city: { slug: string };
  area: { slug: string };
  categories: { category: { slug: string } }[];
}): ListingLocator {
  return {
    slug: source.slug,
    citySlug: source.city.slug,
    areaSlug: source.area.slug,
    categorySlugs: source.categories.map((c) => c.category.slug),
  };
}

/** Builds the card (about 1 KB) and the full profile for one listing. */
export function buildSnapshot(source: SnapshotSource): {
  card: ListingCard;
  profile: InstitutionProfile;
  rankScore: number;
} {
  const logo = source.media.find((m) => m.kind === 'LOGO');
  const cover = source.media.find((m) => m.kind === 'COVER');
  const gallery = source.media.filter((m) => m.kind === 'GALLERY');
  const videos = source.media
    .filter((m) => m.kind === 'VIDEO')
    .map((m, i) => mediaVideo(m, `${source.name} video${i ? ` ${i + 1}` : ''}`))
    .filter((v): v is MediaVideo => v !== null);
  const coverImage = cover ? mediaImage(cover, `${source.name} campus`) : null;
  const galleryImages = gallery
    .map((m, i) => mediaImage(m, `${source.name} photo ${i + 1}`))
    .filter((m): m is MediaImage => m !== null);

  const boards = source.boards.map((b) => b.board.shortName);
  const cardAttributes = source.attributeValues
    .filter((v) => v.attribute.showOnCard)
    .map(attributeText)
    .filter((v): v is string => v !== null);
  const fees =
    source.feeMin !== null || source.feeMax !== null
      ? { min: source.feeMin, max: source.feeMax, period: source.feePeriod ?? 'YEAR' }
      : null;

  const card: ListingCard = {
    id: source.id,
    slug: source.slug,
    name: source.name,
    verified: source.verificationStatus === 'VERIFIED',
    categoryLabel: source.primaryCategory.singular,
    city: { name: source.city.name, slug: source.city.slug },
    area: { name: source.area.name, slug: source.area.slug },
    locality: source.locality?.name ?? null,
    lat: decimal(source.latitude),
    lng: decimal(source.longitude),
    tags: [...boards, ...cardAttributes, ...source.courses.map((c) => c.course.name)].slice(0, 3),
    fees,
    admissionsOpen: source.admissionsOpen,
    rating:
      source.ratingCount > 0 && source.ratingAverage !== null
        ? { average: Number(source.ratingAverage), count: source.ratingCount }
        : null,
    contact: { phone: source.phone, whatsapp: source.whatsapp, website: source.website },
    image: coverImage ?? galleryImages[0] ?? null,
    initials: initials(source.name),
  };

  const facts: ProfileFact[] = [{ label: 'Type', value: source.primaryCategory.singular }];
  if (boards.length) facts.push({ label: boards.length > 1 ? 'Boards' : 'Board', value: boards.join(', ') });
  for (const value of source.attributeValues) {
    const text = attributeText(value);
    if (text) facts.push({ label: value.attribute.label, value: text });
  }
  if (source.establishedYear) facts.push({ label: 'Established', value: String(source.establishedYear) });
  if (source.ownershipType) facts.push({ label: 'Ownership', value: OWNERSHIP[source.ownershipType] });

  const profile: InstitutionProfile = {
    card,
    schemaType: SCHEMA_TYPES[source.primaryCategory.schemaType] ?? 'EducationalOrganization',
    primaryCategory: {
      name: source.primaryCategory.name,
      singular: source.primaryCategory.singular,
      slug: source.primaryCategory.slug,
    },
    categories: source.categories
      .map((c) => c.category)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ name: c.name, slug: c.slug })),
    shortDescription: source.shortDescription,
    description: source.description,
    address: {
      line: source.addressLine,
      locality: source.locality?.name ?? null,
      area: source.area.name,
      city: source.city.name,
      state: source.city.state.name,
      pinCode: source.pinCode,
      country: source.city.state.country.name,
    },
    contact: {
      phone: source.phone,
      whatsapp: source.whatsapp,
      email: source.email,
      website: source.website,
      social: stringRecord(source.socialLinks),
    },
    facts,
    boards,
    courses: source.courses.map((c) => ({
      name: c.course.name,
      slug: c.course.slug,
      fees:
        c.feeMin !== null || c.feeMax !== null
          ? { min: c.feeMin, max: c.feeMax, period: c.feePeriod ?? 'COURSE' }
          : null,
      durationMonths: c.durationMonths,
    })),
    facilities: source.facilities.map((f) => f.facility.name),
    admissions: {
      open: source.admissionsOpen,
      closesOn: source.admissionsCloseOn ? source.admissionsCloseOn.toISOString().slice(0, 10) : null,
    },
    media: {
      logo: logo ? mediaImage(logo, `${source.name} logo`) : null,
      cover: coverImage,
      gallery: galleryImages,
      videos,
    },
    openingHours: Object.keys(stringRecord(source.openingHours)).length
      ? stringRecord(source.openingHours)
      : null,
    verification: {
      verified: source.verificationStatus === 'VERIFIED',
      verifiedAt: source.verifiedAt?.toISOString() ?? null,
      lastCheckedAt: source.lastCheckedAt?.toISOString() ?? null,
    },
    updatedAt: source.updatedAt.toISOString(),
  };

  return { card, profile, rankScore: computeRankScore(source) };
}

/**
 * Rebuilds the snapshot for one listing, or removes it when the listing is no
 * longer public. Returns where the listing is now, so its pages can be refreshed.
 */
export async function rebuildSnapshot(
  prisma: PrismaClient,
  institutionId: number,
): Promise<ListingLocator | null> {
  const source = await prisma.institution.findUnique({
    where: { id: institutionId },
    include: snapshotInclude,
  });
  if (!source) return null;

  if (source.publicationStatus !== 'PUBLISHED' || source.deletedAt) {
    await prisma.listingSnapshot.deleteMany({ where: { institutionId } });
    return locatorOf(source);
  }

  const { card, profile, rankScore } = buildSnapshot(source);
  const json = {
    card: card as unknown as Prisma.InputJsonValue,
    profile: profile as unknown as Prisma.InputJsonValue,
  };
  await prisma.$transaction([
    prisma.listingSnapshot.upsert({
      where: { institutionId },
      create: { institutionId, ...json },
      update: { ...json, version: { increment: 1 } },
    }),
    ...(rankScore !== source.rankScore
      ? [prisma.institution.update({ where: { id: institutionId }, data: { rankScore } })]
      : []),
  ]);
  return locatorOf(source);
}

function decimal(value: Prisma.Decimal | null): number | null {
  return value === null ? null : Number(value);
}

function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !MINOR_WORDS.has(w.toLowerCase()));
  const first = words[0]?.[0] ?? '?';
  const second = words[1]?.[0] ?? '';
  return (first + second).toUpperCase();
}

type MediaRow = SnapshotSource['media'][number];

/** A photo's public renditions. Null until the worker has made them. */
function mediaImage(media: MediaRow, fallbackAlt: string): MediaImage | null {
  const variants = parseVariants(media.variants);
  if (!variants?.imageBase || !variants.widths.length || !media.width || !media.height) return null;
  return {
    key: variants.imageBase,
    width: media.width,
    height: media.height,
    color: media.dominantColor,
    alt: media.alt ?? fallbackAlt,
    widths: [...variants.widths].sort((a, b) => a - b),
  };
}

function mediaVideo(media: MediaRow, fallbackTitle: string): MediaVideo | null {
  const variants = parseVariants(media.variants);
  if (!variants?.video) return null;
  const title = media.alt ?? fallbackTitle;
  return {
    src: variants.video,
    type: variants.video.endsWith('.webm') ? 'video/webm' : 'video/mp4',
    // The poster's size is the frame's, which may differ from the video's reported size.
    poster: variants.imageBase && variants.widths.length
      ? {
          key: variants.imageBase,
          width: media.width ?? variants.widths[variants.widths.length - 1],
          height: media.height ?? Math.round((variants.widths[variants.widths.length - 1] * 9) / 16),
          color: media.dominantColor,
          alt: title,
          widths: [...variants.widths].sort((a, b) => a - b),
        }
      : null,
    title,
    width: media.width,
    height: media.height,
    durationSec: media.durationSec,
  };
}

function attributeText(value: SnapshotSource['attributeValues'][number]): string | null {
  const attribute = value.attribute;
  const raw = value.value as unknown;
  const options = Array.isArray(attribute.options)
    ? (attribute.options as { value: string; label: string }[])
    : [];
  const label = (v: unknown) => options.find((o) => o.value === v)?.label ?? String(v);
  switch (attribute.type) {
    case 'BOOLEAN':
      return raw === true ? 'Yes' : raw === false ? 'No' : null;
    case 'MULTI_SELECT':
      return Array.isArray(raw) && raw.length ? raw.map(label).join(', ') : null;
    case 'SELECT':
      return raw === null || raw === undefined ? null : label(raw);
    case 'NUMBER':
      return typeof raw === 'number'
        ? `${raw.toLocaleString('en-IN')}${attribute.unit ? ` ${attribute.unit}` : ''}`
        : null;
    default:
      return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  }
}

function stringRecord(value: Prisma.JsonValue | null): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, v] of Object.entries(value)) if (typeof v === 'string' && v) out[key] = v;
  return out;
}
