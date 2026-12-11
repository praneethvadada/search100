import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Merchant } from '@prisma/client';
import type {
  AdminMedia,
  AdminOptions,
  AuthTokens,
  ClaimableListing,
  OwnerAccount,
  OwnerClaim,
  OwnerListingDetail,
  OwnerOverview,
  UploadTicket,
} from '@search100/contracts';
import { AdminInstitutionsService } from '../admin/admin-institutions.service';
import { AdminMediaService } from '../admin/admin-media.service';
import { AdminMetaService } from '../admin/admin-meta.service';
import type { ReorderMedia, StartUpload, UpdateMedia } from '../admin/media.schemas';
import { AuthService } from '../auth/auth.service';
import { includeSampleListings } from '../config/env';
import { hashPassword } from '../auth/password';
import { PrismaService } from '../core/prisma.service';
import { RedisService } from '../core/redis.service';
import {
  lockedFieldsIn,
  type AccountUpdate,
  type ClaimInput,
  type OwnerSubmit,
  type OwnerUpdate,
  type Register,
} from './owner.schemas';

/** Limits that keep one account (or a bot) from flooding the review queue. */
export const LIMITS = {
  registrationsPerIpPerHour: 5,
  pendingClaims: 10,
  pendingSubmissions: 5,
} as const;

/**
 * The owner panel: institution owners sign up, ask to manage a published listing (staff
 * check by calling the listing's number), send in new listings, and keep their listings'
 * details and photos up to date. Every listing route checks the account manages it, and
 * answers 404 otherwise, so listing ids reveal nothing.
 */
