import { Body, Controller, Get, Header, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthTokens, CurrentUser as CurrentUserDto } from '@search100/contracts';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ZodPipe } from '../common/zod.pipe';
import { AllowKinds, AuthGuard, CurrentUser, type AuthUser } from './auth.guard';
import { AuthService } from './auth.service';

const loginBody = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(200),
  /** Which sign-in page this is: staff accounts sign in to the admin panel, owners to the owner panel. */
  panel: z.enum(['admin', 'owner']).default('admin'),
});
const tokenBody = z.object({ refreshToken: z.string().min(20).max(200) });
const passwordBody = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(12, 'Use at least 12 characters').max(200),
    /** The caller's own session, which stays signed in. */
    refreshToken: z.string().min(20).max(200).optional(),
  })
  .strict();

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  login(
    @Body(new ZodPipe(loginBody)) body: z.infer<typeof loginBody>,
    @Req() request: FastifyRequest,
  ): Promise<AuthTokens> {
    return this.auth.login(body.email, body.password, body.panel, {
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  refresh(@Body(new ZodPipe(tokenBody)) body: z.infer<typeof tokenBody>): Promise<AuthTokens> {
    return this.auth.refresh(body.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Body(new ZodPipe(tokenBody)) body: z.infer<typeof tokenBody>): Promise<void> {
    await this.auth.logout(body.refreshToken);
  }

  @Post('password')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  @AllowKinds('ADMIN', 'MERCHANT')
  async changePassword(
    @Body(new ZodPipe(passwordBody)) body: z.infer<typeof passwordBody>,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.auth.changePassword(user.id, body.currentPassword, body.newPassword, body.refreshToken);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @AllowKinds('ADMIN', 'MERCHANT')
  @Header('Cache-Control', 'no-store')
  me(@CurrentUser() user: AuthUser): Promise<CurrentUserDto> {
    return this.auth.me(user.id);
  }
}
