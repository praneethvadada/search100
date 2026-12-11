import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { AdminClaim, AdminOwner, AdminRequests, CreatedAdminUser } from '@search100/contracts';
import { z } from 'zod';
import { AuthGuard, CurrentUser, RequirePermissions, type AuthUser } from '../auth/auth.guard';
import { ZodPipe } from '../common/zod.pipe';
import { AdminOwnersService, requireRejectionNote } from './admin-owners.service';

const decisionBody = z.object({ note: z.string().trim().max(500).optional() }).strict();
const activeBody = z.object({ isActive: z.boolean() }).strict();

@Controller('admin')
@UseGuards(AuthGuard)
export class AdminOwnersController {
  constructor(private readonly owners: AdminOwnersService) {}

  /** Waiting for staff: ownership claims, and new listings owners sent in. */
  @Get('requests')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('claims.review')
  requests(): Promise<AdminRequests> {
    return this.owners.requests();
  }

  /** For the menu badge: how many things are waiting. */
  @Get('requests/count')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('claims.review')
  async count(): Promise<{ waiting: number }> {
    return { waiting: await this.owners.waiting() };
  }

  @Get('claims/decided')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('claims.review')
  decided(): Promise<AdminClaim[]> {
    return this.owners.decidedClaims();
  }

  @Post('claims/:id/approve')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('claims.review')
  approve(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(decisionBody)) body: { note?: string },
    @CurrentUser() user: AuthUser,
  ): Promise<AdminClaim> {
    return this.owners.approve(id, user.id, body.note);
  }

  @Post('claims/:id/reject')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('claims.review')
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(decisionBody)) body: { note?: string },
    @CurrentUser() user: AuthUser,
  ): Promise<AdminClaim> {
    return this.owners.reject(id, user.id, requireRejectionNote(body.note));
  }

  @Get('owners')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('owners.manage')
  list(): Promise<AdminOwner[]> {
    return this.owners.owners();
  }

  @Patch('owners/:id')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('owners.manage')
  setActive(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(activeBody)) body: { isActive: boolean },
    @CurrentUser() user: AuthUser,
  ): Promise<AdminOwner> {
    return this.owners.setActive(id, body.isActive, user.id);
  }

  @Post('owners/:id/password')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('owners.manage')
  resetPassword(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<CreatedAdminUser> {
    return this.owners.resetPassword(id, user.id);
  }

  @Delete('owners/:id/listings/:institutionId')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('owners.manage')
  removeAccess(
    @Param('id', ParseIntPipe) id: number,
    @Param('institutionId', ParseIntPipe) institutionId: number,
    @CurrentUser() user: AuthUser,
  ): Promise<AdminOwner> {
    return this.owners.removeAccess(id, institutionId, user.id);
  }
}