@Injectable()
export class OwnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly auth: AuthService,
    private readonly institutions: AdminInstitutionsService,
    private readonly media: AdminMediaService,
    private readonly meta: AdminMetaService,
  ) {}

  // ───────────────────────── account ─────────────────────────

  async register(input: Register, ip: string | undefined): Promise<AuthTokens> {
    if (input.trap) throw new BadRequestException('Something went wrong. Try again.');
    await this.limit(
      `ratelimit:register:${ip ?? 'unknown'}`,
      LIMITS.registrationsPerIpPerHour,
      3600,
    );

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: input.email,
            name: input.name,
            kind: 'MERCHANT',
            passwordHash: await hashPassword(input.password),
            // Signing up signs the person in.
            lastLoginAt: new Date(),
            merchant: { create: { businessName: input.businessName, phone: input.phone } },
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: created.id,
            action: 'owner.register',
            entityType: 'user',
            entityId: String(created.id),
          },
        });
        return created;
      });
      return this.auth.startSession(user.id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          message: 'There is already an account with this email address. Sign in instead.',
          issues: [{ path: 'email', message: 'Already registered' }],
        });
      }
      throw error;
    }
  }

  async account(userId: number): Promise<OwnerAccount> {
    const merchant = await this.merchantOf(userId);
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true, email: true },
    });
    return {
      name: user.name,
      email: user.email,
      phone: merchant.phone,
      businessName: merchant.businessName,
    };
  }

  async updateAccount(userId: number, input: AccountUpdate): Promise<OwnerAccount> {
    const merchant = await this.merchantOf(userId);
    await this.prisma.$transaction([
      ...(input.name
        ? [this.prisma.user.update({ where: { id: userId }, data: { name: input.name } })]
        : []),
      this.prisma.merchant.update({
        where: { id: merchant.id },
        data: {
          ...(input.businessName ? { businessName: input.businessName } : {}),
          ...(input.phone ? { phone: input.phone } : {}),
        },
      }),
    ]);
    return this.account(userId);
  }

  // ───────────────────────── dashboard ─────────────────────────

  async overview(userId: number): Promise<OwnerOverview> {
    const merchant = await this.merchantOf(userId);
    const [account, links, claims] = await Promise.all([
      this.account(userId),
      this.prisma.institutionOwner.findMany({
        where: { merchantId: merchant.id, institution: { deletedAt: null } },
        orderBy: { grantedAt: 'desc' },
        include: {
          institution: {
            select: {
              id: true,
              name: true,
              slug: true,
              publicationStatus: true,
              verificationStatus: true,
              submittedAt: true,
              updatedAt: true,
              primaryCategory: { select: { singular: true } },
              area: { select: { name: true } },
              media: {
                where: { status: 'READY', kind: { in: ['COVER', 'LOGO'] } },
                orderBy: { kind: 'asc' },
                take: 1,
              },
            },
          },
        },
      }),
      this.prisma.ownershipClaim.findMany({
        where: { merchantId: merchant.id, status: { in: ['PENDING', 'REJECTED'] } },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { institution: { select: claimListingSelect } },
      }),
    ]);
    return {
      account,
      listings: links.map((l) => ({
        id: l.institution.id,
        name: l.institution.name,
        category: l.institution.primaryCategory.singular,
        area: l.institution.area.name,
        role: l.role,
        publicationStatus: l.institution.publicationStatus,
        verificationStatus: l.institution.verificationStatus,
        submittedAt: l.institution.submittedAt?.toISOString() ?? null,
        publicPath:
          l.institution.publicationStatus === 'PUBLISHED'
            ? `/institution/${l.institution.slug}/`
            : null,
        thumbnailUrl: l.institution.media[0]
          ? this.media.toAdmin(l.institution.media[0]).thumbnailUrl
          : null,
        updatedAt: l.institution.updatedAt.toISOString(),
      })),
      claims: claims.map(toOwnerClaim),
    };
  }

  options(): Promise<AdminOptions> {
    return this.meta.options();
  }

  // ───────────────────────── claims ─────────────────────────

  /** Published listings matching a name, for "find your institution". */
  async find(userId: number, q: string): Promise<ClaimableListing[]> {
    const merchant = await this.merchantOf(userId);
    const rows = await this.prisma.institution.findMany({
      where: {
        deletedAt: null,
        publicationStatus: 'PUBLISHED',
        ...claimable(),
        name: { contains: q },
      },
      orderBy: { name: 'asc' },
      take: 20,
      select: {
        id: true,
        name: true,
        slug: true,
        area: { select: { name: true } },
        primaryCategory: { select: { singular: true } },
        owners: { select: { merchantId: true } },
        claims: { where: { merchantId: merchant.id, status: 'PENDING' }, select: { id: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      area: r.area.name,
      category: r.primaryCategory.singular,
      publicPath: `/institution/${r.slug}/`,
      managed: r.owners.length > 0,
      yours: r.owners.some((o) => o.merchantId === merchant.id)
        ? 'MANAGING'
        : r.claims.length
          ? 'PENDING'
          : null,
    }));
  }

  async claim(userId: number, input: ClaimInput): Promise<OwnerClaim> {
    const merchant = await this.merchantOf(userId);
    const listing = await this.prisma.institution.findFirst({
      where: {
        id: input.institutionId,
        deletedAt: null,
        publicationStatus: 'PUBLISHED',
        ...claimable(),
      },
      select: {
        id: true,
        owners: { where: { merchantId: merchant.id }, select: { merchantId: true } },
      },
    });
    if (!listing) throw new NotFoundException('This listing is not on the site.');
    if (listing.owners.length) throw new ConflictException('You already manage this listing.');

    const pending = await this.prisma.ownershipClaim.findMany({
      where: { merchantId: merchant.id, status: 'PENDING' },
      select: { institutionId: true },
    });
    if (pending.some((c) => c.institutionId === listing.id)) {
      throw new ConflictException(
        'You have already asked to manage this listing. Our team will call you.',
      );
    }
    if (pending.length >= LIMITS.pendingClaims) {
      throw new HttpException(
        'You have many requests waiting. Wait until our team has checked them.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const claim = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ownershipClaim.create({
        data: {
          institutionId: listing.id,
          merchantId: merchant.id,
          role: input.role,
          note: input.note || null,
        },
        include: { institution: { select: claimListingSelect } },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'owner.claim',
          entityType: 'institution',
          entityId: String(listing.id),
          changes: { claimId: created.id, role: input.role },
        },
      });
      return created;
    });
    return toOwnerClaim(claim);
  }

  async withdraw(userId: number, claimId: number): Promise<void> {
    const merchant = await this.merchantOf(userId);
    const updated = await this.prisma.ownershipClaim.updateMany({
      where: { id: claimId, merchantId: merchant.id, status: { in: ['PENDING', 'REJECTED'] } },
      data: { status: 'WITHDRAWN' },
    });
    if (updated.count === 0) throw new NotFoundException();
  }

  // ───────────────────────── listings ─────────────────────────

  async submit(userId: number, input: OwnerSubmit): Promise<OwnerListingDetail> {
    const merchant = await this.merchantOf(userId);
    const waiting = await this.prisma.institution.count({
      where: {
        deletedAt: null,
        publishedAt: null,
        submittedAt: { not: null },
        owners: { some: { merchantId: merchant.id } },
      },
    });
    if (waiting >= LIMITS.pendingSubmissions) {
      throw new HttpException(
        'You have several new listings waiting for our team. Wait until they are checked before adding more.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const created = await this.institutions.create(
      {
        ...input,
        dataSource: `Sent in by the owner (${merchant.businessName}) from the owner panel`,
      },
      userId,
      { merchantId: merchant.id },
    );
    return this.detail(userId, created.id);
  }

  async detail(userId: number, institutionId: number): Promise<OwnerListingDetail> {
    const link = await this.requireListing(userId, institutionId);
    const full = await this.institutions.get(institutionId);
    const {
      activity: _a,
      dataSource: _d,
      isSample: _s,
      lastCheckedAt: _l,
      owners: _o,
      ownerUpdatedAt: _u,
      ...rest
    } = full;
    return { ...rest, role: link.role, canEditBasics: full.publishedAt === null };
  }

  async update(
    userId: number,
    institutionId: number,
    input: OwnerUpdate,
  ): Promise<OwnerListingDetail> {
    await this.requireListing(userId, institutionId);
    const listing = await this.prisma.institution.findUniqueOrThrow({
      where: { id: institutionId },
      select: { publishedAt: true },
    });
    const locked = lockedFieldsIn(input);
    if (listing.publishedAt !== null && locked.length) {
      throw new BadRequestException({
        message:
          'The name, category and address of a listing on the site are changed by our team. Ask us to change them.',
        issues: locked.map((path) => ({ path, message: 'Ask our team to change this' })),
      });
    }
    await this.institutions.update(institutionId, input, userId, { byOwner: true });
    return this.detail(userId, institutionId);
  }

  // ───────────────────────── photos and videos ─────────────────────────

  async listMedia(userId: number, institutionId: number): Promise<AdminMedia[]> {
    await this.requireListing(userId, institutionId);
    return this.media.list(institutionId);
  }

  async startUpload(
    userId: number,
    institutionId: number,
    input: StartUpload,
  ): Promise<UploadTicket> {
    await this.requireListing(userId, institutionId);
    return this.media.startUpload(institutionId, input, userId);
  }

  async completeUpload(userId: number, mediaId: number): Promise<AdminMedia> {
    await this.requireMedia(userId, mediaId);
    return this.media.completeUpload(mediaId, userId);
  }

  async updateMedia(userId: number, mediaId: number, input: UpdateMedia): Promise<AdminMedia> {
    await this.requireMedia(userId, mediaId);
    return this.media.update(mediaId, input, userId);
  }

  async reorderMedia(
    userId: number,
    institutionId: number,
    input: ReorderMedia,
  ): Promise<AdminMedia[]> {
    await this.requireListing(userId, institutionId);
    return this.media.reorder(institutionId, input, userId);
  }

  async removeMedia(userId: number, mediaId: number): Promise<void> {
    await this.requireMedia(userId, mediaId);
    await this.media.remove(mediaId, userId);
  }

  // ───────────────────────── helpers ─────────────────────────

  private async merchantOf(userId: number): Promise<Merchant> {
    const merchant = await this.prisma.merchant.findUnique({ where: { userId } });
    if (!merchant) throw new ForbiddenException('This account cannot do this.');
    return merchant;
  }

  /** The account's link to a listing it manages. 404 for listings it does not manage. */
  private async requireListing(userId: number, institutionId: number) {
    const link = await this.prisma.institutionOwner.findFirst({
      where: { institutionId, merchant: { userId }, institution: { deletedAt: null } },
      select: { role: true },
    });
    if (!link) throw new NotFoundException();
    return link;
  }

  private async requireMedia(userId: number, mediaId: number): Promise<void> {
    await this.requireListing(userId, await this.media.institutionIdOf(mediaId));
  }

  private async limit(key: string, max: number, windowSeconds: number): Promise<void> {
    const count = await this.redis.client.incr(key);
    if (count === 1) await this.redis.client.expire(key, windowSeconds);
    if (count > max)
      throw new HttpException('Too many attempts. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
  }
}

/** Sample listings are made up, so nobody can claim them on the live site. Locally they are all there is. */
function claimable(): Prisma.InstitutionWhereInput {
  return includeSampleListings() ? {} : { isSample: false };
}

const claimListingSelect = {
  id: true,
  name: true,
  slug: true,
  publicationStatus: true,
  area: { select: { name: true } },
  primaryCategory: { select: { singular: true } },
} satisfies Prisma.InstitutionSelect;

type ClaimRow = Prisma.OwnershipClaimGetPayload<{
  include: { institution: { select: typeof claimListingSelect } };
}>;

function toOwnerClaim(claim: ClaimRow): OwnerClaim {
  return {
    id: claim.id,
    status: claim.status,
    role: claim.role,
    note: claim.note,
    reviewNote: claim.reviewNote,
    createdAt: claim.createdAt.toISOString(),
    reviewedAt: claim.reviewedAt?.toISOString() ?? null,
    listing: {
      id: claim.institution.id,
      name: claim.institution.name,
      area: claim.institution.area.name,
      category: claim.institution.primaryCategory.singular,
      publicPath:
        claim.institution.publicationStatus === 'PUBLISHED'
          ? `/institution/${claim.institution.slug}/`
          : null,
    },
  };
}
