import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { toInternationalPhone } from '../src/admin/institution.schemas';
import { requireRejectionNote } from '../src/admin/admin-owners.service';
import {
  lockedFieldsIn,
  ownerSubmitBody,
  ownerUpdateBody,
  registerBody,
} from '../src/owner/owner.schemas';
import { OwnerService } from '../src/owner/owner.service';

const signup = {
  name: 'Lakshmi Rao',
  email: 'Principal@Sunrise.example',
  phone: '+91 98480 22338',
  businessName: 'Sunrise High School',
  password: 'blue-river-campus-42',
};

describe('owner sign-up', () => {
  it('accepts a normal sign-up and tidies the email and phone', () => {
    const parsed = registerBody.parse(signup);
    expect(parsed.email).toBe('principal@sunrise.example');
    expect(parsed.phone).toBe('+919848022338');
  });

  it('rejects short passwords, passwords containing the email name, and filled-in trap fields', () => {
    expect(registerBody.safeParse({ ...signup, password: 'short' }).success).toBe(false);
    expect(registerBody.safeParse({ ...signup, password: 'principal-2026-school' }).success).toBe(
      false,
    );
    expect(registerBody.safeParse({ ...signup, trap: 'http://spam.example' }).success).toBe(false);
  });

  it('refuses fields it does not know, so nobody can sign up as staff', () => {
    expect(registerBody.safeParse({ ...signup, kind: 'ADMIN' }).success).toBe(false);
  });
});

describe('what owners may change', () => {
  it('lets owners change details at any time', () => {
    const parsed = ownerUpdateBody.parse({
      description: 'New labs this year.',
      feeMin: 40000,
      feeMax: 60000,
      admissionsOpen: true,
    });
    expect(lockedFieldsIn(parsed)).toEqual([]);
  });

  it('marks the basics as fields only staff change once a listing is live', () => {
    const parsed = ownerUpdateBody.parse({
      name: 'Sunrise International School',
      areaId: 3,
      description: 'x',
    });
    expect(lockedFieldsIn(parsed)).toEqual(['name', 'areaId']);
  });

  it('never lets owners set staff-only fields', () => {
    for (const field of [
      'slug',
      'dataSource',
      'latitude',
      'publicationStatus',
      'verificationStatus',
      'isSample',
    ]) {
      expect(
        ownerUpdateBody.safeParse({ [field]: field === 'latitude' ? 17.4 : 'x' }).success,
        field,
      ).toBe(false);
    }
  });

  it('checks the fee range', () => {
    expect(ownerUpdateBody.safeParse({ feeMin: 90000, feeMax: 50000 }).success).toBe(false);
  });

  it('needs a phone number on new listings, because staff call it to check', () => {
    const listing = {
      name: 'Bright Minds Academy',
      primaryCategoryId: 1,
      areaId: 2,
      addressLine: 'Road 4, KPHB Colony',
    };
    expect(ownerSubmitBody.safeParse(listing).success).toBe(false);
    expect(ownerSubmitBody.safeParse({ ...listing, phone: '040 2345 6789' }).success).toBe(true);
  });
});

describe('turning down a claim', () => {
  it('needs a reason the owner can act on', () => {
    expect(() => requireRejectionNote(undefined)).toThrow();
    expect(() => requireRejectionNote('  no ')).toThrow();
    expect(requireRejectionNote('  The number on the listing did not answer. ')).toBe(
      'The number on the listing did not answer.',
    );
  });
});

describe('ownership checks', () => {
  function service(link: { role: string } | null, publishedAt: Date | null = new Date()) {
    const prisma = {
      institutionOwner: { findFirst: vi.fn().mockResolvedValue(link) },
      institution: { findUniqueOrThrow: vi.fn().mockResolvedValue({ publishedAt }) },
    };
    const institutions = {
      update: vi.fn().mockResolvedValue({}),
      get: vi.fn().mockResolvedValue({
        publishedAt: publishedAt?.toISOString() ?? null,
        activity: [],
        owners: [],
      }),
    };
    const media = {
      institutionIdOf: vi.fn().mockResolvedValue(7),
      remove: vi.fn(),
      list: vi.fn().mockResolvedValue([]),
    };
    const owners = new OwnerService(
      prisma as never,
      {} as never,
      {} as never,
      institutions as never,
      media as never,
      {} as never,
    );
    return { owners, prisma, institutions, media };
  }

  it('answers 404 for listings the account does not manage', async () => {
    const { owners, institutions, media } = service(null);
    await expect(owners.detail(5, 7)).rejects.toBeInstanceOf(NotFoundException);
    await expect(owners.update(5, 7, { description: 'x' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(owners.removeMedia(5, 99)).rejects.toBeInstanceOf(NotFoundException);
    expect(institutions.update).not.toHaveBeenCalled();
    expect(media.remove).not.toHaveBeenCalled();
  });

  it('saves detail changes as an owner edit', async () => {
    const { owners, institutions } = service({ role: 'OWNER' });
    await owners.update(5, 7, { description: 'New labs.' });
    expect(institutions.update).toHaveBeenCalledWith(7, { description: 'New labs.' }, 5, {
      byOwner: true,
    });
  });

  it('refuses basic changes once the listing is live, but allows them before', async () => {
    const live = service({ role: 'OWNER' });
    await expect(live.owners.update(5, 7, { name: 'Another name' })).rejects.toThrow(
      /changed by our team/,
    );
    expect(live.institutions.update).not.toHaveBeenCalled();

    const waiting = service({ role: 'OWNER' }, null);
    await waiting.owners.update(5, 7, { name: 'Another name' });
    expect(waiting.institutions.update).toHaveBeenCalled();
  });

  it('hides staff-only details from the owner', async () => {
    const { owners } = service({ role: 'MANAGER' }, null);
    const detail = await owners.detail(5, 7);
    expect(detail).toMatchObject({ role: 'MANAGER', canEditBasics: true });
    expect(detail).not.toHaveProperty('activity');
    expect(detail).not.toHaveProperty('owners');
  });
});

describe('toInternationalPhone', () => {
  it('adds +91 to Indian numbers typed the local way', () => {
    expect(toInternationalPhone('98480 22338')).toBe('+919848022338');
    expect(toInternationalPhone('098480 22338')).toBe('+919848022338');
    expect(toInternationalPhone('91 98480 22338')).toBe('+919848022338');
    expect(toInternationalPhone('040 2345 6789')).toBe('+914023456789');
    expect(toInternationalPhone('+44 20 7123 4567')).toBe('+442071234567');
  });
});
