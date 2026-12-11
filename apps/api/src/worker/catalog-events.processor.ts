import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { OutboxEvent } from '@prisma/client';
import { ALL_TAG, listingChangeTags, type ListingLocator } from '@search100/contracts/cache-tags';
import { Worker, type Job, type Queue } from 'bullmq';
import { rebuildSnapshot } from '../catalog/snapshot';
import { env } from '../config/env';
import { PrismaService } from '../core/prisma.service';
import { RedisService, TAXONOMY_CHANNEL } from '../core/redis.service';
import {
  CATALOG_QUEUE,
  CATALOG_QUEUE_TOKEN,
  RECHECK_DELAY_MS,
  type InvalidateJob,
  type OutboxJob,
} from './catalog-queue';
import { MEDIA_QUEUE_TOKEN, type ProcessMediaJob, type PurgeMediaJob } from './media-queue';
import { RevalidationService } from './revalidation.service';

type CatalogJob = Job<OutboxJob | InvalidateJob>;

/** Applies catalogue changes: rebuild snapshots, then refresh caches and pages. */
@Injectable()
export class CatalogEventsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CatalogEventsProcessor.name);
  private worker?: Worker<OutboxJob | InvalidateJob>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly revalidation: RevalidationService,
    @Inject(CATALOG_QUEUE_TOKEN) private readonly queue: Queue,
    @Inject(MEDIA_QUEUE_TOKEN) private readonly mediaQueue: Queue,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker(CATALOG_QUEUE, (job) => this.handle(job), {
      connection: this.redis.connection({ forQueue: true }),
      concurrency: 4,
    });
    this.worker.on('failed', (job, error) =>
      this.logger.warn(`Job ${job?.id ?? '?'} failed (attempt ${job?.attemptsMade ?? '?'}): ${error.message}`),
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async handle(job: CatalogJob): Promise<void> {
    const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    if (job.name === 'invalidate') {
      await this.revalidation.invalidate((job.data as InvalidateJob).tags, { finalAttempt });
      return;
    }

    const id = BigInt((job.data as OutboxJob).outboxId);
    const event = await this.prisma.outboxEvent.findUnique({ where: { id } });
    if (!event || event.processedAt) return;

    try {
      const tags = await this.apply(event);
      await this.revalidation.invalidate(tags, { finalAttempt });
      if (tags.length) {
        await this.queue.add('invalidate', { tags } satisfies InvalidateJob, {
          delay: RECHECK_DELAY_MS,
          jobId: `recheck-${event.id}-${event.attempts}`,
        });
      }
      await this.prisma.outboxEvent.update({
        where: { id },
        data: { processedAt: new Date(), lastError: null },
      });
    } catch (error) {
      await this.prisma.outboxEvent
        .update({ where: { id }, data: { lastError: String(error).slice(0, 2000) } })
        .catch(() => undefined);
      throw error;
    }
  }

  /** Does the work for one event and returns the cache tags it affects. */
  private async apply(event: OutboxEvent): Promise<string[]> {
    switch (event.type) {
      case 'listing.changed': {
        const payload = event.payload as { institutionId: number; before: ListingLocator | null };
        const after = await rebuildSnapshot(this.prisma, payload.institutionId);
        return listingChangeTags([payload.before, after]);
      }
      case 'taxonomy.changed':
      case 'catalog.reseeded':
        await this.redis.client.publish(TAXONOMY_CHANNEL, '1');
        return [ALL_TAG];
      case 'media.uploaded': {
        // Resizing is slow, so it runs on its own queue. The job id makes a retried event a no-op.
        const { mediaId } = event.payload as unknown as ProcessMediaJob;
        await this.mediaQueue.add('process', { mediaId } satisfies ProcessMediaJob, { jobId: `process-${event.id}` });
        return [];
      }
      case 'media.purge': {
        // Wait before deleting, so pages and CDN copies made before the change can still load the files.
        await this.mediaQueue.add('purge', event.payload as unknown as PurgeMediaJob, {
          jobId: `purge-${event.id}`,
          delay: env().MEDIA_PURGE_DELAY_SECONDS * 1000,
        });
        return [];
      }
      default:
        this.logger.warn(`Unknown outbox event type "${event.type}"`);
        return [];
    }
  }
}
