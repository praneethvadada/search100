import './config/load-env';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  const config = env();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      trustProxy: true,
      bodyLimit: 1024 * 1024,
      routerOptions: { ignoreTrailingSlash: true },
    }),
    { logger: ['log', 'warn', 'error'] },
  );
  app.setGlobalPrefix('v1');
  app.enableShutdownHooks();
  await app.listen(config.PORT, config.HOST);
}

void bootstrap();
