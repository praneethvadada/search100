import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogReader } from './catalog-reader';
import { CatalogService } from './catalog.service';

@Module({
  controllers: [CatalogController],
  providers: [CatalogReader, CatalogService],
  exports: [CatalogReader],
})
export class CatalogModule {}
