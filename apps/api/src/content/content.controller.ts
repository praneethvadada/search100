import { Body, Controller, Delete, Get, Header, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { ContentService } from './content.service';

const SERVER_ONLY = 'no-store';

@Controller()
export class ContentController {
  constructor(private readonly content: ContentService) {}

  // ── Public endpoints ──

  @Get('pages/home-content')
  @Header('Cache-Control', SERVER_ONLY)
  homeContent() {
    return this.content.getHomePageContent();
  }

  @Get('banners')
  @Header('Cache-Control', SERVER_ONLY)
  banners() {
    return this.content.getBanners();
  }

  @Get('events')
  @Header('Cache-Control', SERVER_ONLY)
  events(@Query('limit') limit?: string) {
    return this.content.getEvents(limit ? parseInt(limit, 10) : undefined);
  }

  @Get('announcements')
  @Header('Cache-Control', SERVER_ONLY)
  announcements(@Query('limit') limit?: string) {
    return this.content.getAnnouncements(limit ? parseInt(limit, 10) : undefined);
  }

  @Get('offers')
  @Header('Cache-Control', SERVER_ONLY)
  offers(@Query('limit') limit?: string) {
    return this.content.getOffers(limit ? parseInt(limit, 10) : undefined);
  }

  @Get('institutions/featured')
  @Header('Cache-Control', SERVER_ONLY)
  featured(@Query('limit') limit?: string) {
    return this.content.getFeaturedInstitutions(limit ? parseInt(limit, 10) : undefined);
  }

  @Get('institutions/recent')
  @Header('Cache-Control', SERVER_ONLY)
  recent(@Query('limit') limit?: string) {
    return this.content.getRecentInstitutions(limit ? parseInt(limit, 10) : undefined);
  }

  @Post('enquiries')
  createEnquiry(@Body() body: { name: string; email: string; phone?: string; category?: string; message?: string }, @Req() req: any) {
    return this.content.createEnquiry({ ...body, ip: req.ip });
  }

  // ── Admin endpoints ──

  @Get('admin/banners')
  @UseGuards(AuthGuard)
  adminBanners() {
    return this.content.getAllBanners();
  }

  @Post('admin/banners')
  @UseGuards(AuthGuard)
  adminCreateBanner(@Body() body: any) {
    return this.content.createBanner(body);
  }

  @Patch('admin/banners/:id')
  @UseGuards(AuthGuard)
  adminUpdateBanner(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.content.updateBanner(id, body);
  }

  @Delete('admin/banners/:id')
  @UseGuards(AuthGuard)
  adminDeleteBanner(@Param('id', ParseIntPipe) id: number) {
    return this.content.deleteBanner(id);
  }

  @Get('admin/events')
  @UseGuards(AuthGuard)
  adminEvents() {
    return this.content.getAllEvents();
  }

  @Post('admin/events')
  @UseGuards(AuthGuard)
  adminCreateEvent(@Body() body: any) {
    return this.content.createEvent(body);
  }

  @Patch('admin/events/:id')
  @UseGuards(AuthGuard)
  adminUpdateEvent(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.content.updateEvent(id, body);
  }

  @Delete('admin/events/:id')
  @UseGuards(AuthGuard)
  adminDeleteEvent(@Param('id', ParseIntPipe) id: number) {
    return this.content.deleteEvent(id);
  }

  @Get('admin/announcements')
  @UseGuards(AuthGuard)
  adminAnnouncements() {
    return this.content.getAllAnnouncements();
  }

  @Post('admin/announcements')
  @UseGuards(AuthGuard)
  adminCreateAnnouncement(@Body() body: any) {
    return this.content.createAnnouncement(body);
  }

  @Patch('admin/announcements/:id')
  @UseGuards(AuthGuard)
  adminUpdateAnnouncement(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.content.updateAnnouncement(id, body);
  }

  @Delete('admin/announcements/:id')
  @UseGuards(AuthGuard)
  adminDeleteAnnouncement(@Param('id', ParseIntPipe) id: number) {
    return this.content.deleteAnnouncement(id);
  }

  @Get('admin/offers')
  @UseGuards(AuthGuard)
  adminOffers() {
    return this.content.getAllOffers();
  }

  @Post('admin/offers')
  @UseGuards(AuthGuard)
  adminCreateOffer(@Body() body: any) {
    return this.content.createOffer(body);
  }

  @Patch('admin/offers/:id')
  @UseGuards(AuthGuard)
  adminUpdateOffer(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.content.updateOffer(id, body);
  }

  @Delete('admin/offers/:id')
  @UseGuards(AuthGuard)
  adminDeleteOffer(@Param('id', ParseIntPipe) id: number) {
    return this.content.deleteOffer(id);
  }

  @Get('admin/enquiries')
  @UseGuards(AuthGuard)
  adminEnquiries(@Query('status') status?: string) {
    return this.content.getEnquiries(status);
  }

  @Get('admin/enquiries/stats')
  @UseGuards(AuthGuard)
  adminEnquiryStats() {
    return this.content.getEnquiryStats();
  }

  @Patch('admin/enquiries/:id')
  @UseGuards(AuthGuard)
  adminUpdateEnquiry(@Param('id', ParseIntPipe) id: number, @Body() body: { status: any; note?: string }) {
    return this.content.updateEnquiryStatus(id, body.status, body.note);
  }
}
