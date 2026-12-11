import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';
import { env } from '../config/env';

/** Redis channels used between the API and the worker. */
export const OUTBOX_KICK_CHANNEL = 'outbox:kick';
export const TAXONOMY_CHANNEL = 'taxonomy:changed';

@Injectable()
export class RedisService implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisService.name);
  /** Shared connection for cache reads and writes. */
  readonly client: Redis;
  private readonly extra: Redis[] = [];

  constructor() {
    this.client = this.create(env().REDIS_URL, 2);
  }

  /**
   * A separate connection for pub/sub or for BullMQ. BullMQ needs
   * maxRetriesPerRequest: null and a Redis with maxmemory-policy noeviction.
   */
  connection(options: { forQueue?: boolean } = {}): Redis {
    const config = env();
    const url = options.forQueue ? (config.QUEUE_REDIS_URL ?? config.REDIS_URL) : config.REDIS_URL;
    const connection = this.create(url, options.forQueue ? null : 2);
    this.extra.push(connection);
    return connection;
  }

  async onApplicationShutdown(): Promise<void> {
    await Promise.allSettled([this.client, ...this.extra].map((c) => c.quit()));
  }

  private create(url: string, maxRetriesPerRequest: number | null): Redis {
    const connection = new Redis(url, { maxRetriesPerRequest, enableAutoPipelining: true });
    connection.on('error', (error: Error) => this.logger.warn(`Redis: ${error.message}`));
    return connection;
  }
}
