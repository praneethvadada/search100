import '../src/config/load-env';
import { Prisma, PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/auth/password';
import { PERMISSIONS, ROLES } from '../src/auth/permissions';
import { rebuildSnapshot } from '../src/catalog/snapshot';
import { ulid } from '../src/common/ids';
import { slugify } from '../src/common/text';
import { addOutboxEvent } from '../src/core/outbox.service';
import {
  AREAS,
  ATTRIBUTES,
  BOARDS,
  CATEGORIES,
  CITY,
  COUNTRY,
  COURSES,
  FACILITIES,
  STATE,
  sampleListings,
} from './seed-data';

// Idempotent: safe to run again. Reference data is upserted, sample listings
// are replaced, and an existing admin's password is never changed.

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const production = process.env.NODE_ENV === 'production';

  // Locations
  const country = await prisma.country.upsert({ where: { isoCode: COUNTRY.isoCode }, create: COUNTRY, update: {} });
  const state = await prisma.state.upsert({
    where: { countryId_slug: { countryId: country.id, slug: STATE.slug } },
    create: { ...STATE, countryId: country.id },
    update: {},
  });
  const city = await prisma.city.upsert({
    where: { slug: CITY.slug },
    create: { stateId: state.id, name: CITY.name, slug: CITY.slug, latitude: CITY.lat, longitude: CITY.lng },
    update: {},
  });
  const areaIds = new Map<string, number>();
  const localityIds = new Map<string, number>();
  for (const a of AREAS) {
    const area = await prisma.area.upsert({
      where: { cityId_slug: { cityId: city.id, slug: a.slug } },
      create: { cityId: city.id, name: a.name, slug: a.slug, latitude: a.lat, longitude: a.lng },
      update: { name: a.name, latitude: a.lat, longitude: a.lng },
    });
    areaIds.set(a.slug, area.id);
    await prisma.postalCode.upsert({
      where: { code_areaId: { code: a.pin, areaId: area.id } },
      create: { code: a.pin, areaId: area.id, cityId: city.id },
      update: {},
    });
    for (const name of a.localities ?? []) {
      const locality = await prisma.locality.upsert({
        where: { areaId_slug: { areaId: area.id, slug: slugify(name) } },
        create: { areaId: area.id, name, slug: slugify(name) },
        update: { name },
      });
      localityIds.set(`${a.slug}:${name}`, locality.id);
    }
  }

  // Categories (parents first), their attributes, boards, facilities and courses
  const categoryIds = new Map<string, number>();
  for (const [i, c] of CATEGORIES.entries()) {
    const data = {
      name: c.name,
      singular: c.singular,
      keywords: c.keywords,
      schemaType: c.schemaType,
      sortOrder: (i + 1) * 10,
      parentId: c.parent ? (categoryIds.get(c.parent) ?? null) : null,
    };
    const category = await prisma.category.upsert({ where: { slug: c.slug }, create: { slug: c.slug, ...data }, update: data });
    categoryIds.set(c.slug, category.id);
  }
  const parentOf = new Map(CATEGORIES.map((c) => [c.slug, c.parent]));
  const withAncestors = (slug: string): string[] => {
    const parent = parentOf.get(slug);
    return parent ? [slug, ...withAncestors(parent)] : [slug];
  };

  const attributeIds = new Map<string, number>();
  for (const [i, a] of ATTRIBUTES.entries()) {
    const categoryId = categoryIds.get(a.category);
    if (!categoryId) throw new Error(`Unknown category ${a.category}`);
    const data = {
      label: a.label,
      type: a.type,
      options: a.options ?? Prisma.DbNull,
      unit: a.unit ?? null,
      showOnCard: a.showOnCard ?? false,
      isFilterable: a.isFilterable ?? false,
      sortOrder: i,
    };
    const attribute = await prisma.categoryAttribute.upsert({
      where: { categoryId_key: { categoryId, key: a.key } },
      create: { categoryId, key: a.key, ...data },
      update: data,
    });
    attributeIds.set(`${a.category}:${a.key}`, attribute.id);
  }

  const boardIds = new Map<string, number>();
  for (const [i, b] of BOARDS.entries()) {
    const board = await prisma.board.upsert({
      where: { slug: b.slug },
      create: { ...b, sortOrder: i },
      update: { name: b.name, shortName: b.shortName, sortOrder: i },
    });
    boardIds.set(b.slug, board.id);
  }
  const facilityIds = new Map<string, number>();
  for (const name of FACILITIES) {
    const facility = await prisma.facility.upsert({ where: { slug: slugify(name) }, create: { name, slug: slugify(name) }, update: { name } });
    facilityIds.set(name, facility.id);
  }
  const courseIds = new Map<string, number>();
  for (const c of COURSES) {
    const course = await prisma.course.upsert({ where: { slug: c.slug }, create: c, update: { name: c.name, kind: c.kind } });
    courseIds.set(c.slug, course.id);
  }

  // Permissions, roles and the first super admin
  const permissionIds = new Map<string, number>();
  for (const [key, description] of Object.entries(PERMISSIONS)) {
    const permission = await prisma.permission.upsert({ where: { key }, create: { key, description }, update: { description } });
    permissionIds.set(key, permission.id);
  }
  for (const [key, role] of Object.entries(ROLES)) {
    const saved = await prisma.role.upsert({
      where: { key },
      create: { key, name: role.name, description: role.description },
      update: { name: role.name, description: role.description },
    });
    const keys = role.permissions === '*' ? [...permissionIds.keys()] : role.permissions;
    await prisma.rolePermission.deleteMany({ where: { roleId: saved.id } });
    await prisma.rolePermission.createMany({
      data: keys.map((k) => ({ roleId: saved.id, permissionId: permissionIds.get(k) as number })),
    });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    if (production && adminPassword.includes('dev-only')) {
      throw new Error('SEED_ADMIN_PASSWORD still has the development value.');
    }
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    const admin =
      existing ??
      (await prisma.user.create({
        data: { email: adminEmail, name: 'Super admin', kind: 'ADMIN', passwordHash: await hashPassword(adminPassword) },
      }));
    const superAdmin = await prisma.role.findUniqueOrThrow({ where: { key: 'super_admin' } });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: admin.id, roleId: superAdmin.id } },
      create: { userId: admin.id, roleId: superAdmin.id },
      update: {},
    });
    console.log(existing ? `Admin ${adminEmail} already exists (password unchanged).` : `Created admin ${adminEmail}.`);
  }

  // Sample listings, for development only
  const withSamples = process.env.SEED_SAMPLE_DATA === 'true' && !production;
  if (withSamples) {
    const samples = sampleListings();
    for (const s of samples) {
      const primaryCategoryId = categoryIds.get(s.category) as number;
      const now = Date.now();
      const data = {
        name: s.name,
        shortDescription: s.shortDescription,
        description: s.description,
        establishedYear: s.establishedYear,
        ownershipType: s.ownershipType,
        primaryCategoryId,
        cityId: city.id,
        areaId: areaIds.get(s.area) as number,
        localityId: s.locality ? (localityIds.get(`${s.area}:${s.locality}`) ?? null) : null,
        pinCode: s.pinCode,
        addressLine: s.addressLine,
        latitude: s.lat,
        longitude: s.lng,
        phone: s.phone,
        whatsapp: s.whatsapp,
        email: s.email,
        website: s.website,
        openingHours: s.openingHours,
        feeMin: s.feeMin,
        feeMax: s.feeMax,
        feePeriod: s.feePeriod,
        admissionsOpen: s.admissionsOpen,
        publicationStatus: 'PUBLISHED' as const,
        publishedAt: new Date(now - 90 * 86_400_000),
        verificationStatus: s.verified ? ('VERIFIED' as const) : ('UNVERIFIED' as const),
        verifiedAt: s.verified ? new Date(now - s.lastCheckedDaysAgo * 86_400_000) : null,
        lastCheckedAt: new Date(now - s.lastCheckedDaysAgo * 86_400_000),
        dataSource: 'Fictional sample data for development',
        isSample: true,
      };
      const institution = await prisma.institution.upsert({
        where: { slug: s.slug },
        create: { slug: s.slug, publicId: ulid(), ...data },
        update: data,
      });
      const id = institution.id;
      await prisma.$transaction([
        prisma.institutionCategory.deleteMany({ where: { institutionId: id } }),
        prisma.institutionCategory.createMany({
          data: withAncestors(s.category).map((slug) => ({ institutionId: id, categoryId: categoryIds.get(slug) as number })),
        }),
        prisma.institutionBoard.deleteMany({ where: { institutionId: id } }),
        prisma.institutionBoard.createMany({ data: s.boards.map((b) => ({ institutionId: id, boardId: boardIds.get(b) as number })) }),
        prisma.institutionFacility.deleteMany({ where: { institutionId: id } }),
        prisma.institutionFacility.createMany({
          data: s.facilities.map((f) => ({ institutionId: id, facilityId: facilityIds.get(f) as number })),
        }),
        prisma.institutionCourse.deleteMany({ where: { institutionId: id } }),
        prisma.institutionCourse.createMany({
          data: s.courses.map((c) => ({
            institutionId: id,
            courseId: courseIds.get(c.slug) as number,
            feeMin: c.feeMin ?? null,
            feeMax: c.feeMax ?? null,
            feePeriod: c.feePeriod ?? null,
            durationMonths: c.durationMonths ?? null,
          })),
        }),
        prisma.institutionAttributeValue.deleteMany({ where: { institutionId: id } }),
        prisma.institutionAttributeValue.createMany({
          data: Object.entries(s.attributes).flatMap(([key, value]) => {
            const attributeId = withAncestors(s.category)
              .map((slug) => attributeIds.get(`${slug}:${key}`))
              .find((v) => v !== undefined);
            return attributeId ? [{ institutionId: id, attributeId, value: value as Prisma.InputJsonValue }] : [];
          }),
        }),
      ]);
    }
    console.log(`Seeded ${samples.length} sample listings.`);
  }

  // Prepared card and profile JSON for every published listing
  const published = await prisma.institution.findMany({
    where: { publicationStatus: 'PUBLISHED', deletedAt: null },
    select: { id: true },
  });
  for (const { id } of published) await rebuildSnapshot(prisma, id);
  console.log(`Built ${published.length} listing snapshots.`);

  // Clears API caches and refreshes web pages, once the worker is running.
  await addOutboxEvent(prisma, { type: 'catalog.reseeded', aggregateId: 'seed', payload: {} });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
