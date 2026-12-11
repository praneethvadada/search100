import { BadRequestException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { RefreshToken } from '@prisma/client';
import type { AuthTokens, CurrentUser } from '@search100/contracts';
import { randomToken, sha256, ulid } from '../common/ids';
import { env } from '../config/env';
import { PrismaService } from '../core/prisma.service';
import { RedisService } from '../core/redis.service';
import type { AccessTokenPayload } from './auth.guard';
import { hashPassword, verifyPassword } from './password';
import { ALL_PERMISSIONS } from './permissions';

const MAX_ATTEMPTS = 10;
const ATTEMPT_WINDOW_SECONDS = 15 * 60;
/** A rotated token used again this soon is the same browser sending parallel requests. */
const REUSE_GRACE_MS = 15_000;

/**
 * Sign-in for staff (admin panel) and institution owners (owner panel). Public visitors never sign in.
 * Access tokens last 15 minutes; refresh tokens rotate on every use, and
 * reusing an old one ends every session in its family.
 */
@Injectable()
export class AuthService {
  /** Compared against when the email is unknown, so timing does not reveal accounts. */
  private readonly decoyHash = hashPassword(randomToken());

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
  ) {}

  async login(
    emailInput: string,
    password: string,
    panel: 'admin' | 'owner',
    client: { ip?: string; userAgent?: string },
  ): Promise<AuthTokens> {
    const email = emailInput.trim().toLowerCase();
    const limitKey = `ratelimit:login:${email}`;
    const attempts = await this.redis.client.incr(limitKey);
    if (attempts === 1) await this.redis.client.expire(limitKey, ATTEMPT_WINDOW_SECONDS);
    if (attempts > MAX_ATTEMPTS) {
      throw new HttpException('Too many sign-in attempts. Try again in 15 minutes.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const user = await this.prisma.user.findUnique({ where: { email } });
    // Staff sign in to the admin panel and owners to the owner panel; the other one
    // answers exactly as for a wrong password.
    const rightPanel = user?.kind === (panel === 'owner' ? 'MERCHANT' : 'ADMIN');
    const valid =
      user && user.isActive && rightPanel
        ? await verifyPassword(password, user.passwordHash)
        : (await verifyPassword(password, await this.decoyHash)) && false;

    await this.prisma.loginHistory.create({
      data: {
        userId: user?.id ?? null,
        email,
        success: valid,
        ip: client.ip?.slice(0, 45) ?? null,
        userAgent: client.userAgent?.slice(0, 300) ?? null,
      },
    });
    if (!valid || !user) throw new UnauthorizedException('Email or password is incorrect.');

    await this.redis.client.del(limitKey);
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return this.issue(user.id, ulid());
  }

  /** Signs in a newly created account straight away (owner sign-up). */
  startSession(userId: number): Promise<AuthTokens> {
    return this.issue(userId, ulid());
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    const hash = sha256(refreshToken);
    let stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hash } });
    if (!stored) throw new UnauthorizedException();
    if (stored.expiresAt <= new Date()) throw new UnauthorizedException('Your session has expired.');

    if (!stored.revokedAt) {
      // Only one request can rotate a token, even if two arrive at once.
      const now = new Date();
      const claimed = await this.prisma.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: now, rotatedAt: now },
      });
      if (claimed.count === 1) return this.issue(stored.userId, stored.familyId);
      stored = (await this.prisma.refreshToken.findUnique({ where: { tokenHash: hash } })) ?? stored;
    }
    return this.reuse(stored);
  }

  /**
   * A refresh token used after it was rotated. Within a few seconds, while the
   * session is still open, that is one browser's parallel requests racing each
   * other. Otherwise the token was copied, so the whole session ends.
   */
  private async reuse(stored: RefreshToken): Promise<AuthTokens> {
    if (stored.rotatedAt && Date.now() - stored.rotatedAt.getTime() < REUSE_GRACE_MS) {
      const ended = await this.prisma.refreshToken.count({
        where: { familyId: stored.familyId, revokedAt: { not: null }, rotatedAt: null },
      });
      if (ended === 0) return this.issue(stored.userId, stored.familyId);
    }
    await this.revokeFamily(stored.familyId);
    throw new UnauthorizedException('Your session has ended. Sign in again.');
  }

  /**
   * Changes the signed-in person's password and ends their other sessions.
   * The session holding `keepRefreshToken` stays signed in.
   */
  async changePassword(userId: number, current: string, next: string, keepRefreshToken?: string): Promise<void> {
    const limitKey = `ratelimit:password:${userId}`;
    const attempts = await this.redis.client.incr(limitKey);
    if (attempts === 1) await this.redis.client.expire(limitKey, ATTEMPT_WINDOW_SECONDS);
    if (attempts > MAX_ATTEMPTS) {
      throw new HttpException('Too many attempts. Try again in 15 minutes.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException();
    if (!(await verifyPassword(current, user.passwordHash))) {
      throw new BadRequestException({ message: 'Your current password is not right.', issues: [{ path: 'currentPassword', message: 'Not right' }] });
    }
    if (next === current) {
      throw new BadRequestException({ message: 'Choose a password you have not used here before.', issues: [{ path: 'newPassword', message: 'Same as the current one' }] });
    }
    if (next.toLowerCase().includes(user.email.split('@')[0].toLowerCase())) {
      throw new BadRequestException({ message: 'Do not use your email address in your password.', issues: [{ path: 'newPassword', message: 'Contains your email' }] });
    }

    const keep = keepRefreshToken
      ? await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(keepRefreshToken) }, select: { userId: true, familyId: true } })
      : null;
    const passwordHash = await hashPassword(next);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null, ...(keep?.userId === userId ? { familyId: { not: keep.familyId } } : {}) },
        data: { revokedAt: new Date() },
      }),
      this.prisma.auditLog.create({
        data: { actorId: userId, action: 'user.change_password', entityType: 'user', entityId: String(userId) },
      }),
    ]);
    await this.redis.client.del(limitKey);
  }

  async logout(refreshToken: string): Promise<void> {
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) } });
    if (stored) await this.revokeFamily(stored.familyId);
  }

  async me(userId: number): Promise<CurrentUser> {
    const { user, permissions } = await this.loadUser(userId);
    return { id: user.id, email: user.email, name: user.name, kind: user.kind, permissions };
  }

  private async issue(userId: number, familyId: string): Promise<AuthTokens> {
    const { user, permissions } = await this.loadUser(userId);
    const config = env();
    const payload: AccessTokenPayload = { sub: String(user.id), kind: user.kind, perms: permissions };
    const accessToken = await this.jwt.signAsync(payload);
    const refreshToken = randomToken();
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * 24 * 3600 * 1000),
      },
    });
    return { accessToken, accessTokenExpiresIn: config.ACCESS_TOKEN_TTL_SECONDS, refreshToken };
  }

  private async loadUser(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    if (!user || !user.isActive) throw new UnauthorizedException();
    const isSuperAdmin = user.roles.some((r) => r.role.key === 'super_admin');
    const permissions = isSuperAdmin
      ? [ALL_PERMISSIONS]
      : [...new Set(user.roles.flatMap((r) => r.role.permissions.map((p) => p.permission.key)))].sort();
    return { user, permissions };
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
