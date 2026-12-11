export const CATALOG_QUEUE = 'catalog-events';
/** Nest injection token for the BullMQ Queue. */
export const CATALOG_QUEUE_TOKEN = Symbol('CATALOG_QUEUE');

/** A job per outbox row; the row is the source of truth. */
export interface OutboxJob {
  outboxId: string;
}

/** Second pass a few seconds later, to catch a page rebuilt mid-change. */
export interface InvalidateJob {
  tags: string[];
}

export const RECHECK_DELAY_MS = 5000;
