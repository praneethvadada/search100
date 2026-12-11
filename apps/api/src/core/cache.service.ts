import { Injectable } from '@nestjs/common';
import { RedisService } from './redis.service';

/** Tag sets outlive every cached value (page TTLs are at most a day). */
const TAG_SET_TTL_SECONDS = 2 * 24 * 3600;
const LOCK_MS = 5000;

// Deletes every key in a tag set, then the set, in one atomic step.
const INVALIDATE_TAG = `
local keys = redis.call('SMEMBERS', KEYS[1])
for i = 1, #keys, 500 do
  redis.call('DEL', unpack(keys, i, math.min(i + 499, #keys)))
end
redis.call('DEL', KEYS[1])
return #keys
`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Redis cache for page payloads.
 * - Tags let one change clear exactly the pages it affects.
 * - Single-flight: when a popular key expires, one caller rebuilds it while
 *   the others wait for that result, in this process and across processes.
 * - If Redis is down, values are computed directly instead of failing.
 */
@Injectable()
export class CacheService {
  private readonly inflight = new Map<string, Promise<unknown>>();

  constructor(private readonly redis: RedisService) {}

  async getOrSet<T>(
    key: string,
    options: { ttlSeconds: number; tags?: string[] },
    load: () => Promise<T>,
  ): Promise<T> {
    const hit = await this.redis.client.get(key).catch(() => null);
    if (hit !== null) return JSON.parse(hit) as T;

    const running = this.inflight.get(key);
    if (running) return running as Promise<T>;

    const pending = this.fill(key, options, load).finally(() => this.inflight.delete(key));
    this.inflight.set(key, pending);
    return pending;
  }

  /** Removes every cached value carrying any of these tags. Returns how many were removed. */
  async invalidateTags(tags: string[]): Promise<number> {
    let removed = 0;
    for (const tag of new Set(tags)) {
      removed += Number(await this.redis.client.eval(INVALIDATE_TAG, 1, `tag:${tag}`));
    }
    return removed;
  }

  private async fill<T>(
    key: string,
    options: { ttlSeconds: number; tags?: string[] },
    load: () => Promise<T>,
  ): Promise<T> {
    const client = this.redis.client;
    const lockKey = `lock:${key}`;
    const locked = await client.set(lockKey, '1', 'PX', LOCK_MS, 'NX').catch(() => 'OK');

    if (locked !== 'OK') {
      // Another process is building this value. Wait up to a second for it.
      for (let i = 0; i < 40; i++) {
        await sleep(25);
        const value = await client.get(key).catch(() => null);
        if (value !== null) return JSON.parse(value) as T;
      }
    }

    try {
      const value = await load();
      const write = client.multi().set(key, JSON.stringify(value), 'EX', options.ttlSeconds);
      for (const tag of options.tags ?? []) {
        write.sadd(`tag:${tag}`, key).expire(`tag:${tag}`, TAG_SET_TTL_SECONDS);
      }
      await write.exec().catch(() => undefined);
      return value;
    } finally {
      if (locked === 'OK') await client.del(lockKey).catch(() => undefined);
    }
  }
}
