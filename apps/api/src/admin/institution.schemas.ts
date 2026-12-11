import { z } from 'zod';

const id = z.number().int().positive();
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{8,20}$/, 'Use digits, with an optional + and country code')
  .transform(toInternationalPhone);
const nullable = <T extends z.ZodTypeAny>(schema: T) => schema.nullable().optional();
const feePeriod = z.enum(['YEAR', 'TERM', 'MONTH', 'COURSE']);

/** Attribute values keyed by attribute id; checked against the category's definitions in the service. */
const attributeValue = z.union([
  z.string().trim().max(200),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().trim().min(1).max(60)).max(20),
]);

const course = z
  .object({
    courseId: id,
    feeMin: nullable(z.number().int().min(0)),
    feeMax: nullable(z.number().int().min(0)),
    feePeriod: nullable(feePeriod),
    durationMonths: nullable(z.number().int().min(1).max(120)),
    seats: nullable(z.number().int().min(1).max(100_000)),
  })
  .strict();

const SOCIAL = ['facebook', 'instagram', 'youtube', 'linkedin', 'x'] as const;

export const institutionFields = {
  name: z.string().trim().min(3).max(200),
  slug: z
    .string()
    .trim()
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lower-case letters, digits and hyphens only')
    .optional(),
  shortDescription: nullable(z.string().trim().max(300)),
  description: nullable(z.string().trim().max(20_000)),
  establishedYear: nullable(z.number().int().min(1800).max(2100)),
  ownershipType: nullable(z.enum(['PRIVATE', 'GOVERNMENT', 'AIDED', 'TRUST', 'OTHER'])),
  primaryCategoryId: id,
  /** Extra categories besides the primary one. Parent categories are added automatically. */
  categoryIds: z.array(id).max(10).optional(),
  areaId: id,
  localityId: nullable(id),
  pinCode: nullable(z.string().regex(/^[1-9][0-9]{5}$/, 'Six-digit PIN code')),
  addressLine: z.string().trim().min(5).max(300),
  latitude: nullable(z.number().min(-90).max(90)),
  longitude: nullable(z.number().min(-180).max(180)),
  phone: nullable(phone),
  whatsapp: nullable(phone),
  email: nullable(z.string().trim().email().max(160)),
  website: nullable(z.string().trim().url().max(300)),
  feeMin: nullable(z.number().int().min(0)),
  feeMax: nullable(z.number().int().min(0)),
  feePeriod: nullable(feePeriod),
  admissionsOpen: z.boolean().optional(),
  admissionsCloseOn: nullable(z.string().date()),
  boardIds: z.array(id).max(10).optional(),
  facilityIds: z.array(id).max(60).optional(),
  dataSource: nullable(z.string().trim().max(300)),
  attributes: z
    .record(z.string().regex(/^\d+$/), attributeValue)
    .refine((v) => Object.keys(v).length <= 40, 'Too many attributes')
    .optional(),
  courses: z.array(course).max(60).optional(),
  /** e.g. { "Monday to Friday": "8:00 am to 3:30 pm" } */
  openingHours: nullable(
    z
      .record(z.string().trim().min(1).max(40), z.string().trim().min(1).max(80))
      .refine((v) => Object.keys(v).length <= 10, 'At most 10 rows of opening hours'),
  ),
  socialLinks: nullable(
    z
      .object(
        Object.fromEntries(SOCIAL.map((k) => [k, z.string().trim().url().max(300).optional()])),
      )
      .strict(),
  ),
};

export const feeOrder = (v: { feeMin?: number | null; feeMax?: number | null }) =>
  v.feeMin == null || v.feeMax == null || v.feeMin <= v.feeMax;

export const createInstitutionBody = z
  .object(institutionFields)
  .strict()
  .refine(feeOrder, { message: 'feeMin must not exceed feeMax', path: ['feeMin'] });

export const updateInstitutionBody = z
  .object(institutionFields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update')
  .refine(feeOrder, { message: 'feeMin must not exceed feeMax', path: ['feeMin'] });

export const listInstitutionsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'SUSPENDED', 'ARCHIVED']).optional(),
  verification: z.enum(['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED']).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  areaId: z.coerce.number().int().positive().optional(),
  /** "owners": new listings owners sent in that have never been published. */
  source: z.enum(['owners']).optional(),
  cursor: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const verifyBody = z.object({ verified: z.boolean() }).strict();

export type CreateInstitution = z.infer<typeof createInstitutionBody>;
export type UpdateInstitution = z.infer<typeof updateInstitutionBody>;
export type ListInstitutions = z.infer<typeof listInstitutionsQuery>;

/**
 * Stores Indian numbers as +91…, however they were typed, so call and WhatsApp links work:
 * "98480 22338", "098480 22338", "91 98480 22338" and "040 2345 6789" all gain +91.
 * Numbers that start with + are kept as they are; anything else is kept as digits.
 */
export function toInternationalPhone(value: string): string {
  const cleaned = value.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) return cleaned;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^0\d{10}$/.test(cleaned)) return `+91${cleaned.slice(1)}`;
  if (/^91\d{10}$/.test(cleaned)) return `+${cleaned}`;
  return cleaned;
}
