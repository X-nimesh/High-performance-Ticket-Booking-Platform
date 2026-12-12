import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { LoggerModule } from 'nestjs-pino';
import configuration, { validateEnvironment } from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { buildDataSourceOptions } from './database/typeorm-options';
import { BookingsModule } from './modules/bookings/bookings.module';
import { HealthModule } from './modules/health/health.module';
import { ObservabilityModule } from './observability/observability.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      validate: validateEnvironment,
      envFilePath: ['.env', '../../.env'],
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get<string>('app.logLevel') ?? 'info',
          genReqId: (request) =>
            (request.headers['x-request-id'] as string | undefined) ?? randomUUID(),
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers["set-cookie"]',
              'req.body.idempotencyKey',
              'req.body.customer.name',
              'req.body.customer.email',
              'req.body.customer.sessionId',
              'req.body.payment',
              'req.body.cardNumber',
            ],
            censor: '[REDACTED]',
          },
          autoLogging: {
            ignore: (request) =>
              request.url?.startsWith('/api/health') ||
              request.url?.startsWith('/api/metrics') ||
              false,
          },
          transport:
            config.get<boolean>('app.logPretty') === true
              ? {
                  target: 'pino-pretty',
                  options: { singleLine: true, colorize: true },
                }
              : undefined,
        },
      }),
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...buildDataSourceOptions({
          url: config.getOrThrow<string>('database.url'),
          poolMax: config.getOrThrow<number>('database.poolMax'),
          connectionTimeoutMs: config.getOrThrow<number>('database.connectionTimeoutMs'),
          idleTimeoutMs: config.getOrThrow<number>('database.idleTimeoutMs'),
          statementTimeoutMs: config.getOrThrow<number>('database.statementTimeoutMs'),
          lockTimeoutMs: config.getOrThrow<number>('database.lockTimeoutMs'),
        }),
        autoLoadEntities: true,
      }),
    }),
    ObservabilityModule,
    DatabaseModule,
    HealthModule,
    BookingsModule,
  ],
})
export class AppModule {}
