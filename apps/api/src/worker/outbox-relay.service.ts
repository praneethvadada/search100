import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Queue } from 'bullmq';
import { PrismaService } from '../core/prisma.service';
import { OUTBOX_KICK_CHANNEL, RedisService } from '../core/redis.service';
import { CATALOG_QUEUE_TOKEN, type OutboxJob } from './catalog-queue';

const POLL_MS = 2000;
const BATCH = 100;

/**
 * Moves committed outbox rows onto the queue. Runs when the API announces a
 * change (Redis message) and every two seconds as a fallback. A handed-over
 * row is leased for five minutes: if its job is lost, the row is handed over
 * again, and it is only finished when the worker sets processedAt.
 */
@Injectable()
export class OutboxRelay implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxRelay.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private runAgain = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(CATALOG_QUEUE_TOKEN) private readonly queue: Queue<OutboxJob>,
  ) {}

  async onModuleInit(): Promise<void> {
    const subscriber = this.redis.connection();
    subscriber.on('message', () => this.trigger());
    await subscriber.subscribe(OUTBOX_KICK_CHANNEL);
    this.timer = setInterval(() => this.trigger(), POLL_MS);
    this.trigger();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  trigger(): void {
    if (this.running) {
      this.runAgain = true;
      return;
    }
    this.running = true;
    void this.relay()
      .catch((error: Error) => this.logger.warn(`Outbox relay: ${error.message}`))
      .finally(() => {
        this.running = false;
        if (this.runAgain) {
          this.runAgain = false;
          this.trigger();
        }
      });
  }

  private async relay(): Promise<void> {
    for (;;) {
      const handed = await this.prisma.$transaction(async (tx) => {
        // SKIP LOCKED lets several workers relay at once without taking the same rows.
        const rows = await tx.$queryRaw<{ id: bigint; attempts: number }[]>`
          SELECT id, attempts FROM outbox_events
          WHERE processedAt IS NULL AND availableAt <= NOW(3)
          ORDER BY id LIMIT ${BATCH}
          FOR UPDATE SKIP LOCKED`;
        if (!rows.length) return 0;
        await this.queue.addBulk(
          rows.map((row) => ({
            name: 'outbox',
            data: { outboxId: row.id.toString() },
            opts: { jobId: `outbox-${row.id}-${row.attempts + 1}` },
          })),
        );
        await tx.$executeRaw`
          UPDATE outbox_events
          SET availableAt = NOW(3) + INTERVAL 5 MINUTE, attempts = attempts + 1
          WHERE id IN (${Prisma.join(rows.map((row) => row.id))})`;
        return rows.length;
      });
      if (handed < BATCH) return;
    }
  }
}
