import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApplication } from './configure-application';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      trustProxy: true,
      bodyLimit: 1_048_576,
    }),
  );

  await configureApplication(app);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('TechKraft Booking API')
    .setDescription('Local API for the booking platform scaffold.')
    .setVersion('0.1.0')
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  const config = app.get(ConfigService);
  const fastify = app.getHttpAdapter().getInstance();

  // Keep the local runtime simple: log the method, path, status, and duration of each
  // request to the console. There is no metrics registry or tracing pipeline.
  fastify.addHook('onResponse', (request, reply, done) => {
    const durationMs = Math.round(reply.elapsedTime);
    const path = request.url.split('?', 1)[0];
    console.log(`${request.method} ${path} ${reply.statusCode} ${durationMs}ms`);
    done();
  });

  const origins = config.getOrThrow<string[]>('app.corsOrigins');
  app.enableCors({ origin: origins, methods: ['GET', 'POST'] });
  app.enableShutdownHooks();

  const port = config.getOrThrow<number>('app.port');
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`API listening on port ${port}`);
}

void bootstrap();
