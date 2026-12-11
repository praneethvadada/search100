import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import type { AdminOptions, AdminOverview } from '@search100/contracts';
import { AuthGuard, RequirePermissions } from '../auth/auth.guard';
import { AdminMetaService } from './admin-meta.service';

@Controller('admin')
@UseGuards(AuthGuard)
export class AdminMetaController {
  constructor(private readonly meta: AdminMetaService) {}

  /** Choices for the listing editor: places, categories with their fields, boards, facilities, courses. */
  @Get('options')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.read')
  options(): Promise<AdminOptions> {
    return this.meta.options();
  }

  @Get('overview')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.read')
  overview(): Promise<AdminOverview> {
    return this.meta.overview();
  }
}
