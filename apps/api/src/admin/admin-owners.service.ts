import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AdminClaim, AdminOwner, AdminRequests, CreatedAdminUser } from '@search100/contracts';
import { hashPassword } from '../auth/password';
import { PrismaService } from '../core/prisma.service';
import { AdminInstitutionsService } from './admin-institutions.service';
import { newTemporaryPassword } from './admin-team.service';

type Tx = Prisma.TransactionClient;

const claimInclude = {
  institution: {
    select: {
      id: true,
      name: true,
      slug: true,
      phone: true,
      publicationStatus: true,
      area: { select: { name: true } },
      primaryCategory: { select: { singular: true } },
      _count: { select: { owners: true } },
    },
  },
  merchant: {
    select: {
      businessName: true,
      phone: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
} satisfies Prisma.OwnershipClaimInclude;
type ClaimRow = Prisma.OwnershipClaimGetPayload<{ include: typeof claimInclude }>;

const ownerInclude = {
  merchant: {
    include: {
      listings: {
        where: { institution: { deletedAt: null } },
        include: { institution: { select: { id: true, name: true } } },
      },
      _count: { select: { claims: { where: { status: 'PENDING' } } } },
    },
  },
} satisfies Prisma.UserInclude;
type OwnerRow = Prisma.UserGetPayload<{ include: typeof ownerInclude }>;

/**
 * Staff side of the owner panel: checking ownership claims, and managing owner accounts.
 * Decisions are written to the listing's history, so they show on the listing page.
 */
@Injectable()
export class AdminOwnersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly institutions: AdminInstitutionsService,
  ) {}

  async requests(): Promise<AdminRequests> {
    const [claims, submissions] = await Promise.all([
      this.prisma.ownershipClaim.findMany({
        where: { status: 'PENDING', institution: { deletedAt: null } },
        orderBy: { createdAt: 'asc' },
        include: claimInclude,
        take: 100,
      }),
      this.institutions.list({ source: 'owners', limit: 100 }),
    ]);
    const reviewers = await this.names(claims.map((c) => c.reviewedById));
    return {
      claims: claims.map((c) => toAdminClaim(c, reviewers)),
      submissions: submissions.items,
    };
  }

  async waiting(): Promise<number> {
    const [claims, submissions] = await Promise.all([
      this.prisma.ownershipClaim.count({
        where: { status: 'PENDING', institution: { deletedAt: null } },
      }),
      this.prisma.institution.count({
        where: { deletedAt: null, submittedAt: { not: null }, publishedAt: null },
      }),
    ]);
    return claims + submissions;
  }

  /** Claims already decided, newest first, for the record. */
  async decidedClaims(): Promise<AdminClaim[]> {
    const claims = await this.prisma.ownershipClaim.findMany({
      where: { status: { in: ['APPROVED', 'REJECTED'] } },
      orderBy: { reviewedAt: 'desc' },
      include: claimInclude,
      take: 30,
    });
    const reviewers = await this.names(claims.map((c) => c.reviewedById));
    return claims.map((c) => toAdminClaim(c, reviewers));
  }

  async approve(claimId: number, actorId: number, note: string | undefined): Promise<AdminClaim> {
    await this.prisma.$transaction(async (tx) => {
      const claim = await this.pending(tx, claimId);
      await tx.institutionOwner.upsert({
        where: {
          institutionId_merchantId: {
            institutionId: claim.institutionId,
            merchantId: claim.merchantId,
          },
        },
        create: {
          institutionId: claim.institutionId,
          merchantId: claim.merchantId,
          role: claim.role,
        },
        update: { role: claim.role },
      });
      await tx.ownershipClaim.update({
        where: { id: claimId },
        data: {
          status: 'APPROVED',
          reviewedById: actorId,
          reviewedAt: new Date(),
          reviewNote: note || null,
        },
      });
      await this.audit(tx, actorId, 'owner.claim_approved', claim.institutionId, {
        claimId,
        merchantId: claim.merchantId,
        role: claim.role,
      });
    });
    return this.claim(claimId);
  }

  async reject(claimId: number, actorId: number, note: string): Promise<AdminClaim> {
    await this.prisma.$transaction(async (tx) => {
      const claim = await this.pending(tx, claimId);
      await tx.ownershipClaim.update({
        where: { id: claimId },
        data: {
          status: 'REJECTED',
          reviewedById: actorId,
          reviewedAt: new Date(),
          reviewNote: note,
        },
      });
      await this.audit(tx, actorId, 'owner.claim_rejected', claim.institutionId, {
        claimId,
        merchantId: claim.merchantId,
        note,
      });
    });
    return this.claim(claimId);
  }

  async owners(): Promise<AdminOwner[]> {
    const users = await this.prisma.user.findMany({
      where: { kind: 'MERCHANT' },
      include: ownerInclude,
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
    return users.map(toAdminOwner);
  }

  /** Switching an account off signs it out everywhere; its listings stay as they are. */
  async setActive(userId: number, isActive: boolean, actorId: number): Promise<AdminOwner> {
    await this.findOwner(userId);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { isActive } });
      if (!isActive)
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      await tx.auditLog.create({
        data: {
          actorId,
          action: isActive ? 'owner.activate' : 'owner.deactivate',
          entityType: 'user',
          entityId: String(userId),
        },
      });
    });
    return toAdminOwner(await this.findOwner(userId));
  }

  /** There is no email service yet: staff read the temporary password to the owner by phone. */
  async resetPassword(userId: number, actorId: number): Promise<CreatedAdminUser> {
    await this.findOwner(userId);
    const temporaryPassword = newTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'owner.reset_password',
          entityType: 'user',
          entityId: String(userId),
        },
      });
    });
    const owner = await this.findOwner(userId);
    return {
      user: {
        id: owner.id,
        name: owner.name,
        email: owner.email,
        roles: [],
        isActive: owner.isActive,
        lastLoginAt: owner.lastLoginAt?.toISOString() ?? null,
        createdAt: owner.createdAt.toISOString(),
      },
      temporaryPassword,
    };
  }

  /** Takes away one account's access to one listing. */
  async removeAccess(userId: number, institutionId: number, actorId: number): Promise<AdminOwner> {
    const owner = await this.findOwner(userId);
    if (!owner.merchant) throw new NotFoundException();
    const merchantId = owner.merchant.id;
    await this.prisma.$transaction(async (tx) => {
      const removed = await tx.institutionOwner.deleteMany({
        where: { institutionId, merchantId },
      });
      if (removed.count === 0) throw new NotFoundException();
      await this.audit(tx, actorId, 'owner.access_removed', institutionId, { merchantId, userId });
    });
    return toAdminOwner(await this.findOwner(userId));
  }

  // ───────────────────────── helpers ─────────────────────────

  private async claim(claimId: number): Promise<AdminClaim> {
    const claim = await this.prisma.ownershipClaim.findUniqueOrThrow({
      where: { id: claimId },
      include: claimInclude,
    });
    return toAdminClaim(claim, await this.names([claim.reviewedById]));
  }

  private async pending(tx: Tx, claimId: number) {
    const claim = await tx.ownershipClaim.findUnique({ where: { id: claimId } });
    if (!claim) throw new NotFoundException();
    if (claim.status !== 'PENDING')
      throw new ConflictException('This request has already been dealt with.');
    return claim;
  }

  private async findOwner(userId: number): Promise<OwnerRow> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, kind: 'MERCHANT' },
      include: ownerInclude,
    });
    if (!user) throw new NotFoundException();
    return user;
  }

  private async names(ids: (number | null)[]): Promise<Map<number, string>> {
    const wanted = [...new Set(ids.filter((v): v is number => v !== null))];
    if (!wanted.length) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: wanted } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }

  private audit(tx: Tx, actorId: number, action: string, institutionId: number, changes: object) {
    return tx.auditLog.create({
      data: {
        actorId,
        action,
        entityType: 'institution',
        entityId: String(institutionId),
        changes: changes as Prisma.InputJsonValue,
      },
    });
  }
}

