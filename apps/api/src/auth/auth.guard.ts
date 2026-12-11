import {
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { FastifyRequest } from 'fastify';
import { ALL_PERMISSIONS, type PermissionKey } from './permissions';

export interface AccessTokenPayload {
  sub: string;
  kind: 'ADMIN' | 'MERCHANT';
  perms: string[];
}

export interface AuthUser {
  id: number;
  kind: 'ADMIN' | 'MERCHANT';
  permissions: string[];
}

type AuthedRequest = FastifyRequest & { user?: AuthUser };

const PERMISSIONS_KEY = 'requiredPermissions';

/** The signed-in user needs every listed permission. */
export const RequirePermissions = (...permissions: PermissionKey[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser | undefined =>
    context.switchToHttp().getRequest<AuthedRequest>().user,
);

/**
 * Checks the Bearer access token and the route's required permissions.
 * Permissions travel in the short-lived token, so no database query per request.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException();

    let payload: AccessTokenPayload;
    try {
      payload = this.jwt.verify<AccessTokenPayload>(header.slice(7));
    } catch {
      throw new UnauthorizedException();
    }
    request.user = { id: Number(payload.sub), kind: payload.kind, permissions: payload.perms };

    const required =
      this.reflector.getAllAndOverride<PermissionKey[] | undefined>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const granted = new Set(payload.perms);
    if (required.length && !granted.has(ALL_PERMISSIONS) && !required.every((p) => granted.has(p))) {
      throw new ForbiddenException('You do not have permission to do this.');
    }
    return true;
  }
}
