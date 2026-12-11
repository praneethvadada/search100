import type { AdminOptions, OwnerListingDetail } from '@search100/contracts';
import { describe, expect, it } from 'vitest';
import {
  attributeDefinitions,
  errorsFromIssues,
  listingCategoryIds,
  normaliseUrl,
  parseAmount,
  snapshot,
  toForm,
  toPayload,
} from '../lib/listing-form';

const options: AdminOptions = {
  cities: [
    {
      id: 1,
      name: 'Hyderabad',
      areas: [{ id: 10, name: 'Kukatpally', localities: [{ id: 100, name: 'KPHB Colony' }] }],
    },
  ],
  categories: [
    {
      id: 1,
      parentId: null,
      name: 'Schools',
      singular: 'School',
      attributes: [
        {
          id: 7,
          key: 'medium',
          label: 'Medium',
          type: 'SELECT',
          options: [{ value: 'english', label: 'English' }],
          unit: null,
          isRequired: false,
        },
      ],
    },
    {
      id: 2,
      parentId: null,
      name: 'Coaching centres',
      singular: 'Coaching centre',
      attributes: [
        {
          id: 8,
          key: 'batch',
          label: 'Batch size',
          type: 'NUMBER',
          options: [],
          unit: 'students',
          isRequired: false,
        },
      ],
    },
    {
      id: 3,
      parentId: 2,
      name: 'JEE coaching centres',
      singular: 'JEE coaching centre',
      attributes: [
        {
          id: 9,
          key: 'online',
          label: 'Online classes',
          type: 'BOOLEAN',
          options: [],
          unit: null,
          isRequired: false,
        },
      ],
    },
  ],
  boards: [{ id: 1, name: 'Central Board of Secondary Education', shortName: 'CBSE' }],
  facilities: [{ id: 1, name: 'Library' }],
  courses: [{ id: 5, name: 'JEE Main', kind: 'Entrance exam' }],
};

describe('categories and their fields', () => {
  it('adds parent categories', () => {
    expect(
      listingCategoryIds({ primaryCategoryId: '3', extraCategoryIds: [] }, options).sort(),
    ).toEqual([2, 3]);
  });

  it('shows the fields of every category the listing is under', () => {
    expect(attributeDefinitions([2, 3], options).map((a) => a.id)).toEqual([8, 9]);
  });
});

describe('reading what people type', () => {
  it('reads Indian-style amounts', () => {
    expect(parseAmount('1,20,000')).toBe(120000);
    expect(parseAmount('₹ 85000')).toBe(85000);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('about 1 lakh')).toBeNaN();
  });

  it('adds https to bare web addresses', () => {
    expect(normaliseUrl('example.com')).toBe('https://example.com');
    expect(normaliseUrl('http://example.com')).toBe('http://example.com');
  });
});

