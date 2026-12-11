import { Injectable, Logger } from '@nestjs/common';
import { ALL_TAG, SITEMAP_TAG } from '@search100/contracts/cache-tags';
import { env } from '../config/env';
import { CacheService } from '../core/cache.service';

const CLOUDFLARE_BATCH = 30;

/**
 * After a change: clear the API's Redis page cache, then tell Next.js to
 * rebuild the affected pages, then purge them from the CDN. In that order,
 * so the CDN refetches a page that Next.js has already rebuilt.
 */
@Injectable()
export class RevalidationService {
  private readonly logger = new Logger(RevalidationService.name);

  constructor(private readonly cache: CacheService) {}

  /**
   * `finalAttempt`: when the web app or CDN is still unreachable on the last
   * retry, log and continue. Pages also refresh on their hourly timer, so a
   * failed purge delays freshness but never loses data.
   */
  async invalidate(tags: string[], options: { finalAttempt: boolean }): Promise<void> {
    if (!tags.length) return;
    await this.cache.invalidateTags(tags);
    try {
      await this.revalidateWeb(tags);
      await this.purgeCdn(tags);
    } catch (error) {
      if (!options.finalAttempt) throw error;
      this.logger.error(`Gave up refreshing ${tags.length} page tags: ${(error as Error).message}`);
    }
  }

  private async revalidateWeb(tags: string[]): Promise<void> {
    const url = env().WEB_REVALIDATE_URL;
    if (!url) return;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env().REVALIDATE_SECRET}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`Web revalidation returned ${response.status}`);
  }

  private async purgeCdn(tags: string[]): Promise<void> {
    const config = env();
    if (config.CDN_PURGE_PROVIDER !== 'cloudflare') return;
    if (!config.CLOUDFLARE_ZONE_ID || !config.CLOUDFLARE_API_TOKEN) {
      throw new Error('CLOUDFLARE_ZONE_ID and CLOUDFLARE_API_TOKEN are required to purge the CDN');
    }
    const site = config.PUBLIC_SITE_URL.replace(/\/$/, '');
    const host = new URL(site).host;

    if (tags.includes(ALL_TAG)) return this.cloudflare({ purge_everything: true });

    const files: string[] = [];
    const prefixes: string[] = [];
    for (const tag of tags) {
      if (tag === SITEMAP_TAG) files.push(`${site}/sitemap.xml`);
      else if (tag.startsWith('x:')) files.push(`${site}${tag.slice(2)}`);
      else if (tag.startsWith('t:')) prefixes.push(`${host}${tag.slice(2)}`);
    }
    for (let i = 0; i < files.length; i += CLOUDFLARE_BATCH) {
      await this.cloudflare({ files: files.slice(i, i + CLOUDFLARE_BATCH) });
    }
    for (let i = 0; i < prefixes.length; i += CLOUDFLARE_BATCH) {
      await this.cloudflare({ prefixes: prefixes.slice(i, i + CLOUDFLARE_BATCH) });
    }
  }

  private async cloudflare(body: Record<string, unknown>): Promise<void> {
    const config = env();
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${config.CLOUDFLARE_ZONE_ID}/purge_cache`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.CLOUDFLARE_API_TOKEN}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) throw new Error(`Cloudflare purge returned ${response.status}`);
  }
}
