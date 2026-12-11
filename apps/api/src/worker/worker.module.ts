import { Inject, Module, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { RedisService } from '../core/redis.service';
import { CATALOG_QUEUE, CATALOG_QUEUE_TOKEN } from './catalog-queue';
import { CatalogEventsProcessor } from './catalog-events.processor';
import { MEDIA_QUEUE, MEDIA_QUEUE_TOKEN } from './media-queue';
import { MediaProcessor } from './media.processor';
import { OutboxRelay } from './outbox-relay.service';
import { RevalidationService } from './revalidation.service';

@Module({
  providers: [
    {
      provide: CATALOG_QUEUE_TOKEN,
      inject: [RedisService],
      useFactory: (redis: RedisService) =>
        new Queue(CATALOG_QUEUE, {
          connection: redis.connection({ forQueue: true }),
          defaultJobOptions: {
            attempts: 6,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: 1000,
            removeOnFail: 5000,
          },
        }),
    },
    {
      provide: MEDIA_QUEUE_TOKEN,
      inject: [RedisService],
      useFactory: (redis: RedisService) =>
        new Queue(MEDIA_QUEUE, {
          connection: redis.connection({ forQueue: true }),
          defaultJobOptions: {
            attempts: 3,
            backoff: { type: 'exponential', delay: 5000 },
            removeOnComplete: 1000,
            removeOnFail: 5000,
          },
        }),
    },
    RevalidationService,
    OutboxRelay,
    CatalogEventsProcessor,
    MediaProcessor,
  ],
})
export class WorkerModule implements OnModuleDestroy {
  constructor(
    @Inject(CATALOG_QUEUE_TOKEN) private readonly queue: Queue,
    @Inject(MEDIA_QUEUE_TOKEN) private readonly mediaQueue: Queue,
  ) {}

  async onModuleDestroy(): Promise<void> {
    await Promise.all([this.queue.close(), this.mediaQueue.close()]);
  }
}
