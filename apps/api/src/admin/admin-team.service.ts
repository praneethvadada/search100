import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AdminTeam, AdminUser, CreatedAdminUser } from '@search100/contracts';
import { hashPassword } from '../auth/password';
import { PrismaService } from '../core/prisma.service';
import type { CreateUser, UpdateUser } from './team.schemas';

const userInclude = { roles: { include: { role: { select: { key: true } } } } } satisfies Prisma.UserInclude;
type UserRow = Prisma.UserGetPayload<{ include: typeof userInclude }>;

/**
 * Staff accounts. There is no email service, so a new account gets a random
 * temporary password that is shown once to the person who created it.
 */
@Injectable()
export class AdminTeamService {
  constructor(private readonly prisma: PrismaService) {}

  async team(): Promise<AdminTeam> {
    const [users, roles] = await Promise.all([
      this.prisma.user.findMany({ where: { kind: 'ADMIN' }, include: userInclude, orderBy: [{ isActive: 'desc' }, { name: 'asc' }] }),
      this.prisma.role.findMany({ orderBy: { id: 'asc' } }),
    ]);
    return {
      users: users.map(toAdminUser),
      roles: roles.map((r) => ({ key: r.key, name: r.name, description: r.description })),
    };
  }

  async create(input: CreateUser, actorId: number): Promise<CreatedAdminUser> {
    const roleIds = await this.roleIds(input.roles);
    const temporaryPassword = newTemporaryPassword();
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: input.email,
            name: input.name,
            kind: 'ADMIN',
            passwordHash: await hashPassword(temporaryPassword),
            roles: { create: roleIds.map((roleId) => ({ roleId })) },
          },
          include: userInclude,
        });
        await this.audit(tx, actorId, 'user.create', created.id, { email: input.email, roles: input.roles });
        return created;
      });
      return { user: toAdminUser(user), temporaryPassword };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Someone already has an account with that email address.');
      }
      throw error;
    }
  }

  async update(userId: number, input: UpdateUser, actorId: number): Promise<AdminUser> {
    const user = await this.find(userId);
    if (userId === actorId && (input.roles !== undefined || input.isActive === false)) {
      throw new BadRequestException('You cannot change your own roles or switch off your own account.');
    }
    const roleIds = input.roles ? await this.roleIds(input.roles) : null;

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
      if (roleIds) {
        await tx.userRole.deleteMany({ where: { userId } });
        await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId, roleId })) });
      }
      // Someone must always be able to manage the team.
      const superAdmins = await tx.user.count({
        where: { kind: 'ADMIN', isActive: true, roles: { some: { role: { key: 'super_admin' } } } },
      });
      if (superAdmins === 0) throw new BadRequestException('Keep at least one active super admin.');
      // New roles or a switched-off account take effect at the next token refresh, within 15 minutes.
      if (roleIds || input.isActive === false) {
        await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await this.audit(tx, actorId, 'user.update', userId, {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.roles ? { roles: input.roles, previousRoles: user.roles.map((r) => r.role.key) } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      });
    });
    return toAdminUser(await this.find(userId));
  }

  /** Sets a new temporary password and signs the person out everywhere. */
  async resetPassword(userId: number, actorId: number): Promise<CreatedAdminUser> {
    await this.find(userId);
    const temporaryPassword = newTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit(tx, actorId, 'user.reset_password', userId, {});
    });
    return { user: toAdminUser(await this.find(userId)), temporaryPassword };
  }

  private async find(userId: number): Promise<UserRow> {
    const user = await this.prisma.user.findFirst({ where: { id: userId, kind: 'ADMIN' }, include: userInclude });
    if (!user) throw new NotFoundException();
    return user;
  }

  private async roleIds(keys: string[]): Promise<number[]> {
    const roles = await this.prisma.role.findMany({ where: { key: { in: keys } }, select: { id: true } });
    if (roles.length !== new Set(keys).size) throw new BadRequestException('Unknown role.');
    return roles.map((r) => r.id);
  }

  private audit(tx: Prisma.TransactionClient, actorId: number, action: string, userId: number, changes: object) {
    return tx.auditLog.create({
      data: { actorId, action, entityType: 'user', entityId: String(userId), changes: changes as Prisma.InputJsonValue },
    });
  }
}

function toAdminUser(user: UserRow): AdminUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roles: user.roles.map((r) => r.role.key),
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

/** 20 characters from 32 symbols without look-alikes such as l, 1, o and 0: 100 random bits. */
export function newTemporaryPassword(): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(randomBytes(20), (b) => alphabet[b % 32])
    .join('')
    .replace(/(.{5})(?!$)/g, '$1-');
}
