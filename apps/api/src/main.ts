import 'reflect-metadata';
// Must be imported before Nest modules so automatic instrumentation can patch them.
import './observability/instrumentation';

import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import rateLimit from '@fastify/rate-limit';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApplication } from './configure-application';
import { shutdownTracing } from './observability/tracing';
import {
  registerOverloadProtection,
  registerRequestTimeout,
} from './reliability/fastify-reliability';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      trustProxy: true,
      bodyLimit: 1_048_576,
      forceCloseConnections: 'idle',
    }),
    { bufferLogs: true },
  );

  app.useLogger(app.get(Logger));
  await configureApplication(app);

  const config = app.get(ConfigService);
  const logger = app.get(Logger);
  const fastify = app.getHttpAdapter().getInstance();

  await app.register(rateLimit, {
    global: true,
    max: config.getOrThrow<number>('rateLimit.max'),
    timeWindow: config.getOrThrow<number>('rateLimit.windowMs'),
    allowList: (request) =>
      request.url.startsWith('/api/health') || request.url.startsWith('/api/metrics'),
    keyGenerator: (request) => request.ip,
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message: `Rate limit exceeded. Retry after ${context.after}.`,
    }),
  });

  registerOverloadProtection(
    fastify,
    config.getOrThrow<number>('app.maxConcurrentRequests'),
  );
  registerRequestTimeout(fastify, config.getOrThrow<number>('app.requestTimeoutMs'));

  const origins = config.getOrThrow<string[]>('app.corsOrigins');
  app.enableCors({ origin: origins, methods: ['GET', 'POST'] });

  const port = config.getOrThrow<number>('app.port');
  const graceMs = config.getOrThrow<number>('app.shutdownGraceMs');

  let shuttingDown = false;
  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.log(`Received ${signal}; draining connections and shutting down`);
    const forceExit = setTimeout(() => {
      process.exitCode = 1;
      process.exit(1);
    }, graceMs);
    forceExit.unref();

    try {
      await app.close();
      await shutdownTracing();
      clearTimeout(forceExit);
      logger.log('Shutdown complete');
      process.exit(0);
    } catch (error) {
      clearTimeout(forceExit);
      logger.error({ err: error }, 'Graceful shutdown failed');
      process.exit(1);
    }
  };

  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ port, host: '0.0.0.0' });
  logger.log(
    {
      port,
      env: config.get<string>('app.nodeEnv'),
      metricsPath: '/api/metrics',
    },
    'API listening',
  );
}

void bootstrap();
