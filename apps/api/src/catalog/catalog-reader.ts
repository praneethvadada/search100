import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ListingCard } from '@search100/contracts';
import { includeSampleListings } from '../config/env';
import { PrismaService } from '../core/prisma.service';

/** Where to look: a city, optionally narrowed to an area, category and board. */
export interface Scope {
  cityId: number;
  areaId?: number | null;
  categoryId?: number | null;
  boardId?: number | null;
}

/** SQL condition for listings visitors may see. Expects the institutions table as `i`. */
export function liveListings(): Prisma.Sql {
  return includeSampleListings()
    ? Prisma.sql`i.publicationStatus = 'PUBLISHED' AND i.deletedAt IS NULL`
    : Prisma.sql`i.publicationStatus = 'PUBLISHED' AND i.deletedAt IS NULL AND i.isSample = 0`;
}

function joins(scope: Scope): Prisma.Sql {
  const category = scope.categoryId
    ? Prisma.sql`JOIN institution_categories ic ON ic.institutionId = i.id AND ic.categoryId = ${scope.categoryId}`
    : Prisma.empty;
  const board = scope.boardId
    ? Prisma.sql`JOIN institution_boards ib ON ib.institutionId = i.id AND ib.boardId = ${scope.boardId}`
    : Prisma.empty;
  return Prisma.sql`${category} ${board}`;
}

function where(scope: Scope): Prisma.Sql {
  const area = scope.areaId ? Prisma.sql`AND i.areaId = ${scope.areaId}` : Prisma.empty;
  return Prisma.sql`WHERE i.cityId = ${scope.cityId} ${area} AND ${liveListings()}`;
}

type CountRow = { id: number; c: bigint };

/** Read queries shared by page and search endpoints. Every query uses an index. */
@Injectable()
export class CatalogReader {
  constructor(private readonly prisma: PrismaService) {}

  /** Cards for these listings, in the same order. One primary-key query. */
  async cards(ids: number[]): Promise<ListingCard[]> {
    if (!ids.length) return [];
    const rows = await this.prisma.listingSnapshot.findMany({
      where: { institutionId: { in: ids } },
      select: { institutionId: true, card: true },
    });
    const byId = new Map(rows.map((r) => [r.institutionId, r.card as unknown as ListingCard]));
    return ids.map((id) => byId.get(id)).filter((card): card is ListingCard => card !== undefined);
  }

  async page(scope: Scope, page: number, pageSize: number): Promise<{ ids: number[]; total: number }> {
    const [rows, totals] = await Promise.all([
      this.prisma.$queryRaw<{ id: number }[]>`
        SELECT i.id FROM institutions i ${joins(scope)} ${where(scope)}
        ORDER BY i.rankScore DESC, i.id ASC
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      this.prisma.$queryRaw<{ c: bigint }[]>`
        SELECT COUNT(*) AS c FROM institutions i ${joins(scope)} ${where(scope)}`,
    ]);
    return { ids: rows.map((r) => r.id), total: Number(totals[0]?.c ?? 0) };
  }

  async count(scope: Scope): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ c: bigint }[]>`
      SELECT COUNT(*) AS c FROM institutions i ${joins(scope)} ${where(scope)}`;
    return Number(rows[0]?.c ?? 0);
  }

  /** Listings per category in the scope (a parent category counts its children's listings). */
  async categoryCounts(scope: Scope): Promise<Map<number, number>> {
    const rows = await this.prisma.$queryRaw<CountRow[]>`
      SELECT cat.categoryId AS id, COUNT(*) AS c
      FROM institutions i
      JOIN institution_categories cat ON cat.institutionId = i.id
      ${joins({ ...scope, categoryId: null })} ${where(scope)}
      GROUP BY cat.categoryId`;
    return toMap(rows);
  }

  /** Listings per area in the city for the scope's category and board. */
  async areaCounts(scope: Scope): Promise<Map<number, number>> {
    const rows = await this.prisma.$queryRaw<CountRow[]>`
      SELECT i.areaId AS id, COUNT(*) AS c FROM institutions i ${joins(scope)}
      ${where({ ...scope, areaId: null })}
      GROUP BY i.areaId`;
    return toMap(rows);
  }

  /** Listings per board for the scope's place and category. */
  async boardCounts(scope: Scope): Promise<Map<number, number>> {
    const rows = await this.prisma.$queryRaw<CountRow[]>`
      SELECT bb.boardId AS id, COUNT(*) AS c
      FROM institutions i
      JOIN institution_boards bb ON bb.institutionId = i.id
      ${joins({ ...scope, boardId: null })} ${where(scope)}
      GROUP BY bb.boardId`;
    return toMap(rows);
  }

  async cityCounts(): Promise<Map<number, number>> {
    const rows = await this.prisma.$queryRaw<CountRow[]>`
      SELECT i.cityId AS id, COUNT(*) AS c FROM institutions i WHERE ${liveListings()}
      GROUP BY i.cityId`;
    return toMap(rows);
  }

  /** Listings of the same primary category closest to this one. */
  async nearbyIds(
    origin: { id: number; cityId: number; primaryCategoryId: number; lat: number | null; lng: number | null },
    limit: number,
  ): Promise<number[]> {
    const order =
      origin.lat !== null && origin.lng !== null
        ? Prisma.sql`(i.latitude IS NULL),
            ST_Distance_Sphere(POINT(i.longitude, i.latitude), POINT(${origin.lng}, ${origin.lat})),
            i.rankScore DESC`
        : Prisma.sql`i.rankScore DESC`;
    const rows = await this.prisma.$queryRaw<{ id: number }[]>`
      SELECT i.id FROM institutions i
      WHERE i.cityId = ${origin.cityId} AND i.primaryCategoryId = ${origin.primaryCategoryId}
        AND i.id <> ${origin.id} AND ${liveListings()}
      ORDER BY ${order}
      LIMIT ${limit}`;
    return rows.map((r) => r.id);
  }
}

function toMap(rows: CountRow[]): Map<number, number> {
  return new Map(rows.map((r) => [Number(r.id), Number(r.c)]));
}
