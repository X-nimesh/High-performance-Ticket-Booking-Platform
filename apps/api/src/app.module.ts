import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { LoggerModule } from 'nestjs-pino';
import { BookingsModule } from './bookings/bookings.module';
import configuration, { validateEnvironment } from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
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
    ObservabilityModule,
    DatabaseModule,
    HealthModule,
    BookingsModule,
  ],
})
export class AppModule {}
