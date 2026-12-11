import { Controller, Get, Header, NotFoundException, Param, Query } from '@nestjs/common';
import type { DirectoryPage, HomePage, InstitutionPageResult, SitemapEntry } from '@search100/contracts';
import { CatalogService } from './catalog.service';

const SAFE_PATH = /^\/[a-zA-Z0-9/-]{0,300}$/;
const SAFE_SLUG = /^[a-zA-Z0-9-]{1,160}$/;

// These endpoints are called server-side by the web app, which caches the
// rendered pages itself (ISR). No shared cache should keep the JSON.
const SERVER_ONLY = 'no-store';

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('pages/home')
  @Header('Cache-Control', SERVER_ONLY)
  async home(@Query('city') city?: string): Promise<HomePage> {
    const page = await this.catalog.home(typeof city === 'string' && SAFE_SLUG.test(city) ? city : undefined);
    if (!page) throw new NotFoundException('No active city');
    return page;
  }

  @Get('pages/landing')
  @Header('Cache-Control', SERVER_ONLY)
  landing(@Query('path') path?: string): Promise<DirectoryPage> | DirectoryPage {
    if (typeof path !== 'string' || !SAFE_PATH.test(path)) return { type: 'notFound' };
    return this.catalog.landing(path);
  }

  @Get('pages/profile/:slug')
  @Header('Cache-Control', SERVER_ONLY)
  profile(@Param('slug') slug: string): Promise<InstitutionPageResult> | InstitutionPageResult {
    if (!SAFE_SLUG.test(slug)) return { type: 'notFound' };
    return this.catalog.profile(slug);
  }

  @Get('sitemap')
  @Header('Cache-Control', SERVER_ONLY)
  sitemap(): Promise<SitemapEntry[]> {
    return this.catalog.sitemap();
  }
}
