import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { AdminMedia, UploadTicket } from '@search100/contracts';
import { AuthGuard, CurrentUser, RequirePermissions, type AuthUser } from '../auth/auth.guard';
import { ZodPipe } from '../common/zod.pipe';
import { AdminMediaService } from './admin-media.service';
import {
  reorderMediaBody,
  startUploadBody,
  updateMediaBody,
  type ReorderMedia,
  type StartUpload,
  type UpdateMedia,
} from './media.schemas';

@Controller('admin')
@UseGuards(AuthGuard)
export class AdminMediaController {
  constructor(private readonly media: AdminMediaService) {}

  @Get('institutions/:id/media')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('institutions.read')
  list(@Param('id', ParseIntPipe) id: number): Promise<AdminMedia[]> {
    return this.media.list(id);
  }

  /** Step 1: reserve the item and get a signed URL the browser uploads the file to. */
  @Post('institutions/:id/media')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('media.manage')
  start(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(startUploadBody)) body: StartUpload,
    @CurrentUser() user: AuthUser,
  ): Promise<UploadTicket> {
    return this.media.startUpload(id, body, user.id);
  }

  /** Step 2: the file is in S3; check it and hand it to the media worker. */
  @Post('media/:mediaId/complete')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('media.manage')
  complete(@Param('mediaId', ParseIntPipe) mediaId: number, @CurrentUser() user: AuthUser): Promise<AdminMedia> {
    return this.media.completeUpload(mediaId, user.id);
  }

  @Patch('media/:mediaId')
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('media.manage')
  update(
    @Param('mediaId', ParseIntPipe) mediaId: number,
    @Body(new ZodPipe(updateMediaBody)) body: UpdateMedia,
    @CurrentUser() user: AuthUser,
  ): Promise<AdminMedia> {
    return this.media.update(mediaId, body, user.id);
  }

  @Post('institutions/:id/media/order')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @RequirePermissions('media.manage')
  reorder(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(reorderMediaBody)) body: ReorderMedia,
    @CurrentUser() user: AuthUser,
  ): Promise<AdminMedia[]> {
    return this.media.reorder(id, body, user.id);
  }

  @Delete('media/:mediaId')
  @HttpCode(204)
  @RequirePermissions('media.manage')
  async remove(@Param('mediaId', ParseIntPipe) mediaId: number, @CurrentUser() user: AuthUser): Promise<void> {
    await this.media.remove(mediaId, user.id);
  }
}