/** A reason is required to turn a claim down: the owner sees it. */
export function requireRejectionNote(note: string | undefined): string {
  const trimmed = note?.trim() ?? '';
  if (trimmed.length < 5) {
    throw new BadRequestException({
      message: 'Say why, so the owner knows what to do next.',
      issues: [{ path: 'note', message: 'Give a short reason' }],
    });
  }
  return trimmed;
}

function toAdminClaim(claim: ClaimRow, reviewers: Map<number, string>): AdminClaim {
  return {
    id: claim.id,
    status: claim.status,
    role: claim.role,
    note: claim.note,
    reviewNote: claim.reviewNote,
    createdAt: claim.createdAt.toISOString(),
    reviewedAt: claim.reviewedAt?.toISOString() ?? null,
    reviewer: claim.reviewedById ? (reviewers.get(claim.reviewedById) ?? 'Removed user') : null,
    listing: {
      id: claim.institution.id,
      name: claim.institution.name,
      area: claim.institution.area.name,
      category: claim.institution.primaryCategory.singular,
      phone: claim.institution.phone,
      publicPath:
        claim.institution.publicationStatus === 'PUBLISHED'
          ? `/institution/${claim.institution.slug}/`
          : null,
      owners: claim.institution._count.owners,
    },
    claimant: {
      userId: claim.merchant.user.id,
      name: claim.merchant.user.name,
      email: claim.merchant.user.email,
      phone: claim.merchant.phone,
      businessName: claim.merchant.businessName,
    },
  };
}

function toAdminOwner(user: OwnerRow): AdminOwner {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.merchant?.phone ?? null,
    businessName: user.merchant?.businessName ?? '',
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    listings: (user.merchant?.listings ?? []).map((l) => ({
      id: l.institution.id,
      name: l.institution.name,
      role: l.role,
    })),
    pendingClaims: user.merchant?._count.claims ?? 0,
  };
}
