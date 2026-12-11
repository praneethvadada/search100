import { Controller, Get, Header, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from './core/prisma.service';
import { RedisService } from './core/redis.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async check(): Promise<{ ok: true; database: true; redis: true }> {
    const [database, redis] = await Promise.allSettled([this.prisma.$queryRaw`SELECT 1`, this.redis.client.ping()]);
    if (database.status !== 'fulfilled' || redis.status !== 'fulfilled') {
      throw new ServiceUnavailableException({
        ok: false,
        database: database.status === 'fulfilled',
        redis: redis.status === 'fulfilled',
      });
    }
    return { ok: true, database: true, redis: true };
  }
}
