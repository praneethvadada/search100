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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import type { FastifyRequest } from 'fastify';
import {
  reorderMediaBody,
  startUploadBody,
  updateMediaBody,
  type ReorderMedia,
  type StartUpload,
  type UpdateMedia,
} from '../admin/media.schemas';
import { AllowKinds, AuthGuard, CurrentUser, type AuthUser } from '../auth/auth.guard';
import { ZodPipe } from '../common/zod.pipe';
import {
  accountBody,
  claimBody,
  findQuery,
  ownerSubmitBody,
  ownerUpdateBody,
  registerBody,
  type AccountUpdate,
  type ClaimInput,
  type OwnerSubmit,
  type OwnerUpdate,
  type Register,
} from './owner.schemas';
import { OwnerService } from './owner.service';

/** Sign-up for institution owners. Open to anyone, rate-limited per address. */
@Controller('owner')
export class OwnerSignupController {
  constructor(private readonly owners: OwnerService) {}

  @Post('register')
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  register(
    @Body(new ZodPipe(registerBody)) body: Register,
    @Req() request: FastifyRequest,
  ): Promise<AuthTokens> {
    return this.owners.register(body, request.ip);
  }
}

/** Everything a signed-in institution owner does. Staff accounts cannot use these routes. */
@Controller('owner')
@UseGuards(AuthGuard)
@AllowKinds('MERCHANT')
export class OwnerController {
  constructor(private readonly owners: OwnerService) {}

  @Get('overview')
  @Header('Cache-Control', 'private, no-store')
  overview(@CurrentUser() user: AuthUser): Promise<OwnerOverview> {
    return this.owners.overview(user.id);
  }

  @Get('options')
  @Header('Cache-Control', 'private, no-store')
  options(): Promise<AdminOptions> {
    return this.owners.options();
  }

  @Get('account')
  @Header('Cache-Control', 'private, no-store')
  account(@CurrentUser() user: AuthUser): Promise<OwnerAccount> {
    return this.owners.account(user.id);
  }

  @Patch('account')
  @Header('Cache-Control', 'private, no-store')
  updateAccount(
    @Body(new ZodPipe(accountBody)) body: AccountUpdate,
    @CurrentUser() user: AuthUser,
  ): Promise<OwnerAccount> {
    return this.owners.updateAccount(user.id, body);
  }

  @Get('find')
  @Header('Cache-Control', 'private, no-store')
  find(
    @Query(new ZodPipe(findQuery)) query: { q: string },
    @CurrentUser() user: AuthUser,
  ): Promise<ClaimableListing[]> {
    return this.owners.find(user.id, query.q);
  }

  @Post('claims')
  @Header('Cache-Control', 'private, no-store')
  claim(
    @Body(new ZodPipe(claimBody)) body: ClaimInput,
    @CurrentUser() user: AuthUser,
  ): Promise<OwnerClaim> {
    return this.owners.claim(user.id, body);
  }

  @Post('claims/:id/withdraw')
  @HttpCode(204)
  async withdraw(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.owners.withdraw(user.id, id);
  }

  @Post('listings')
  @Header('Cache-Control', 'private, no-store')
  submit(
    @Body(new ZodPipe(ownerSubmitBody)) body: OwnerSubmit,
    @CurrentUser() user: AuthUser,
  ): Promise<OwnerListingDetail> {
    return this.owners.submit(user.id, body);
  }

  @Get('listings/:id')
  @Header('Cache-Control', 'private, no-store')
  detail(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<OwnerListingDetail> {
    return this.owners.detail(user.id, id);
  }

  @Patch('listings/:id')
  @Header('Cache-Control', 'private, no-store')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(ownerUpdateBody)) body: OwnerUpdate,
    @CurrentUser() user: AuthUser,
  ): Promise<OwnerListingDetail> {
    return this.owners.update(user.id, id, body);
  }

  @Get('listings/:id/media')
  @Header('Cache-Control', 'private, no-store')
  listMedia(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<AdminMedia[]> {
    return this.owners.listMedia(user.id, id);
  }

  @Post('listings/:id/media')
  @Header('Cache-Control', 'private, no-store')
  startUpload(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(startUploadBody)) body: StartUpload,
    @CurrentUser() user: AuthUser,
  ): Promise<UploadTicket> {
    return this.owners.startUpload(user.id, id, body);
  }

  @Post('listings/:id/media/order')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  reorder(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodPipe(reorderMediaBody)) body: ReorderMedia,
    @CurrentUser() user: AuthUser,
  ): Promise<AdminMedia[]> {
    return this.owners.reorderMedia(user.id, id, body);
  }

  @Post('media/:mediaId/complete')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  complete(
    @Param('mediaId', ParseIntPipe) mediaId: number,
    @CurrentUser() user: AuthUser,
  ): Promise<AdminMedia> {
    return this.owners.completeUpload(user.id, mediaId);
  }

  @Patch('media/:mediaId')
  @Header('Cache-Control', 'private, no-store')
  updateMedia(
    @Param('mediaId', ParseIntPipe) mediaId: number,
    @Body(new ZodPipe(updateMediaBody)) body: UpdateMedia,
    @CurrentUser() user: AuthUser,
  ): Promise<AdminMedia> {
    return this.owners.updateMedia(user.id, mediaId, body);
  }

  @Delete('media/:mediaId')
  @HttpCode(204)
  async removeMedia(
    @Param('mediaId', ParseIntPipe) mediaId: number,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.owners.removeMedia(user.id, mediaId);
  }
}
