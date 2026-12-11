import { Injectable } from '@nestjs/common';
import type { AdminOptions, AdminOverview, AttributeType } from '@search100/contracts';
import { PrismaService } from '../core/prisma.service';
import { TaxonomyService } from '../core/taxonomy.service';
import { AdminInstitutionsService } from './admin-institutions.service';

const STALE_AFTER_DAYS = 180;

/** Read-only data for the admin panel: form options and the dashboard. */
@Injectable()
export class AdminMetaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly taxonomy: TaxonomyService,
    private readonly institutions: AdminInstitutionsService,
  ) {}

  async options(): Promise<AdminOptions> {
    const [localities, attributes, facilities, courses] = await Promise.all([
      this.prisma.locality.findMany({ select: { id: true, areaId: true, name: true }, orderBy: { name: 'asc' } }),
      this.prisma.categoryAttribute.findMany({ orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }] }),
      this.prisma.facility.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      this.prisma.course.findMany({ select: { id: true, name: true, kind: true }, orderBy: { name: 'asc' } }),
    ]);
    const localitiesByArea = new Map<number, { id: number; name: string }[]>();
    for (const l of localities) {
      const list = localitiesByArea.get(l.areaId) ?? [];
      list.push({ id: l.id, name: l.name });
      localitiesByArea.set(l.areaId, list);
    }
    return {
      cities: this.taxonomy.cities.map((city) => ({
        id: city.id,
        name: city.name,
        areas: this.taxonomy.areasOf(city.id).map((area) => ({
          id: area.id,
          name: area.name,
          localities: localitiesByArea.get(area.id) ?? [],
        })),
      })),
      categories: this.taxonomy.categories.map((c) => ({
        id: c.id,
        parentId: c.parentId,
        name: c.name,
        singular: c.singular,
        attributes: attributes
          .filter((a) => a.categoryId === c.id)
          .map((a) => ({
            id: a.id,
            key: a.key,
            label: a.label,
            type: a.type as AttributeType,
            options: Array.isArray(a.options) ? (a.options as { value: string; label: string }[]) : [],
            unit: a.unit,
            isRequired: a.isRequired,
          })),
      })),
      boards: this.taxonomy.boards.map((b) => ({ id: b.id, name: b.name, shortName: b.shortName })),
      facilities,
      courses,
    };
  }

  async overview(): Promise<AdminOverview> {
    const live = { deletedAt: null };
    const published = { ...live, publicationStatus: 'PUBLISHED' as const };
    const staleBefore = new Date(Date.now() - STALE_AFTER_DAYS * 24 * 3600 * 1000);
    const [byStatus, verified, stale, withoutPhotos, recent, pending, failing, oldest, claims, submissions] = await Promise.all([
      this.prisma.institution.groupBy({ by: ['publicationStatus'], where: live, _count: { _all: true } }),
      this.prisma.institution.count({ where: { ...live, verificationStatus: 'VERIFIED' } }),
      this.prisma.institution.count({
        where: { ...published, OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: staleBefore } }] },
      }),
      this.prisma.institution.count({
        where: { ...published, media: { none: { status: 'READY', kind: { in: ['COVER', 'GALLERY'] } } } },
      }),
      this.institutions.activity({ take: 12 }),
      this.prisma.outboxEvent.count({ where: { processedAt: null } }),
      this.prisma.outboxEvent.count({ where: { processedAt: null, lastError: { not: null } } }),
      this.prisma.outboxEvent.findFirst({ where: { processedAt: null }, orderBy: { id: 'asc' }, select: { createdAt: true } }),
      this.prisma.ownershipClaim.count({ where: { status: 'PENDING', institution: { deletedAt: null } } }),
      this.prisma.institution.count({ where: { ...live, submittedAt: { not: null }, publishedAt: null } }),
    ]);
    const count = (status: string) => byStatus.find((s) => s.publicationStatus === status)?._count._all ?? 0;
    return {
      counts: {
        total: byStatus.reduce((sum, s) => sum + s._count._all, 0),
        published: count('PUBLISHED'),
        draft: count('DRAFT'),
        unpublished: count('UNPUBLISHED'),
        verified,
        stale,
        withoutPhotos,
      },
      recent,
      requests: { claims, submissions },
      queue: {
        pending,
        failing,
        oldestPendingSeconds: oldest ? Math.round((Date.now() - oldest.createdAt.getTime()) / 1000) : null,
      },
    };
  }
}
