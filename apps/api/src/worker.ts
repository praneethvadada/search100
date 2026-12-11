import './config/load-env';
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CoreModule } from './core/core.module';
import { WorkerModule } from './worker/worker.module';

/** Standalone worker for production: `node dist/worker.js`. */
@Module({ imports: [CoreModule, WorkerModule] })
class WorkerAppModule {}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerAppModule, {
    logger: ['log', 'warn', 'error'],
  });
  app.enableShutdownHooks();
}

void bootstrap();
