import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type CategoryAttribute } from '@prisma/client';
import type {
  AdminActivity,
  AdminInstitutionDetail,
  AdminInstitutionRow,
  AttributeValue,
  CursorPage,
} from '@search100/contracts';
import { ulid } from '../common/ids';
import { slugify } from '../common/text';
import { addOutboxEvent, OutboxService } from '../core/outbox.service';
import { PrismaService } from '../core/prisma.service';
import { TaxonomyService } from '../core/taxonomy.service';
import { locatorInclude, locatorOf } from '../catalog/snapshot';
import { AdminMediaService } from './admin-media.service';
import type { CreateInstitution, ListInstitutions, UpdateInstitution } from './institution.schemas';

type Tx = Prisma.TransactionClient;
type CourseInput = NonNullable<UpdateInstitution['courses']>[number];

/**
 * Admin writes. Each write changes the listing, records an audit entry and
 * queues an outbox event in one transaction; the worker then rebuilds the
 * snapshot and refreshes exactly the affected pages, usually within a second.
 */
@Injectable()
export class AdminInstitutionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly taxonomy: TaxonomyService,
    private readonly outbox: OutboxService,
    private readonly media: AdminMediaService,
  ) {}

  async list(query: ListInstitutions): Promise<CursorPage<AdminInstitutionRow>> {
    const digits = query.q?.replace(/\D/g, '') ?? '';
    const rows = await this.prisma.institution.findMany({
      where: {
        deletedAt: null,
        ...(query.status ? { publicationStatus: query.status } : {}),
        ...(query.verification ? { verificationStatus: query.verification } : {}),
        ...(query.areaId ? { areaId: query.areaId } : {}),
        ...(query.source === 'owners' ? { submittedAt: { not: null }, publishedAt: null } : {}),
        ...(query.categoryId ? { categories: { some: { categoryId: query.categoryId } } } : {}),
        ...(query.q
          ? {
              OR: [
                { name: { contains: query.q } },
                { slug: { contains: query.q } },
                ...(digits.length >= 5
                  ? [{ phone: { contains: digits } }, { whatsapp: { contains: digits } }]
                  : []),
              ],
            }
          : {}),
        ...(query.cursor ? { id: { lt: query.cursor } } : {}),
      },
      orderBy: { id: 'desc' },
      take: query.limit + 1,
      select: {
        id: true,
        publicId: true,
        slug: true,
        name: true,
        publicationStatus: true,
        verificationStatus: true,
        isSample: true,
        updatedAt: true,
        submittedAt: true,
        primaryCategory: { select: { singular: true } },
        area: { select: { name: true } },
        city: { select: { name: true } },
      },
    });
    const items = rows.slice(0, query.limit);
    return {
      items: items.map((r) => ({
        id: r.id,
        publicId: r.publicId,
        slug: r.slug,
        name: r.name,
        category: r.primaryCategory.singular,
        area: r.area.name,
        city: r.city.name,
        publicationStatus: r.publicationStatus,
        verificationStatus: r.verificationStatus,
        isSample: r.isSample,
        updatedAt: r.updatedAt.toISOString(),
        submittedAt: r.submittedAt?.toISOString() ?? null,
      })),
      nextCursor: rows.length > query.limit ? String(items[items.length - 1].id) : null,
    };
  }

  async get(id: number): Promise<AdminInstitutionDetail> {
    const row = await this.prisma.institution.findFirst({
      where: { id, deletedAt: null },
      include: {
        categories: { select: { categoryId: true } },
        boards: { select: { boardId: true } },
        facilities: { select: { facilityId: true } },
        attributeValues: { select: { attributeId: true, value: true } },
        courses: { include: { course: { select: { name: true } } } },
        owners: {
          orderBy: { grantedAt: 'asc' },
          include: {
            merchant: {
              select: { phone: true, user: { select: { id: true, name: true, email: true } } },
            },
          },
        },
      },
    });
    if (!row) throw new NotFoundException();
    const [media, activity] = await Promise.all([
      this.media.list(id),
      this.activity({ institutionId: id, take: 25 }),
    ]);

    return {
      id: row.id,
      publicId: row.publicId,
      slug: row.slug,
      name: row.name,
      shortDescription: row.shortDescription,
      description: row.description,
      establishedYear: row.establishedYear,
      ownershipType: row.ownershipType,
      primaryCategoryId: row.primaryCategoryId,
      categoryIds: this.chosenExtras(
        row.primaryCategoryId,
        row.categories.map((c) => c.categoryId),
      ),
      cityId: row.cityId,
      areaId: row.areaId,
      localityId: row.localityId,
      pinCode: row.pinCode,
      addressLine: row.addressLine,
      latitude: row.latitude === null ? null : Number(row.latitude),
      longitude: row.longitude === null ? null : Number(row.longitude),
      phone: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      website: row.website,
      socialLinks: stringRecord(row.socialLinks),
      openingHours: stringRecord(row.openingHours),
      feeMin: row.feeMin,
      feeMax: row.feeMax,
      feePeriod: row.feePeriod,
      admissionsOpen: row.admissionsOpen,
      admissionsCloseOn: row.admissionsCloseOn?.toISOString().slice(0, 10) ?? null,
      boardIds: row.boards.map((b) => b.boardId),
      facilityIds: row.facilities.map((f) => f.facilityId),
      attributes: Object.fromEntries(
        row.attributeValues.map((v) => [String(v.attributeId), v.value as AttributeValue]),
      ),
      courses: row.courses
        .sort((a, b) => a.course.name.localeCompare(b.course.name))
        .map((c) => ({
          courseId: c.courseId,
          feeMin: c.feeMin,
          feeMax: c.feeMax,
          feePeriod: c.feePeriod,
          durationMonths: c.durationMonths,
          seats: c.seats,
        })),
      dataSource: row.dataSource,
      publicationStatus: row.publicationStatus,
      verificationStatus: row.verificationStatus,
      verifiedAt: row.verifiedAt?.toISOString() ?? null,
      lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      isSample: row.isSample,
      publicPath: row.publicationStatus === 'PUBLISHED' ? `/institution/${row.slug}/` : null,
      media,
      activity,
      owners: row.owners.map((o) => ({
        userId: o.merchant.user.id,
        name: o.merchant.user.name,
        email: o.merchant.user.email,
        phone: o.merchant.phone,
        role: o.role,
      })),
      submittedAt: row.submittedAt?.toISOString() ?? null,
      ownerUpdatedAt: row.ownerUpdatedAt?.toISOString() ?? null,
    };
  }

  /**
   * `submittedBy` is set when an institution owner sends a new listing in from the owner
   * panel: they are linked to it as its owner, and it waits as a draft for staff to check.
   */
  async create(
    input: CreateInstitution,
    actorId: number,
    submittedBy?: { merchantId: number },
  ): Promise<AdminInstitutionDetail> {
    const area = this.requireArea(input.areaId);
    this.requireCategories([input.primaryCategoryId, ...(input.categoryIds ?? [])]);
    const slug = input.slug ?? (await this.uniqueSlug(`${input.name} ${area.name}`));
    const {
      categoryIds,
      boardIds,
      facilityIds,
      attributes,
      courses,
      openingHours,
      socialLinks,
      areaId,
      admissionsCloseOn,
      slug: _slug,
      ...scalars
    } = input;

    const created = await this.write(async (tx) => {
      const row = await tx.institution.create({
        data: {
          ...scalars,
          ...jsonFields({ openingHours, socialLinks }),
          publicId: ulid(),
          slug,
          areaId: area.id,
          cityId: area.cityId,
          admissionsCloseOn: admissionsCloseOn ? new Date(admissionsCloseOn) : null,
          createdById: actorId,
          updatedById: actorId,
          ...(submittedBy ? { submittedAt: new Date(), ownerUpdatedAt: new Date() } : {}),
        },
      });
      if (submittedBy) {
        await tx.institutionOwner.create({
          data: { institutionId: row.id, merchantId: submittedBy.merchantId, role: 'OWNER' },
        });
      }
      const categorySet = await this.replaceCategories(
        tx,
        row.id,
        input.primaryCategoryId,
        categoryIds ?? [],
      );
      if (boardIds) await this.replaceBoards(tx, row.id, boardIds);
      if (facilityIds) await this.replaceFacilities(tx, row.id, facilityIds);
      if (attributes) await this.replaceAttributes(tx, row.id, categorySet, attributes);
      if (courses) await this.replaceCourses(tx, row.id, courses);
      await this.audit(
        tx,
        actorId,
        submittedBy ? 'institution.submit' : 'institution.create',
        row.id,
        { after: input },
      );
      // New listings start as drafts, so there is nothing public to refresh yet.
      return row;
    });
    return this.get(created.id);
  }

  /** `byOwner`: the change came from the owner panel (recorded so staff can see it). */
  async update(
    id: number,
    input: UpdateInstitution,
    actorId: number,
    options: { byOwner?: boolean } = {},
  ): Promise<AdminInstitutionDetail> {
    // Record only what really changed: editors send the whole form.
    const previous = await this.get(id);
    const changed = changedFields(
      input,
      previous,
      this.chosenExtras(previous.primaryCategoryId, previous.categoryIds),
    );
    if (!changed.length) return previous;

    const {
      categoryIds,
      boardIds,
      facilityIds,
      attributes,
      courses,
      openingHours,
      socialLinks,
      areaId,
      admissionsCloseOn,
      ...scalars
    } = input;
    const area = areaId !== undefined ? this.requireArea(areaId) : null;
    if (input.primaryCategoryId !== undefined || categoryIds) {
      this.requireCategories([
        ...(input.primaryCategoryId ? [input.primaryCategoryId] : []),
        ...(categoryIds ?? []),
      ]);
    }

    await this.write(async (tx) => {
      const before = await tx.institution.findFirst({
        where: { id, deletedAt: null },
        include: {
          ...locatorInclude,
          categories: { select: { categoryId: true, category: { select: { slug: true } } } },
        },
      });
      if (!before) throw new NotFoundException();
      const fees = {
        min: input.feeMin !== undefined ? input.feeMin : before.feeMin,
        max: input.feeMax !== undefined ? input.feeMax : before.feeMax,
      };
      if (fees.min != null && fees.max != null && fees.min > fees.max) {
        throw new BadRequestException({
          message: 'Some fields are missing or invalid.',
          issues: [{ path: 'feeMin', message: 'feeMin must not exceed feeMax' }],
        });
      }

      if (scalars.slug && scalars.slug !== before.slug) {
        // Keep old links working: the previous profile URL redirects to the new one.
        const from = `/institution/${before.slug}/`;
        const to = `/institution/${scalars.slug}/`;
        await tx.redirect.upsert({
          where: { fromPath: from },
          create: { fromPath: from, toPath: to, statusCode: 301 },
          update: { toPath: to },
        });
        await tx.redirect.updateMany({ where: { toPath: from }, data: { toPath: to } });
      }

      await tx.institution.update({
        where: { id },
        data: {
          ...scalars,
          ...jsonFields({ openingHours, socialLinks }),
          ...(area ? { areaId: area.id, cityId: area.cityId } : {}),
          ...(admissionsCloseOn !== undefined
            ? { admissionsCloseOn: admissionsCloseOn ? new Date(admissionsCloseOn) : null }
            : {}),
          updatedById: actorId,
          ...(options.byOwner ? { ownerUpdatedAt: new Date() } : {}),
        },
      });

      const primaryId = input.primaryCategoryId ?? before.primaryCategoryId;
      let categorySet: Set<number>;
      if (input.primaryCategoryId !== undefined || categoryIds) {
        const extras =
          categoryIds ??
          this.chosenExtras(
            before.primaryCategoryId,
            before.categories.map((c) => c.categoryId),
          );
        categorySet = await this.replaceCategories(tx, id, primaryId, extras);
      } else {
        categorySet = new Set(before.categories.map((c) => c.categoryId));
      }
      if (boardIds) await this.replaceBoards(tx, id, boardIds);
      if (facilityIds) await this.replaceFacilities(tx, id, facilityIds);
      if (attributes) {
        await this.replaceAttributes(tx, id, categorySet, attributes);
      } else {
        // Values of attributes from categories the listing no longer has are dropped.
        await tx.institutionAttributeValue.deleteMany({
          where: { institutionId: id, attribute: { categoryId: { notIn: [...categorySet] } } },
        });
      }
      if (courses) await this.replaceCourses(tx, id, courses);

      const changes = Object.fromEntries(
        changed.map((key) => [key, input[key as keyof UpdateInstitution]]),
      );
      await this.audit(
        tx,
        actorId,
        options.byOwner ? 'institution.owner_update' : 'institution.update',
        id,
        { changes },
      );
      await addOutboxEvent(tx, {
        type: 'listing.changed',
        aggregateId: String(id),
        payload: {
          institutionId: id,
          before: before.publicationStatus === 'PUBLISHED' ? locatorOf(before) : null,
        },
      });
    });
    return this.get(id);
  }

  async setPublication(
    id: number,
    status: 'PUBLISHED' | 'UNPUBLISHED',
    actorId: number,
  ): Promise<AdminInstitutionDetail> {
    await this.write(async (tx) => {
      const before = await tx.institution.findFirst({
        where: { id, deletedAt: null },
        include: locatorInclude,
      });
      if (!before) throw new NotFoundException();
      if (before.publicationStatus === status) return;
      if (
        status === 'PUBLISHED' &&
        !before.phone &&
        !before.whatsapp &&
        !before.email &&
        !before.website
      ) {
        throw new BadRequestException(
          'Add at least one way to contact this institution before publishing.',
        );
      }
      await tx.institution.update({
        where: { id },
        data: {
          publicationStatus: status,
          publishedAt:
            status === 'PUBLISHED' ? (before.publishedAt ?? new Date()) : before.publishedAt,
          updatedById: actorId,
        },
      });
      await this.audit(
        tx,
        actorId,
        status === 'PUBLISHED' ? 'institution.publish' : 'institution.unpublish',
        id,
        {
          from: before.publicationStatus,
          to: status,
        },
      );
      await addOutboxEvent(tx, {
        type: 'listing.changed',
        aggregateId: String(id),
        payload: {
          institutionId: id,
          before: before.publicationStatus === 'PUBLISHED' ? locatorOf(before) : null,
        },
      });
    });
    return this.get(id);
  }

  async setVerified(
    id: number,
    verified: boolean,
    actorId: number,
  ): Promise<AdminInstitutionDetail> {
    await this.write(async (tx) => {
      const before = await tx.institution.findFirst({
        where: { id, deletedAt: null },
        include: locatorInclude,
      });
      if (!before) throw new NotFoundException();
      const now = new Date();
      await tx.institution.update({
        where: { id },
        data: {
          verificationStatus: verified ? 'VERIFIED' : 'UNVERIFIED',
          verifiedAt: verified ? now : null,
          lastCheckedAt: now,
          updatedById: actorId,
        },
      });
      await this.audit(tx, actorId, verified ? 'institution.verify' : 'institution.unverify', id, {
        from: before.verificationStatus,
      });
      if (before.publicationStatus === 'PUBLISHED') {
        await addOutboxEvent(tx, {
          type: 'listing.changed',
          aggregateId: String(id),
          payload: { institutionId: id, before: locatorOf(before) },
        });
      }
    });
    return this.get(id);
  }

  /** Takes a listing off the site and out of the admin list. The row and its history stay. */
  async archive(id: number, actorId: number): Promise<void> {
    await this.write(async (tx) => {
      const before = await tx.institution.findFirst({
        where: { id, deletedAt: null },
        include: locatorInclude,
      });
      if (!before) throw new NotFoundException();
      await tx.institution.update({
        where: { id },
        data: { publicationStatus: 'ARCHIVED', deletedAt: new Date(), updatedById: actorId },
      });
      await this.audit(tx, actorId, 'institution.archive', id, { from: before.publicationStatus });
      if (before.publicationStatus === 'PUBLISHED') {
        await addOutboxEvent(tx, {
          type: 'listing.changed',
          aggregateId: String(id),
          payload: { institutionId: id, before: locatorOf(before) },
        });
      }
    });
  }

  /** Audit entries, newest first, for one listing or for everything. */
  async activity(options: { institutionId?: number; take: number }): Promise<AdminActivity[]> {
    const rows = await this.prisma.auditLog.findMany({
      where: {
        entityType: 'institution',
        ...(options.institutionId ? { entityId: String(options.institutionId) } : {}),
      },
      orderBy: { id: 'desc' },
      take: options.take,
    });
    const actorIds = [
      ...new Set(rows.map((r) => r.actorId).filter((v): v is number => v !== null)),
    ];
    const listingIds = options.institutionId
      ? []
      : [...new Set(rows.map((r) => Number(r.entityId)))];
    const [actors, listings] = await Promise.all([
      actorIds.length
        ? this.prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, name: true },
          })
        : [],
      listingIds.length
        ? this.prisma.institution.findMany({
            where: { id: { in: listingIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);
    const actorName = new Map(actors.map((a) => [a.id, a.name]));
    const listingName = new Map(listings.map((l) => [l.id, l.name]));
    return rows.map((r) => ({
      id: String(r.id),
      action: r.action,
      at: r.createdAt.toISOString(),
      actor: r.actorId ? (actorName.get(r.actorId) ?? 'Removed user') : null,
      listing: options.institutionId
        ? null
        : {
            id: Number(r.entityId),
            name: listingName.get(Number(r.entityId)) ?? `Listing ${r.entityId}`,
          },
      changes: r.changes,
    }));
  }

  // ───────────────────────── helpers ─────────────────────────

  /** Runs a transaction, turns constraint errors into 4xx responses and wakes the worker. */
  private async write<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      const result = await this.prisma.$transaction(work);
      this.outbox.kick();
      return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002')
          throw new ConflictException('That web address (slug) is already in use.');
        if (error.code === 'P2003') {
          throw new BadRequestException(
            'A chosen board, facility, course or locality no longer exists. Reload and try again.',
          );
        }
      }
      throw error;
    }
  }

  private requireArea(areaId: number) {
    const area = this.taxonomy.areaById(areaId);
    if (!area) throw new BadRequestException('Unknown area.');
    return area;
  }

  private requireCategories(ids: number[]): void {
    for (const id of ids) {
      if (!this.taxonomy.categoryById(id)) throw new BadRequestException(`Unknown category ${id}.`);
    }
  }

  /** The extra categories an editor picked, without the primary one and without parents added automatically. */
  private chosenExtras(primaryId: number, stored: number[]): number[] {
    const primaryLine = new Set(this.taxonomy.withAncestors(primaryId));
    const extras = stored.filter((id) => !primaryLine.has(id));
    const parents = new Set(extras.flatMap((id) => this.taxonomy.withAncestors(id).slice(1)));
    return extras.filter((id) => !parents.has(id));
  }

  private async uniqueSlug(text: string): Promise<string> {
    const base = slugify(text) || 'listing';
    for (let n = 1; n < 100; n++) {
      const candidate = n === 1 ? base : `${base}-${n}`;
      const taken = await this.prisma.institution.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!taken) return candidate;
    }
    return `${base}-${ulid().slice(-6).toLowerCase()}`;
  }

  /** Stores the primary and extra categories plus all their parents, so parent pages list them too. */
  private async replaceCategories(
    tx: Tx,
    institutionId: number,
    primaryId: number,
    extraIds: number[],
  ): Promise<Set<number>> {
    const ids = new Set<number>();
    for (const id of [primaryId, ...extraIds])
      for (const c of this.taxonomy.withAncestors(id)) ids.add(c);
    await tx.institutionCategory.deleteMany({ where: { institutionId } });
    await tx.institutionCategory.createMany({
      data: [...ids].map((categoryId) => ({ institutionId, categoryId })),
    });
    return ids;
  }

  private async replaceBoards(tx: Tx, institutionId: number, boardIds: number[]): Promise<void> {
    await tx.institutionBoard.deleteMany({ where: { institutionId } });
    await tx.institutionBoard.createMany({
      data: [...new Set(boardIds)].map((boardId) => ({ institutionId, boardId })),
    });
  }

  private async replaceFacilities(
    tx: Tx,
    institutionId: number,
    facilityIds: number[],
  ): Promise<void> {
    await tx.institutionFacility.deleteMany({ where: { institutionId } });
    await tx.institutionFacility.createMany({
      data: [...new Set(facilityIds)].map((facilityId) => ({ institutionId, facilityId })),
    });
  }

  /** Checks each value against its attribute's type and options. Empty values are removed. */
  private async replaceAttributes(
    tx: Tx,
    institutionId: number,
    categories: Set<number>,
    values: Record<string, AttributeValue>,
  ): Promise<void> {
    const definitions = await tx.categoryAttribute.findMany({
      where: { categoryId: { in: [...categories] } },
    });
    const byId = new Map(definitions.map((d) => [d.id, d]));
    const rows: Prisma.InstitutionAttributeValueCreateManyInput[] = [];
    for (const [key, raw] of Object.entries(values)) {
      const definition = byId.get(Number(key));
      if (!definition)
        throw new BadRequestException(
          `Attribute ${key} does not apply to this listing's categories.`,
        );
      const value = attributeValue(definition, raw);
      if (value !== null) rows.push({ institutionId, attributeId: definition.id, value });
    }
    await tx.institutionAttributeValue.deleteMany({ where: { institutionId } });
    if (rows.length) await tx.institutionAttributeValue.createMany({ data: rows });
  }

  private async replaceCourses(
    tx: Tx,
    institutionId: number,
    courses: CourseInput[],
  ): Promise<void> {
    const unique = new Map(courses.map((c) => [c.courseId, c]));
    for (const c of unique.values()) {
      if (c.feeMin != null && c.feeMax != null && c.feeMin > c.feeMax) {
        throw new BadRequestException('A course fee range starts above where it ends.');
      }
    }
    await tx.institutionCourse.deleteMany({ where: { institutionId } });
    if (unique.size) {
      await tx.institutionCourse.createMany({
        data: [...unique.values()].map((c) => ({
          institutionId,
          courseId: c.courseId,
          feeMin: c.feeMin ?? null,
          feeMax: c.feeMax ?? null,
          feePeriod: c.feePeriod ?? null,
          durationMonths: c.durationMonths ?? null,
          seats: c.seats ?? null,
        })),
      });
    }
  }

  private audit(tx: Tx, actorId: number, action: string, entityId: number, changes: unknown) {
    return tx.auditLog.create({
      data: {
        actorId,
        action,
        entityType: 'institution',
        entityId: String(entityId),
        changes: JSON.parse(JSON.stringify(changes)) as Prisma.InputJsonValue,
      },
    });
  }
}