describe('toPayload', () => {
  const filled = () => ({
    ...toForm(null, options),
    name: 'Bright Minds JEE Academy',
    primaryCategoryId: '3',
    areaId: '10',
    addressLine: 'Road 4, KPHB Colony',
    feeMin: '1,20,000',
    coordinates: '17.49, 78.39',
    website: 'brightminds.example',
    attributes: { '8': '25', '9': 'yes', '7': 'english' },
    hours: [
      { key: 'a', days: 'Monday to Saturday', hours: '7 am to 8 pm' },
      { key: 'b', days: '', hours: '' },
    ],
  });

  it('sends the basics while the listing has never been published', () => {
    const result = toPayload(filled(), options, { basics: true });
    expect(result.errors).toBeNull();
    expect(result.payload).toMatchObject({
      name: 'Bright Minds JEE Academy',
      primaryCategoryId: 3,
      categoryIds: [],
      areaId: 10,
      localityId: null,
      feeMin: 120000,
      feeMax: null,
      feePeriod: 'YEAR',
      website: 'https://brightminds.example',
      openingHours: { 'Monday to Saturday': '7 am to 8 pm' },
      socialLinks: null,
      // The school field (7) is dropped: this listing is not a school.
      attributes: { '8': 25, '9': true },
    });
    // Staff-only fields are never sent from the owner site.
    for (const field of ['slug', 'dataSource', 'latitude', 'longitude'])
      expect(result.payload).not.toHaveProperty(field);
  });

  it('leaves the basics out once the listing is live', () => {
    const result = toPayload(filled(), options, { basics: false });
    expect(result.errors).toBeNull();
    for (const field of [
      'name',
      'primaryCategoryId',
      'categoryIds',
      'areaId',
      'localityId',
      'addressLine',
      'pinCode',
      'boardIds',
      'ownershipType',
    ]) {
      expect(result.payload, field).not.toHaveProperty(field);
    }
    expect(result.payload).toMatchObject({ feeMin: 120000, attributes: { '8': 25, '9': true } });
  });

  it('points at fields it cannot read', () => {
    const result = toPayload({ ...filled(), feeMax: 'one lakh', primaryCategoryId: '' }, options, {
      basics: true,
    });
    expect(result.payload).toBeNull();
    expect(Object.keys(result.errors ?? {}).sort()).toEqual(['feeMax', 'primaryCategoryId']);
  });
});

describe('errorsFromIssues', () => {
  it('maps API paths to editor fields with plain messages', () => {
    expect(
      errorsFromIssues([
        { path: 'latitude', message: 'Number must be less than or equal to 90' },
        { path: 'socialLinks.instagram', message: 'Invalid url' },
        { path: 'feeMin', message: 'feeMin must not exceed feeMax' },
      ]),
    ).toEqual({
      coordinates: 'Number must be less than or equal to 90',
      'social.instagram': 'Enter a full web address, like https://example.com.',
      feeMin: 'The lower fee is more than the upper fee.',
    });
  });
});

describe('toForm', () => {
  it('round-trips a saved listing without changes', () => {
    const listing = {
      name: 'Bright Minds',
      slug: 'bright-minds-kukatpally',
      shortDescription: null,
      description: null,
      establishedYear: 2009,
      ownershipType: 'PRIVATE',
      primaryCategoryId: 3,
      categoryIds: [3],
      cityId: 1,
      areaId: 10,
      localityId: 100,
      pinCode: '500072',
      addressLine: 'Road 4',
      latitude: 17.49,
      longitude: 78.39,
      phone: '+914012345678',
      whatsapp: null,
      email: null,
      website: null,
      socialLinks: { instagram: 'https://instagram.com/brightminds' },
      openingHours: { 'Monday to Saturday': '7 am to 8 pm' },
      feeMin: 120000,
      feeMax: 150000,
      feePeriod: 'YEAR',
      admissionsOpen: true,
      admissionsCloseOn: '2027-03-31',
      boardIds: [],
      facilityIds: [1],
      attributes: { '9': true },
      courses: [
        {
          courseId: 5,
          feeMin: 120000,
          feeMax: null,
          feePeriod: 'COURSE',
          durationMonths: 24,
          seats: 60,
        },
      ],
      dataSource: null,
    } as unknown as OwnerListingDetail;
    const form = toForm(listing, options);
    expect(form.coordinates).toBe('17.49, 78.39');
    expect(form.attributes['9']).toBe('yes');
    expect(snapshot(form)).toBe(snapshot(toForm(listing, options)));
    const { payload } = toPayload(form, options, { basics: true });
    expect(payload).toMatchObject({
      localityId: 100,
      socialLinks: { instagram: 'https://instagram.com/brightminds' },
      courses: [
        {
          courseId: 5,
          feeMin: 120000,
          feeMax: null,
          feePeriod: 'COURSE',
          durationMonths: 24,
          seats: 60,
        },
      ],
      admissionsCloseOn: '2027-03-31',
      attributes: { '9': true },
    });
  });
});
