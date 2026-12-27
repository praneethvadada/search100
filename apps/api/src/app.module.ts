import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { ContentModule } from './content/content.module';
import { env } from './config/env';
import { CoreModule } from './core/core.module';
import { HealthController } from './health.controller';
import { OwnerModule } from './owner/owner.module';
import { SearchModule } from './search/search.module';
import { WorkerModule } from './worker/worker.module';

@Module({
  imports: [
    CoreModule,
    CatalogModule,
    ContentModule,
    SearchModule,
    AuthModule,
    AdminModule,
    OwnerModule,
    // In development the worker runs inside the API. In production run
    // `node dist/worker.js` separately and set RUN_WORKER=false here.
    ...(env().RUN_WORKER ? [WorkerModule] : []),
  ],
  controllers: [HealthController],
})
export class AppModule {}
