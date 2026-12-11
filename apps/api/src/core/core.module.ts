import { Global, Module } from '@nestjs/common';
import { CacheService } from './cache.service';
import { OutboxService } from './outbox.service';
import { PrismaService } from './prisma.service';
import { RedisService } from './redis.service';
import { StorageService } from './storage.service';
import { TaxonomyService } from './taxonomy.service';

@Global()
@Module({
  providers: [PrismaService, RedisService, CacheService, TaxonomyService, OutboxService, StorageService],
  exports: [PrismaService, RedisService, CacheService, TaxonomyService, OutboxService, StorageService],
})
export class CoreModule {}
