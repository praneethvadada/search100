import { Body, Controller, Get, Header, HttpCode, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ZodPipe } from '../common/zod.pipe';
import { AuthGuard, CurrentUser, RequirePermissions, type AuthUser } from '../auth/auth.guard';
import { AdminInstitutionsService } from './admin-institutions.service';
import {
  createInstitutionBody,
  listInstitutionsQuery,
  updateInstitutionBody,
  verifyBody,
  type CreateInstitution,
  type ListInstitutions,
  type UpdateInstitution,
} from './institution.schemas';

@Controller('admin/institutions')
@UseGuards(AuthGuard)
export class AdminInstitutionsController {
  constructor(private readonly institutions: AdminInstitutionsService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.read')
  list(@Query(new ZodPipe(listInstitutionsQuery)) query: ListInstitutions) {
    return this.institutions.list(query);
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.read')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.institutions.get(id);
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.create')
  create(@Body(new ZodPipe(createInstitutionBody)) body: CreateInstitution, @CurrentUser() user: AuthUser) {
    return this.institutions.create(body, user.id);
  }

  @Patch(':id')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.update')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(updateInstitutionBody)) body: UpdateInstitution,
    @CurrentUser() user: AuthUser,
  ) {
    return this.institutions.update(id, body, user.id);
  }

  @Post(':id/publish')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.publish')
  publish(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.institutions.setPublication(id, 'PUBLISHED', user.id);
  }

  @Post(':id/unpublish')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.publish')
  unpublish(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.institutions.setPublication(id, 'UNPUBLISHED', user.id);
  }

  @Post(':id/verify')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.verify')
  verify(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(verifyBody)) body: { verified: boolean },
    @CurrentUser() user: AuthUser,
  ) {
    return this.institutions.setVerified(id, body.verified, user.id);
  }

  /** Removes the listing from the site and the admin list. Its history is kept. */
  @Post(':id/archive')
  @HttpCode(204)
  @RequirePermissions('institutions.publish')
  async archive(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser): Promise<void> {
    await this.institutions.archive(id, user.id);
  }
}