/** Nullable JSON columns need Prisma.DbNull rather than null. Undefined leaves them unchanged. */
function jsonFields(input: {
  openingHours?: Record<string, string> | null;
  socialLinks?: Record<string, string | undefined> | null;
}): Pick<Prisma.InstitutionUncheckedUpdateInput, 'openingHours' | 'socialLinks'> {
  const out: Pick<Prisma.InstitutionUncheckedUpdateInput, 'openingHours' | 'socialLinks'> = {};
  if (input.openingHours !== undefined) {
    out.openingHours =
      input.openingHours && Object.keys(input.openingHours).length
        ? input.openingHours
        : Prisma.DbNull;
  }
  if (input.socialLinks !== undefined) {
    const links = Object.fromEntries(Object.entries(input.socialLinks ?? {}).filter(([, v]) => v));
    out.socialLinks = Object.keys(links).length ? links : Prisma.DbNull;
  }
  return out;
}

function stringRecord(value: Prisma.JsonValue | null): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string'),
  );
}

/** A value in the shape its attribute expects, null when empty. Throws on the wrong shape. */
export function attributeValue(
  definition: Pick<CategoryAttribute, 'label' | 'type' | 'options'>,
  raw: AttributeValue,
): AttributeValue | null {
  const options = Array.isArray(definition.options)
    ? (definition.options as { value: string }[]).map((o) => o.value)
    : [];
  const invalid = (expected: string) =>
    new BadRequestException(`${definition.label}: ${expected}.`);
  switch (definition.type) {
    case 'TEXT':
      if (typeof raw !== 'string') throw invalid('enter text');
      return raw.trim() || null;
    case 'NUMBER':
      if (raw === '') return null;
      if (typeof raw !== 'number' || !Number.isFinite(raw)) throw invalid('enter a number');
      return raw;
    case 'BOOLEAN':
      if (typeof raw !== 'boolean') throw invalid('choose yes or no');
      return raw;
    case 'SELECT':
      if (raw === '') return null;
      if (typeof raw !== 'string' || !options.includes(raw))
        throw invalid('choose one of the options');
      return raw;
    case 'MULTI_SELECT':
      if (!Array.isArray(raw) || raw.some((v) => !options.includes(v)))
        throw invalid('choose from the options');
      return raw.length ? [...new Set(raw)] : null;
    default:
      return null;
  }
}

/**
 * The fields of an edit whose value differs from the listing as it was. Empty values
 * (null, "", [], {}) count as the same, and lists compare without regard to order.
 * `previousExtras` are the extra categories as picked, for comparing `categoryIds`.
 */
export function changedFields(input: object, previous: object, previousExtras: number[]): string[] {
  const before = previous as Record<string, unknown>;
  return Object.entries(input)
    .filter(
      ([key, value]) =>
        value !== undefined &&
        !sameValue(value, key === 'categoryIds' ? previousExtras : before[key]),
    )
    .map(([key]) => key);
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalised(a)) === JSON.stringify(normalised(b));
}

function normalised(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return null;
  if (Array.isArray(value)) {
    if (!value.length) return null;
    const items = value.map(normalised);
    return items.every((item) => typeof item === 'number')
      ? [...(items as number[])].sort((x, y) => x - y)
      : items.map((item) => JSON.stringify(item)).sort();
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => [key, normalised(item)] as const)
      .filter(([, item]) => item !== null)
      .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
    return entries.length ? Object.fromEntries(entries) : null;
  }
  return value;
}
