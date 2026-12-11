import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ListingLocator } from '@search100/contracts/cache-tags';
import { OUTBOX_KICK_CHANNEL, RedisService } from './redis.service';

export type OutboxEventInput =
  | {
      type: 'listing.changed';
      aggregateId: string;
      /** `before`: where the listing was publicly visible before this change, if it was. */
      payload: { institutionId: number; before: ListingLocator | null };
    }
  | { type: 'taxonomy.changed' | 'catalog.reseeded'; aggregateId: string; payload: Record<string, never> }
  /** An upload has arrived in the uploads bucket and needs resizing. */
  | { type: 'media.uploaded'; aggregateId: string; payload: { mediaId: number } }
  /** Files to delete once pages that may still show them have been refreshed. */
  | { type: 'media.purge'; aggregateId: string; payload: { uploads: string[]; media: string[] } };

/**
 * Write an outbox row inside the same transaction as the change it describes.
 * If the transaction rolls back, so does the event; if it commits, the worker
 * is guaranteed to see it.
 */
export function addOutboxEvent(
  tx: Prisma.TransactionClient,
  event: OutboxEventInput,
): Promise<unknown> {
  return tx.outboxEvent.create({
    data: {
      type: event.type,
      aggregateType: event.type.split('.')[0],
      aggregateId: event.aggregateId,
      payload: event.payload as Prisma.InputJsonValue,
    },
  });
}

@Injectable()
export class OutboxService {
  constructor(private readonly redis: RedisService) {}

  /** Tell the worker to pick up new events now instead of at its next poll. */
  kick(): void {
    void this.redis.client.publish(OUTBOX_KICK_CHANNEL, '1').catch(() => undefined);
  }
}
