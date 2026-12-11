import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { MetricsService } from './observability/metrics.service';
import { registerHttpMetricsHooks } from './observability/http-metrics.hooks';

/**
 * Shared application wiring used by main.ts and integration tests.
 * Reliability hooks that change traffic behaviour are registered only in main.ts.
 */
export async function configureApplication(app: NestFastifyApplication): Promise<void> {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const fastify = app.getHttpAdapter().getInstance();
  const metrics = app.get(MetricsService, { strict: false });
  registerHttpMetricsHooks(fastify, metrics);
}

export type ConfiguredApplication = INestApplication;
