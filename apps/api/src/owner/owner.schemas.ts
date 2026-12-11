import { z } from 'zod';
import { feeOrder, institutionFields as f } from '../admin/institution.schemas';

/**
 * What an institution owner may change from the owner panel.
 *
 * Details owners know best can be changed at any time and go live straight away:
 * descriptions, contacts, hours, fees, admissions, facilities, category details and courses.
 *
 * The basics (name, category, place, address, boards) decide the page's address and the
 * directory pages it appears on, so owners set them only while a listing they sent in has
 * not been published yet. After that, staff change them.
 */
export const OWNER_DETAIL_FIELDS = [
  'shortDescription',
  'description',
  'establishedYear',
  'phone',
  'whatsapp',
  'email',
  'website',
  'socialLinks',
  'openingHours',
  'feeMin',
  'feeMax',
  'feePeriod',
  'admissionsOpen',
  'admissionsCloseOn',
  'facilityIds',
  'attributes',
  'courses',
] as const;

export const OWNER_BASIC_FIELDS = [
  'name',
  'primaryCategoryId',
  'categoryIds',
  'areaId',
  'localityId',
  'pinCode',
  'addressLine',
  'boardIds',
  'ownershipType',
] as const;

/** A required phone number, in the same format staff enter. */
const phone = f.phone.unwrap().unwrap();

const pick = <K extends keyof typeof f>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, f[k]])) as Pick<typeof f, K>;

export const ownerUpdateBody = z
  .object({ ...pick(OWNER_DETAIL_FIELDS), ...pick(OWNER_BASIC_FIELDS) })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update')
  .refine(feeOrder, {
    message: 'The lowest fee must not be more than the highest',
    path: ['feeMin'],
  });

/** The fields of an update that only staff may change once the listing has been published. */
export function lockedFieldsIn(input: Record<string, unknown>): string[] {
  return OWNER_BASIC_FIELDS.filter((key) => input[key] !== undefined);
}

/** A new listing sent in from the owner panel. Staff check it before it goes live. */
export const ownerSubmitBody = z
  .object({
    ...pick(['name', 'primaryCategoryId', 'areaId', 'addressLine'] as const),
    ...pick([
      'localityId',
      'pinCode',
      'whatsapp',
      'email',
      'website',
      'shortDescription',
      'boardIds',
    ] as const),
    // Staff call this number to check the listing, so it is required here.
    phone,
  })
  .strict();

export const registerBody = z
  .object({
    name: z.string().trim().min(2, 'Enter your name').max(120),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(160),
    phone,
    businessName: z.string().trim().min(2, 'Enter the institution or organisation name').max(200),
    password: z.string().min(12, 'Use at least 12 characters').max(200),
    /** A field people never see. Forms that fill it in are bots. */
    trap: z.string().max(0).optional(),
  })
  .strict()
  .refine((v) => !v.password.toLowerCase().includes(v.email.split('@')[0]), {
    message: 'Do not use your email address in your password',
    path: ['password'],
  });

export const accountBody = z
  .object({
    name: z.string().trim().min(2).max(120),
    phone,
    businessName: z.string().trim().min(2).max(200),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const findQuery = z.object({
  q: z.string().trim().min(2, 'Type at least 2 letters').max(100),
});

export const claimBody = z
  .object({
    institutionId: z.number().int().positive(),
    role: z.enum(['OWNER', 'MANAGER']),
    /** Anything that helps staff check: the person's position, a landline, a good time to call. */
    note: z.string().trim().max(1000).optional(),
  })
  .strict();

export type OwnerUpdate = z.infer<typeof ownerUpdateBody>;
export type OwnerSubmit = z.infer<typeof ownerSubmitBody>;
export type Register = z.infer<typeof registerBody>;
export type AccountUpdate = z.infer<typeof accountBody>;
export type ClaimInput = z.infer<typeof claimBody>;
