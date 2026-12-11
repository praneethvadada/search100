import { Body, Controller, Get, Header, HttpCode, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import type { AdminTeam, AdminUser, CreatedAdminUser } from '@search100/contracts';
import { AuthGuard, CurrentUser, RequirePermissions, type AuthUser } from '../auth/auth.guard';
import { ZodPipe } from '../common/zod.pipe';
import { AdminTeamService } from './admin-team.service';
import { createUserBody, updateUserBody, type CreateUser, type UpdateUser } from './team.schemas';

@Controller('admin/team')
@UseGuards(AuthGuard)
@RequirePermissions('users.manage')
export class AdminTeamController {
  constructor(private readonly team: AdminTeamService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(): Promise<AdminTeam> {
    return this.team.team();
  }

  @Post('users')
  @Header('Cache-Control', 'private, no-store')
  create(@Body(new ZodPipe(createUserBody)) body: CreateUser, @CurrentUser() user: AuthUser): Promise<CreatedAdminUser> {
    return this.team.create(body, user.id);
  }

  @Patch('users/:id')
  @Header('Cache-Control', 'private, no-store')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(updateUserBody)) body: UpdateUser,
    @CurrentUser() user: AuthUser,
  ): Promise<AdminUser> {
    return this.team.update(id, body, user.id);
  }

  @Post('users/:id/password')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  resetPassword(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser): Promise<CreatedAdminUser> {
    return this.team.resetPassword(id, user.id);
  }
}
